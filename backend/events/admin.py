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
