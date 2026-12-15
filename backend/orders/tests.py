from datetime import timedelta
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from unittest import skipUnless

from django.contrib.auth import get_user_model
from django.db import close_old_connections, connection
from django.test import TransactionTestCase
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from events.models import Event, TicketTier
from .models import Order, Ticket
from payments.models import MpesaTransaction


class OrderInventoryTests(APITestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(
            username="buyer",
            password="test-password",
        )
        self.client.force_authenticate(user=self.user)
        start = timezone.now() + timedelta(days=1)
        self.event = Event.objects.create(
            organizer=self.user,
            title="Test event",
            description="An event for inventory tests.",
            venue="Test venue",
            start_datetime=start,
            end_datetime=start + timedelta(hours=2),
            status=Event.Status.PUBLISHED,
        )
        self.tier = TicketTier.objects.create(
            event=self.event,
            name="General",
            price="10.00",
            total_quantity=3,
        )

    def create_order(self, quantity):
        return self.client.post(
            "/api/orders/",
            {"ticket_tier_id": self.tier.pk, "quantity": quantity},
            format="json",
        )

    def test_pending_orders_reserve_inventory(self):
        first_order = self.create_order(2)
        self.assertEqual(first_order.status_code, status.HTTP_201_CREATED)

        second_order = self.create_order(2)

        self.assertEqual(second_order.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(
            str(second_order.data["quantity"]),
            "Only 1 tickets left in General.",
        )

    def test_free_order_issues_tickets_visible_in_my_tickets(self):
        self.tier.price = 0
        self.tier.save(update_fields=["price"])

        response = self.create_order(2)

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        order = Order.objects.get(pk=response.data["id"])
        self.assertEqual(order.status, Order.Status.PAID)
        self.assertEqual(order.total_amount, 0)
        self.assertEqual(Ticket.objects.filter(order=order).count(), 2)

        self.tier.refresh_from_db()
        self.assertEqual(self.tier.tickets_sold, 2)
        tickets_response = self.client.get("/api/orders/my-tickets/")
        self.assertEqual(tickets_response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(tickets_response.data), 2)

    def test_failed_payment_releases_inventory(self):
        first_order = self.create_order(2)
        self.assertEqual(first_order.status_code, status.HTTP_201_CREATED)
        order = Order.objects.get(pk=first_order.data["id"])
        transaction = MpesaTransaction.objects.create(
            order=order,
            phone_number="254712345678",
            amount=order.total_amount,
            account_reference=order.reference,
            checkout_request_id="checkout-test",
        )
        callback_response = self.client.post(
            "/api/payments/callback/",
            {
                "Body": {
                    "stkCallback": {
                        "CheckoutRequestID": transaction.checkout_request_id,
                        "ResultCode": 1032,
                        "ResultDesc": "Request cancelled by user",
                    }
                }
            },
            format="json",
        )

        second_order = self.create_order(2)

        self.assertEqual(callback_response.status_code, status.HTTP_200_OK)
        self.assertEqual(second_order.status_code, status.HTTP_201_CREATED)
        order.refresh_from_db()
        self.assertEqual(order.status, Order.Status.FAILED)

    def test_order_detail_is_only_visible_to_its_buyer(self):
        order_response = self.create_order(1)
        other_user = get_user_model().objects.create_user(
            username="other-buyer",
            password="test-password",
        )
        self.client.force_authenticate(user=other_user)

        response = self.client.get(f"/api/orders/{order_response.data['id']}/")

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_attendee_cannot_check_in_tickets(self):
        order_response = self.create_order(1)
        order = Order.objects.get(pk=order_response.data["id"])
        order.status = Order.Status.PAID
        order.save(update_fields=["status"])
        ticket = Ticket.objects.create(order=order, attendee_name="Buyer")

        response = self.client.post(
            "/api/orders/check-in/",
            {"identifier": ticket.ticket_code},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        ticket.refresh_from_db()
        self.assertFalse(ticket.is_checked_in)

    def test_duplicate_check_in_is_rejected(self):
        order_response = self.create_order(1)
        order = Order.objects.get(pk=order_response.data["id"])
        order.status = Order.Status.PAID
        order.save(update_fields=["status"])
        ticket = Ticket.objects.create(order=order, attendee_name="Buyer")
        gate_staff = get_user_model().objects.create_user(
            username="gate-staff",
            password="test-password",
            role=get_user_model().Role.GATE_STAFF,
        )
        self.client.force_authenticate(user=gate_staff)
        check_in_url = "/api/orders/check-in/"

        first_response = self.client.post(
            check_in_url,
            {"identifier": ticket.ticket_code},
            format="json",
        )
        duplicate_response = self.client.post(
            check_in_url,
            {"identifier": ticket.ticket_code},
            format="json",
        )

        self.assertEqual(first_response.status_code, status.HTTP_200_OK)
        self.assertTrue(first_response.data["valid"])
        self.assertEqual(duplicate_response.status_code, status.HTTP_409_CONFLICT)
        self.assertFalse(duplicate_response.data["valid"])
        ticket.refresh_from_db()
        self.assertTrue(ticket.is_checked_in)
        self.assertEqual(ticket.checked_in_by, gate_staff)


@skipUnless(connection.vendor == "postgresql", "Requires PostgreSQL row locking")
class ConcurrentOrderInventoryTests(TransactionTestCase):
    reset_sequences = True

    def setUp(self):
        user_model = get_user_model()
        self.buyers = [
            user_model.objects.create_user(username=f"buyer-{i}", password="test-password")
            for i in range(2)
        ]
        start = timezone.now() + timedelta(days=1)
        event = Event.objects.create(
            organizer=self.buyers[0],
            title="Concurrent inventory event",
            description="An event for concurrency tests.",
            venue="Test venue",
            start_datetime=start,
            end_datetime=start + timedelta(hours=2),
            status=Event.Status.PUBLISHED,
        )
        self.tier = TicketTier.objects.create(
            event=event,
            name="Last ticket",
            price="10.00",
            total_quantity=1,
        )

    def test_simultaneous_orders_cannot_oversell_last_ticket(self):
        start_requests = Barrier(2)

        def place_order(buyer):
            close_old_connections()
            try:
                client = APIClient()
                client.force_authenticate(user=buyer)
                start_requests.wait(timeout=10)
                response = client.post(
                    "/api/orders/",
                    {"ticket_tier_id": self.tier.pk, "quantity": 1},
                    format="json",
                )
                return response.status_code
            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=2) as executor:
            results = list(executor.map(place_order, self.buyers))

        self.assertEqual(
            sorted(results),
            [status.HTTP_201_CREATED, status.HTTP_400_BAD_REQUEST],
        )
        self.assertEqual(
            Order.objects.filter(
                ticket_tier=self.tier,
                status=Order.Status.PENDING,
            ).count(),
            1,
        )
