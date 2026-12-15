import json
from django.db import transaction
from rest_framework import serializers
from .models import Category, Event, TicketTier


def calculate_event_risk_score(attrs):
    score = 100
    planned = attrs.get("planned_attendance")
    capacity = attrs.get("venue_capacity")
    if planned and capacity and planned > capacity:
        score -= 40
    if not attrs.get("venue_evidence"):
        score -= 20
    if not str(attrs.get("security_plan", "")).strip():
        score -= 20
    if not str(attrs.get("medical_plan", "")).strip():
        score -= 10
    if not str(attrs.get("emergency_plan", "")).strip():
        score -= 10
    if not str(attrs.get("refund_policy", "")).strip():
        score -= 15
    if not str(attrs.get("cancellation_plan", "")).strip():
        score -= 10
    if planned and planned >= 500 and not attrs.get("permit_evidence"):
        score -= 20
    if planned and planned >= 500 and not attrs.get("insurance_evidence"):
        score -= 10
    if not str(attrs.get("cost_summary", "")).strip():
        score -= 5
    return max(score, 0)


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["id", "name", "slug", "description"]


class TicketTierSerializer(serializers.ModelSerializer):
    remaining_quantity = serializers.IntegerField(read_only=True)

    class Meta:
        model = TicketTier
        fields = [
            "id",
            "name",
            "price",
            "total_quantity",
            "tickets_sold",
            "remaining_quantity",
            "sales_start",
            "sales_end",
        ]
        read_only_fields = ["tickets_sold", "remaining_quantity"]


class EventSerializer(serializers.ModelSerializer):
    PRIVATE_REVIEW_FIELDS = (
        "planned_attendance",
        "venue_capacity",
        "security_plan",
        "medical_plan",
        "emergency_plan",
        "accessibility_plan",
        "transport_parking_plan",
        "cancellation_plan",
        "refund_policy",
        "cost_summary",
        "organizer_declaration",
        "venue_evidence",
        "permit_evidence",
        "insurance_evidence",
        "risk_score",
        "rejection_reason",
        "approval_notes",
    )

    category_detail = CategorySerializer(source="category", read_only=True)
    ticket_tiers = TicketTierSerializer(many=True, read_only=True)
    organizer_name = serializers.CharField(
        source="organizer.username",
        read_only=True,
    )

    class Meta:
        model = Event
        fields = [
            "id",
            "organizer",
            "organizer_name",
            "category",
            "category_detail",
            "title",
            "slug",
            "description",
            "poster",
            "venue",
            "location_area",
            "start_datetime",
            "end_datetime",
            "status",
            "is_featured",
            "planned_attendance",
            "venue_capacity",
            "security_plan",
            "medical_plan",
            "emergency_plan",
            "accessibility_plan",
            "transport_parking_plan",
            "cancellation_plan",
            "refund_policy",
            "cost_summary",
            "organizer_declaration",
            "venue_evidence",
            "permit_evidence",
            "insurance_evidence",
            "risk_score",
            "rejection_reason",
            "approval_notes",
            "ticket_tiers",
            "created_at",
        ]
        read_only_fields = ["organizer", "slug", "created_at"]

    def to_representation(self, instance):
        representation = super().to_representation(instance)
        request = self.context.get("request")
        user = request.user if request else None
        is_admin = user and (
            user.is_superuser or getattr(user, "role", None) == "ADMIN"
        )
        is_organizer_owner = (
            user
            and user.is_authenticated
            and getattr(user, "role", None) == "ORGANIZER"
            and instance.organizer_id == user.pk
        )

        if not is_admin and not is_organizer_owner:
            for field in self.PRIVATE_REVIEW_FIELDS:
                representation.pop(field, None)
        return representation


class EventCreateSerializer(serializers.ModelSerializer):
    ticket_tiers = TicketTierSerializer(many=True, required=False)

    class Meta:
        model = Event
        fields = [
            "id",
            "slug",
            "category",
            "title",
            "description",
            "poster",
            "venue",
            "location_area",
            "start_datetime",
            "end_datetime",
            "status",
            "is_featured",
            "ticket_tiers",
            "planned_attendance",
            "venue_capacity",
            "security_plan",
            "medical_plan",
            "emergency_plan",
            "accessibility_plan",
            "transport_parking_plan",
            "cancellation_plan",
            "refund_policy",
            "cost_summary",
            "organizer_declaration",
            "venue_evidence",
            "permit_evidence",
            "insurance_evidence",
        ]
        read_only_fields = ["id", "slug", "is_featured"]

    def to_internal_value(self, data):
        tiers_data = data.get("ticket_tiers")
        if isinstance(tiers_data, str):
            try:
                tiers_data = json.loads(tiers_data)
            except json.JSONDecodeError:
                raise serializers.ValidationError(
                    {"ticket_tiers": "Provide ticket tiers as a valid JSON list."}
                )
            if not isinstance(tiers_data, list):
                raise serializers.ValidationError(
                    {"ticket_tiers": "Provide ticket tiers as a JSON list."}
                )

            data = {key: data.get(key) for key in data}
            data["ticket_tiers"] = tiers_data
        return super().to_internal_value(data)

    def validate(self, attrs):
        start_datetime = attrs.get("start_datetime")
        end_datetime = attrs.get("end_datetime")
        if start_datetime and end_datetime and end_datetime <= start_datetime:
            raise serializers.ValidationError(
                {"end_datetime": "Event end time must be after its start time."}
            )

        tiers = attrs.get("ticket_tiers", [])
        if not tiers:
            raise serializers.ValidationError(
                {"ticket_tiers": "Add at least one ticket tier."}
            )
        tier_names = [tier["name"].strip().casefold() for tier in tiers]
        if len(tier_names) != len(set(tier_names)):
            raise serializers.ValidationError(
                {"ticket_tiers": "Ticket tier names must be unique within the event."}
            )

        planned = attrs.get("planned_attendance")
        capacity = attrs.get("venue_capacity")
        if planned is not None and capacity is not None and planned > capacity:
            raise serializers.ValidationError(
                {
                    "planned_attendance": (
                        "Planned attendance cannot exceed documented venue capacity."
                    )
                }
            )

        required_text_fields = (
            "security_plan",
            "medical_plan",
            "emergency_plan",
            "refund_policy",
            "cancellation_plan",
        )
        for field_name in required_text_fields:
            if not str(attrs.get(field_name, "")).strip():
                raise serializers.ValidationError(
                    {field_name: "This safety and logistics detail is required."}
                )

        if not attrs.get("venue_evidence"):
            raise serializers.ValidationError(
                {
                    "venue_evidence": (
                        "Upload venue capacity or booking evidence."
                    )
                }
            )
        if planned is not None and planned >= 500:
            if not attrs.get("permit_evidence"):
                raise serializers.ValidationError(
                    {"permit_evidence": "A permit or authorization document is required for events planning 500 or more attendees."}
                )
            if not attrs.get("insurance_evidence"):
                raise serializers.ValidationError(
                    {"insurance_evidence": "Insurance or liability evidence is required for events planning 500 or more attendees."}
                )

        if not attrs.get("organizer_declaration"):
            raise serializers.ValidationError(
                {
                    "organizer_declaration": (
                        "Organizer must confirm the declaration before submission."
                    )
                }
            )
        return attrs

    def create(self, validated_data):
        tiers_data = validated_data.pop("ticket_tiers", [])
        with transaction.atomic():
            event = Event.objects.create(**validated_data)
            event.risk_score = calculate_event_risk_score(validated_data)
            event.save(update_fields=["risk_score"])
            for tier in tiers_data:
                TicketTier.objects.create(event=event, **tier)
        return event


class EventUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Event
        fields = [
            "category",
            "title",
            "description",
            "poster",
            "venue",
            "location_area",
            "start_datetime",
            "end_datetime",
            "status",
            "planned_attendance",
            "venue_capacity",
            "security_plan",
            "medical_plan",
            "emergency_plan",
            "accessibility_plan",
            "transport_parking_plan",
            "cancellation_plan",
            "refund_policy",
            "cost_summary",
            "organizer_declaration",
            "venue_evidence",
            "permit_evidence",
            "insurance_evidence",
        ]

    def validate(self, attrs):
        start_datetime = attrs.get("start_datetime", self.instance.start_datetime)
        end_datetime = attrs.get("end_datetime", self.instance.end_datetime)
        if end_datetime <= start_datetime:
            raise serializers.ValidationError(
                {"end_datetime": "Event end time must be after its start time."}
            )
        planned = attrs.get("planned_attendance", self.instance.planned_attendance)
        capacity = attrs.get("venue_capacity", self.instance.venue_capacity)
        if planned is not None and capacity is not None and planned > capacity:
            raise serializers.ValidationError(
                {"planned_attendance": "Planned attendance cannot exceed documented venue capacity."}
            )
        new_status = attrs.get("status", self.instance.status)
        if new_status == Event.Status.PENDING_APPROVAL:
            required_text_fields = (
                ("security_plan", "security plan"),
                ("medical_plan", "medical plan"),
                ("emergency_plan", "emergency plan"),
                ("refund_policy", "refund policy"),
                ("cancellation_plan", "cancellation plan"),
            )
            for field_name, label in required_text_fields:
                value = attrs.get(field_name, getattr(self.instance, field_name))
                if not str(value).strip():
                    raise serializers.ValidationError(
                        {field_name: f"A {label} is required before submission."}
                    )
            if not attrs.get("venue_evidence", self.instance.venue_evidence):
                raise serializers.ValidationError(
                    {"venue_evidence": "Venue evidence is required before submission."}
                )
            if not attrs.get("organizer_declaration", self.instance.organizer_declaration):
                raise serializers.ValidationError(
                    {"organizer_declaration": "Organizer declaration is required before submission."}
                )
        if (
            self.instance.status == Event.Status.CANCELLED
            and attrs.get("status", Event.Status.CANCELLED) != Event.Status.CANCELLED
        ):
            raise serializers.ValidationError(
                {"status": "Cancelled events cannot be reopened."}
            )
        return attrs
