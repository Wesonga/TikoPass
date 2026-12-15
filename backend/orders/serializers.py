from django.db import transaction
from django.db.models import Sum
from rest_framework import serializers
from events.models import TicketTier
from .models import Order, Ticket
from .services import fulfill_order


class TicketSerializer(serializers.ModelSerializer):
    event_title = serializers.CharField(source="order.event.title", read_only=True)
    venue = serializers.CharField(source="order.event.venue", read_only=True)
    start_datetime = serializers.DateTimeField(
        source="order.event.start_datetime",
        read_only=True,
    )
    tier_name = serializers.CharField(source="order.ticket_tier.name", read_only=True)
    order_reference = serializers.CharField(source="order.reference", read_only=True)

    class Meta:
        model = Ticket
        fields = [
            "id",
            "ticket_code",
            "qr_token",
            "attendee_name",
            "attendee_phone",
            "is_checked_in",
            "checked_in_at",
            "issued_at",
            "event_title",
            "venue",
            "start_datetime",
            "tier_name",
            "order_reference",
        ]


class OrderCreateSerializer(serializers.ModelSerializer):
    ticket_tier_id = serializers.IntegerField(write_only=True)

    class Meta:
        model = Order
        fields = [
            "id",
            "reference",
            "event",
            "ticket_tier_id",
            "quantity",
            "total_amount",
            "status",
            "created_at",
        ]
        read_only_fields = ["id", "reference", "event", "total_amount", "status", "created_at"]

    def validate(self, attrs):
        quantity = attrs.get("quantity", 1)
        if quantity < 1:
            raise serializers.ValidationError({"quantity": "Quantity must be at least 1."})

        try:
            tier = TicketTier.objects.select_related("event").get(
                pk=attrs["ticket_tier_id"]
            )
        except TicketTier.DoesNotExist:
            raise serializers.ValidationError({"ticket_tier_id": "Ticket tier not found."})

        if tier.event.status != tier.event.Status.PUBLISHED:
            raise serializers.ValidationError("Tickets are only available for published events.")

        return attrs

    def create(self, validated_data):
        tier_id = validated_data.pop("ticket_tier_id")
        quantity = validated_data["quantity"]

        with transaction.atomic():
            tier = (
                TicketTier.objects.select_for_update()
                .select_related("event")
                .get(pk=tier_id)
            )
            reserved_quantity = (
                Order.objects.filter(
                    ticket_tier=tier,
                    status=Order.Status.PENDING,
                ).aggregate(total=Sum("quantity"))["total"]
                or 0
            )
            available_quantity = tier.remaining_quantity - reserved_quantity
            if available_quantity < quantity:
                raise serializers.ValidationError(
                    {
                        "quantity": (
                            f"Only {available_quantity} tickets left in {tier.name}."
                        )
                    }
                )

            if tier.event.status != tier.event.Status.PUBLISHED:
                raise serializers.ValidationError(
                    "Tickets are only available for published events."
                )

            order = Order.objects.create(
                buyer=self.context["request"].user,
                event=tier.event,
                ticket_tier=tier,
                quantity=quantity,
                total_amount=tier.price * quantity,
                status=Order.Status.PENDING,
            )
            if tier.price == 0:
                order = fulfill_order(order)
            return order


class OrderDetailSerializer(serializers.ModelSerializer):
    event_title = serializers.CharField(source="event.title", read_only=True)
    tier_name = serializers.CharField(source="ticket_tier.name", read_only=True)
    tickets = TicketSerializer(many=True, read_only=True)

    class Meta:
        model = Order
        fields = [
            "id",
            "reference",
            "event",
            "event_title",
            "ticket_tier",
            "tier_name",
            "quantity",
            "total_amount",
            "status",
            "tickets",
            "created_at",
        ]


class CheckInSerializer(serializers.Serializer):
    identifier = serializers.CharField(
        help_text="Enter ticket_code (e.g. TKT-1A2B3C4D) or qr_token UUID"
    )
