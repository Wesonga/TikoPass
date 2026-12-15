from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as DjangoUserAdmin
from .models import User


@admin.register(User)
class UserAdmin(DjangoUserAdmin):
    fieldsets = DjangoUserAdmin.fieldsets + (
        ("TikoPass profile", {"fields": ("role", "phone_number", "organization_name")}),
    )
    add_fieldsets = DjangoUserAdmin.add_fieldsets + (
        (
            "TikoPass profile",
            {"fields": ("role", "phone_number", "organization_name")},
        ),
    )
    list_display = DjangoUserAdmin.list_display + ("role", "organization_name")
    list_filter = DjangoUserAdmin.list_filter + ("role",)
