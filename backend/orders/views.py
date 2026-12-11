import uuid
from django.db import transaction
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import Order, Ticket
from .serializers import (
    CheckInSerializer,
    OrderCreateSerializer,
    OrderDetailSerializer,
    TicketSerializer,
)


class OrderListCreateView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return (
            Order.objects.filter(buyer=self.request.user)
            .select_related("event", "ticket_tier")
            .prefetch_related("tickets")
        )

    def get_serializer_class(self):
        if self.request.method == "POST":
            return OrderCreateSerializer
        return OrderDetailSerializer


class OrderDetailView(generics.RetrieveAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = OrderDetailSerializer

    def get_queryset(self):
        return (
            Order.objects.filter(buyer=self.request.user)
            .select_related("event", "ticket_tier")
            .prefetch_related("tickets")
        )


class MyTicketsListView(generics.ListAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = TicketSerializer

    def get_queryset(self):
        return (
            Ticket.objects.filter(
                order__buyer=self.request.user,
                order__status=Order.Status.PAID,
            )
            .select_related("order__event", "order__ticket_tier")
        )


class TicketCheckInView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        user = request.user
        if user.role not in ("GATE_STAFF", "ORGANIZER", "ADMIN") and not user.is_superuser:
            raise PermissionDenied("Only Gate Staff, Organizers, or Admins can check in tickets.")

        serializer = CheckInSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        raw_id = serializer.validated_data["identifier"].strip()

        with transaction.atomic():
            ticket = None
            try:
                parsed_uuid = uuid.UUID(raw_id)
                ticket = (
                    Ticket.objects.select_for_update()
                    .select_related("order__event", "order__ticket_tier")
                    .filter(qr_token=parsed_uuid)
                    .first()
                )
            except ValueError:
                ticket = (
                    Ticket.objects.select_for_update()
                    .select_related("order__event", "order__ticket_tier")
                    .filter(ticket_code__iexact=raw_id)
                    .first()
                )

            if not ticket:
                return Response(
                    {"valid": False, "detail": "Ticket not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            if ticket.order.status != Order.Status.PAID:
                return Response(
                    {
                        "valid": False,
                        "detail": f"Order is not paid (status: {ticket.order.status}).",
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if ticket.is_checked_in:
                return Response(
                    {
                        "valid": False,
                        "detail": "Ticket has already been checked in.",
                        "checked_in_at": ticket.checked_in_at,
                        "ticket": TicketSerializer(ticket).data,
                    },
                    status=status.HTTP_409_CONFLICT,
                )

            ticket.is_checked_in = True
            ticket.checked_in_at = timezone.now()
            ticket.checked_in_by = user
            ticket.save()

        return Response(
            {
                "valid": True,
                "detail": "Check-in successful. Welcome!",
                "ticket": TicketSerializer(ticket).data,
            },
            status=status.HTTP_200_OK,
        )
