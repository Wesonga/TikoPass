from django.contrib import admin
from .models import Category, Event, TicketTier


class TicketTierInline(admin.TabularInline):
    model = TicketTier
    extra = 1


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "slug")
    prepopulated_fields = {"slug": ("name",)}
    search_fields = ("name",)


@admin.register(Event)
class EventAdmin(admin.ModelAdmin):
    list_display = (
        "title",
        "organizer",
        "category",
        "venue",
        "start_datetime",
        "status",
        "is_featured",
    )
    list_filter = ("status", "is_featured", "category")
    search_fields = ("title", "venue", "location_area")
    prepopulated_fields = {"slug": ("title",)}
    inlines = [TicketTierInline]
    actions = ("approve_events", "return_events_for_revision")
    fieldsets = (
        (None, {
            "fields": (
                "organizer",
                "category",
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
            )
        }),
        ("Capacity and logistics", {
            "fields": (
                "planned_attendance",
                "venue_capacity",
                "venue_evidence",
                "security_plan",
                "medical_plan",
                "emergency_plan",
                "accessibility_plan",
                "transport_parking_plan",
                "cancellation_plan",
                "refund_policy",
                "cost_summary",
                "permit_evidence",
                "insurance_evidence",
                "organizer_declaration",
            )
        }),
        ("Admin review", {
            "fields": (
                "risk_score",
                "approval_notes",
                "rejection_reason",
            )
        }),
    )

    @admin.action(description="Approve and publish selected events")
    def approve_events(self, request, queryset):
        updated = queryset.exclude(status=Event.Status.CANCELLED).update(
            status=Event.Status.PUBLISHED
        )
        self.message_user(request, f"{updated} event(s) approved and published.")

    @admin.action(description="Return selected events to draft")
    def return_events_for_revision(self, request, queryset):
        updated = queryset.exclude(status=Event.Status.CANCELLED).update(
            status=Event.Status.DRAFT
        )
        self.message_user(request, f"{updated} event(s) returned to draft.")


@admin.register(TicketTier)
class TicketTierAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "event",
        "price",
        "total_quantity",
        "tickets_sold",
        "remaining_quantity",
    )
    list_filter = ("event",)
