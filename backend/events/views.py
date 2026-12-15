from django.db import transaction
from django.db.models import Q
from django.utils.decorators import method_decorator
from django.views.decorators.cache import cache_page
from rest_framework import generics, permissions
from rest_framework.exceptions import PermissionDenied, ValidationError
from .models import Category, Event, TicketTier
from .serializers import (
    CategorySerializer,
    EventCreateSerializer,
    EventSerializer,
    EventUpdateSerializer,
    calculate_event_risk_score,
)


@method_decorator(cache_page(60 * 5), name="dispatch")
class CategoryListView(generics.ListAPIView):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [permissions.AllowAny]


class EventListView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        queryset = Event.objects.filter(
            status=Event.Status.PUBLISHED
        ).select_related("category", "organizer").prefetch_related("ticket_tiers")

        category_slug = self.request.query_params.get("category")
        featured = self.request.query_params.get("featured")
        search = self.request.query_params.get("search")

        if category_slug:
            queryset = queryset.filter(category__slug=category_slug)
        if featured in ("true", "1", "True"):
            queryset = queryset.filter(is_featured=True)
        if search:
            queryset = queryset.filter(title__icontains=search)

        return queryset

    def get_serializer_class(self):
        if self.request.method == "POST":
            return EventCreateSerializer
        return EventSerializer

    def perform_create(self, serializer):
        user = self.request.user
        if user.role not in ("ORGANIZER", "ADMIN") and not user.is_superuser:
            raise PermissionDenied("Only Organizers or Admins can create events.")
        if user.is_superuser or user.role == "ADMIN":
            serializer.save(organizer=user)
        else:
            serializer.save(
                organizer=user,
                status=Event.Status.PENDING_APPROVAL,
            )


class OrganizerEventListView(generics.ListAPIView):
    serializer_class = EventSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.is_superuser or user.role == "ADMIN":
            queryset = Event.objects.all()
        elif user.role == "ORGANIZER":
            queryset = Event.objects.filter(organizer=user)
        else:
            raise PermissionDenied("Only Organizers or Admins can manage events.")
        return queryset.select_related("category", "organizer").prefetch_related(
            "ticket_tiers"
        )


class EventDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = EventSerializer
    permission_classes = [permissions.AllowAny]
    lookup_field = "slug"

    def get_serializer_class(self):
        if self.request.method in ("PUT", "PATCH"):
            return EventUpdateSerializer
        return EventSerializer

    def get_queryset(self):
        queryset = Event.objects.select_related(
            "category", "organizer"
        ).prefetch_related("ticket_tiers")
        user = self.request.user

        if self.request.method in permissions.SAFE_METHODS:
            if not user.is_authenticated:
                return queryset.filter(status=Event.Status.PUBLISHED)
            if user.is_superuser or user.role == "ADMIN":
                return queryset
            return queryset.filter(
                Q(status=Event.Status.PUBLISHED) | Q(organizer=user)
            )

        if not user.is_authenticated or (
            user.role != "ORGANIZER" and user.role != "ADMIN" and not user.is_superuser
        ):
            return queryset.none()
        if user.is_superuser or user.role == "ADMIN":
            return queryset
        return queryset.filter(organizer=user)

    def perform_update(self, serializer):
        with transaction.atomic():
            event = Event.objects.select_for_update().get(pk=serializer.instance.pk)
            is_admin = self.request.user.is_superuser or self.request.user.role == "ADMIN"
            new_status = serializer.validated_data.get("status", event.status)

            if not is_admin and new_status == Event.Status.PUBLISHED:
                raise PermissionDenied(
                    "Only admins can publish events. Submit the event for approval instead."
                )

            if not is_admin and event.status == Event.Status.PENDING_APPROVAL:
                serializer.validated_data["status"] = Event.Status.PENDING_APPROVAL
            if not is_admin and event.status == Event.Status.PUBLISHED:
                serializer.validated_data["status"] = Event.Status.PUBLISHED

            if event.status == Event.Status.CANCELLED:
                raise ValidationError(
                    {"status": "Cancelled events cannot be changed."}
                )

            if new_status in (Event.Status.DRAFT, Event.Status.CANCELLED):
                sold_counts = list(
                    TicketTier.objects.select_for_update()
                    .filter(event=event)
                    .values_list("tickets_sold", flat=True)
                )
                has_pending_orders = event.orders.filter(status="PENDING").exists()
                if any(sold_counts) or has_pending_orders:
                    raise ValidationError(
                        {
                            "status": (
                                "Events with sold tickets or pending payments cannot "
                                "be unpublished or cancelled. Contact an admin for help."
                            )
                        }
                    )

            serializer.instance = event
            serializer.save()
            risk_attrs = {
                "planned_attendance": event.planned_attendance,
                "venue_capacity": event.venue_capacity,
                "venue_evidence": event.venue_evidence,
                "security_plan": event.security_plan,
                "medical_plan": event.medical_plan,
                "emergency_plan": event.emergency_plan,
                "refund_policy": event.refund_policy,
                "cancellation_plan": event.cancellation_plan,
                "permit_evidence": event.permit_evidence,
                "insurance_evidence": event.insurance_evidence,
                "cost_summary": event.cost_summary,
            }
            event.risk_score = calculate_event_risk_score(risk_attrs)
            event.save(update_fields=["risk_score"])
