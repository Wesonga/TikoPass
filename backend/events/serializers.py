from rest_framework import serializers
from .models import Category, Event, TicketTier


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
            "ticket_tiers",
            "created_at",
        ]
        read_only_fields = ["organizer", "slug", "created_at"]


class EventCreateSerializer(serializers.ModelSerializer):
    ticket_tiers = TicketTierSerializer(many=True, required=False)

    class Meta:
        model = Event
        fields = [
            "id",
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
        ]
        read_only_fields = ["id", "is_featured"]

    def create(self, validated_data):
        tiers_data = validated_data.pop("ticket_tiers", [])
        event = Event.objects.create(**validated_data)
        for tier in tiers_data:
            TicketTier.objects.create(event=event, **tier)
        return event
