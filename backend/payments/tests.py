from datetime import timedelta

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from events.models import Event, TicketTier
from orders.models import Order, Ticket
from .models import MpesaTransaction


class PaymentCallbackTests(APITestCase):
    def setUp(self):
        user_model = get_user_model()
        self.buyer = user_model.objects.create_user(
            username="payment-buyer",
            password="test-password",
            phone_number="254712345678",
        )
        self.other_buyer = user_model.objects.create_user(
            username="other-payment-buyer",
            password="test-password",
        )
        start = timezone.now() + timedelta(days=1)
        event = Event.objects.create(
            organizer=self.buyer,
            title="Payment test event",
            description="An event for payment tests.",
            venue="Test venue",
            start_datetime=start,
            end_datetime=start + timedelta(hours=2),
            status=Event.Status.PUBLISHED,
        )
        self.tier = TicketTier.objects.create(
            event=event,
            name="General",
            price="10.00",
            total_quantity=4,
        )
        self.order = Order.objects.create(
            buyer=self.buyer,
            event=event,
            ticket_tier=self.tier,
            quantity=2,
            total_amount="20.00",
        )
        self.transaction = MpesaTransaction.objects.create(
            order=self.order,
            phone_number=self.buyer.phone_number,
            amount=self.order.total_amount,
            account_reference=self.order.reference,
            checkout_request_id="checkout-success-test",
        )

    def test_successful_callback_issues_tickets_once(self):
        callback = {
            "Body": {
                "stkCallback": {
                    "CheckoutRequestID": self.transaction.checkout_request_id,
                    "ResultCode": 0,
                    "ResultDesc": "The service request is processed successfully.",
                    "CallbackMetadata": {
                        "Item": [
                            {"Name": "MpesaReceiptNumber", "Value": "ABC123XYZ"},
                        ]
                    },
                }
            }
        }

        first_response = self.client.post(
            "/api/payments/callback/",
            callback,
            format="json",
        )
        duplicate_response = self.client.post(
            "/api/payments/callback/",
            callback,
            format="json",
        )

        self.assertEqual(first_response.status_code, status.HTTP_200_OK)
        self.assertEqual(duplicate_response.status_code, status.HTTP_200_OK)
        self.order.refresh_from_db()
        self.tier.refresh_from_db()
        self.transaction.refresh_from_db()
        self.assertEqual(self.order.status, Order.Status.PAID)
        self.assertEqual(self.tier.tickets_sold, 2)
        self.assertEqual(Ticket.objects.filter(order=self.order).count(), 2)
        self.assertEqual(self.transaction.status, MpesaTransaction.Status.SUCCESS)
        self.assertEqual(self.transaction.mpesa_receipt_number, "ABC123XYZ")

    def test_other_buyer_cannot_initiate_payment_for_order(self):
        self.client.force_authenticate(user=self.other_buyer)

        response = self.client.post(
            "/api/payments/stk-push/",
            {
                "order_id": self.order.pk,
                "phone_number": "254712345678",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_other_buyer_cannot_read_transaction_status(self):
        self.client.force_authenticate(user=self.other_buyer)

        response = self.client.get(
            f"/api/payments/status/{self.transaction.checkout_request_id}/"
        )

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
