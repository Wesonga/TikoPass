from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from orders.models import Order
from .models import Category, Event, TicketTier


class EventCreationTests(APITestCase):
    def setUp(self):
        user_model = get_user_model()
        self.organizer = user_model.objects.create_user(
            username="event-organizer",
            password="test-password",
            role=user_model.Role.ORGANIZER,
        )
        self.category = Category.objects.create(name="Sports")
        start = timezone.now() + timedelta(days=2)
        self.event_data = {
            "category": self.category.pk,
            "title": "Uhuru Cup",
            "description": "A community football event.",
            "venue": "Nairobi Stadium",
            "location_area": "Nairobi",
            "start_datetime": start.isoformat(),
            "end_datetime": (start + timedelta(hours=3)).isoformat(),
            "status": Event.Status.PUBLISHED,
            "planned_attendance": 100,
            "venue_capacity": 150,
            "security_plan": "Trained security at entrances.",
            "medical_plan": "First-aid team and ambulance contact.",
            "emergency_plan": "Evacuation briefing and emergency contacts.",
            "accessibility_plan": "Accessible entrances.",
            "transport_parking_plan": "Parking attendants and public transport directions.",
            "cancellation_plan": "Postpone or refund within 48 hours.",
            "refund_policy": "Refund requests accepted before gate opening.",
            "cost_summary": "Venue, security, and equipment costs.",
            "organizer_declaration": True,
            "venue_evidence": SimpleUploadedFile(
                "venue.pdf",
                b"%PDF-1.4 capacity evidence",
                content_type="application/pdf",
            ),
            "ticket_tiers": [
                {"name": "General", "price": "0.00", "total_quantity": 100}
            ],
        }

    def test_public_category_response_has_short_cache_ttl(self):
        response = self.client.get("/api/events/categories/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response["Cache-Control"], "max-age=300")

    def test_organizer_submission_requires_admin_approval(self):
        self.client.force_authenticate(user=self.organizer)
        payload = {
            **self.event_data,
            "ticket_tiers": '[{"name":"General","price":"0.00","total_quantity":100}]',
        }

        response = self.client.post("/api/events/", payload, format="multipart")

        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        event = Event.objects.get(pk=response.data["id"])
        self.assertEqual(event.organizer, self.organizer)
        self.assertEqual(event.status, Event.Status.PENDING_APPROVAL)
        tier = TicketTier.objects.get(event=event)
        self.assertEqual(tier.price, 0)
        self.assertEqual(tier.total_quantity, 100)

    def test_organizer_can_submit_multipart_tier_data(self):
        self.client.force_authenticate(user=self.organizer)
        payload = {
            **self.event_data,
            "ticket_tiers": '[{"name":"General","price":"0.00","total_quantity":100}]',
        }

        response = self.client.post("/api/events/", payload, format="multipart")

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(TicketTier.objects.filter(event_id=response.data["id"]).count(), 1)

    def test_attendee_cannot_create_event(self):
        attendee = get_user_model().objects.create_user(
            username="event-attendee",
            password="test-password",
        )
        self.client.force_authenticate(user=attendee)
        payload = {**self.event_data}
        payload["ticket_tiers"] = '[{"name":"General","price":"0.00","total_quantity":100}]'
        payload["venue_evidence"] = SimpleUploadedFile(
            "venue.pdf",
            b"%PDF-1.4 capacity evidence",
            content_type="application/pdf",
        )

        response = self.client.post("/api/events/", payload, format="multipart")

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)


class EventVisibilityTests(APITestCase):
    def setUp(self):
        user_model = get_user_model()
        self.organizer = user_model.objects.create_user(
            username="draft-owner",
            password="test-password",
            role=user_model.Role.ORGANIZER,
        )
        self.other_organizer = user_model.objects.create_user(
            username="other-organizer",
            password="test-password",
            role=user_model.Role.ORGANIZER,
        )
        start = timezone.now() + timedelta(days=2)
        self.draft = Event.objects.create(
            organizer=self.organizer,
            title="Private draft",
            description="Not published yet.",
            venue="Nairobi",
            start_datetime=start,
            end_datetime=start + timedelta(hours=2),
            status=Event.Status.DRAFT,
        )
        self.published = Event.objects.create(
            organizer=self.organizer,
            title="Public event",
            description="Available to everyone.",
            venue="Nairobi",
            start_datetime=start,
            end_datetime=start + timedelta(hours=2),
            status=Event.Status.PUBLISHED,
        )

    def test_anonymous_user_cannot_view_draft(self):
        response = self.client.get(f"/api/events/{self.draft.slug}/")

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_organizer_can_view_own_draft(self):
        self.client.force_authenticate(user=self.organizer)

        response = self.client.get(f"/api/events/{self.draft.slug}/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_other_organizer_cannot_view_draft(self):
        self.client.force_authenticate(user=self.other_organizer)

        response = self.client.get(f"/api/events/{self.draft.slug}/")

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_admin_can_view_any_draft(self):
        admin = get_user_model().objects.create_user(
            username="event-admin",
            password="test-password",
            role=get_user_model().Role.ADMIN,
        )
        self.client.force_authenticate(user=admin)

        response = self.client.get(f"/api/events/{self.draft.slug}/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_published_event_remains_public(self):
        response = self.client.get(f"/api/events/{self.published.slug}/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertNotIn("venue_capacity", response.data)
        self.assertNotIn("security_plan", response.data)
        self.assertNotIn("venue_evidence", response.data)
        self.assertNotIn("risk_score", response.data)

    def test_event_owner_can_view_questionnaire_in_dashboard(self):
        self.published.venue_capacity = 300
        self.published.security_plan = "Private security plan."
        self.published.save(update_fields=["venue_capacity", "security_plan"])
        self.client.force_authenticate(user=self.organizer)

        response = self.client.get(f"/api/events/{self.published.slug}/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["venue_capacity"], 300)
        self.assertEqual(response.data["security_plan"], "Private security plan.")

    def test_pending_event_is_not_public(self):
        pending = Event.objects.create(
            organizer=self.organizer,
            title="Awaiting approval",
            description="Not public until approved.",
            venue="Nairobi",
            start_datetime=self.published.start_datetime,
            end_datetime=self.published.end_datetime,
            status=Event.Status.PENDING_APPROVAL,
        )

        response = self.client.get(f"/api/events/{pending.slug}/")

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)


class EventManagementTests(APITestCase):
    def setUp(self):
        user_model = get_user_model()
        self.organizer = user_model.objects.create_user(
            username="manager",
            password="test-password",
            role=user_model.Role.ORGANIZER,
        )
        self.other_organizer = user_model.objects.create_user(
            username="other-manager",
            password="test-password",
            role=user_model.Role.ORGANIZER,
        )
        self.buyer = user_model.objects.create_user(
            username="ticket-buyer",
            password="test-password",
        )
        start = timezone.now() + timedelta(days=2)
        self.event = Event.objects.create(
            organizer=self.organizer,
            title="Managed event",
            description="An event to manage.",
            venue="Nairobi",
            start_datetime=start,
            end_datetime=start + timedelta(hours=2),
            status=Event.Status.PUBLISHED,
        )
        self.tier = TicketTier.objects.create(
            event=self.event,
            name="General",
            price="100.00",
            total_quantity=20,
        )

    def test_organizer_dashboard_lists_only_own_events(self):
        Event.objects.create(
            organizer=self.other_organizer,
            title="Another event",
            description="Not owned by this organizer.",
            venue="Nairobi",
            start_datetime=self.event.start_datetime,
            end_datetime=self.event.end_datetime,
            status=Event.Status.DRAFT,
        )
        self.client.force_authenticate(user=self.organizer)

        response = self.client.get("/api/events/mine/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual([item["id"] for item in response.data], [self.event.pk])

    def test_attendee_cannot_access_organizer_dashboard(self):
        self.client.force_authenticate(user=self.buyer)

        response = self.client.get("/api/events/mine/")

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_organizer_can_edit_own_published_event_without_republishing_it_as_a_new_status(self):
        self.client.force_authenticate(user=self.organizer)

        response = self.client.patch(
            f"/api/events/{self.event.slug}/",
            {"title": "Updated event", "status": Event.Status.DRAFT},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.event.refresh_from_db()
        self.assertEqual(self.event.title, "Updated event")
        self.assertEqual(self.event.status, Event.Status.PUBLISHED)

    def test_organizer_cannot_publish_a_pending_event(self):
        pending = Event.objects.create(
            organizer=self.organizer,
            title="Needs approval",
            description="Waiting for admin.",
            venue="Nairobi",
            start_datetime=self.event.start_datetime,
            end_datetime=self.event.end_datetime,
            status=Event.Status.PENDING_APPROVAL,
        )
        self.client.force_authenticate(user=self.organizer)

        response = self.client.patch(
            f"/api/events/{pending.slug}/",
            {"status": Event.Status.PUBLISHED},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        pending.refresh_from_db()
        self.assertEqual(pending.status, Event.Status.PENDING_APPROVAL)

    def test_organizer_cannot_edit_another_organizers_event(self):
        self.client.force_authenticate(user=self.other_organizer)

        response = self.client.patch(
            f"/api/events/{self.event.slug}/",
            {"title": "Unauthorized edit"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_event_cannot_be_cancelled_after_tickets_are_sold(self):
        self.tier.tickets_sold = 1
        self.tier.save(update_fields=["tickets_sold"])
        self.client.force_authenticate(user=self.organizer)

        response = self.client.patch(
            f"/api/events/{self.event.slug}/",
            {"status": Event.Status.CANCELLED},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.event.refresh_from_db()
        self.assertEqual(self.event.status, Event.Status.PUBLISHED)

    def test_event_cannot_be_cancelled_while_payment_is_pending(self):
        Order.objects.create(
            buyer=self.buyer,
            event=self.event,
            ticket_tier=self.tier,
            quantity=1,
            total_amount="100.00",
            status=Order.Status.PENDING,
        )
        self.client.force_authenticate(user=self.organizer)

        response = self.client.patch(
            f"/api/events/{self.event.slug}/",
            {"status": Event.Status.CANCELLED},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
