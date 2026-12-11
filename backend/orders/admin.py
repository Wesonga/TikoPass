from django.contrib import admin
from .models import Order, Ticket


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = (
        "reference",
        "buyer",
        "event",
        "ticket_tier",
        "quantity",
        "total_amount",
        "status",
        "created_at",
    )
    list_filter = ("status", "event")
    search_fields = ("reference", "buyer__username", "event__title")


@admin.register(Ticket)
class TicketAdmin(admin.ModelAdmin):
    list_display = (
        "ticket_code",
        "order",
        "attendee_name",
        "is_checked_in",
        "checked_in_at",
        "issued_at",
    )
    list_filter = ("is_checked_in",)
    search_fields = ("ticket_code", "attendee_name", "order__reference")
