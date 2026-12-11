from django.contrib import admin
from .models import MpesaTransaction


@admin.register(MpesaTransaction)
class MpesaTransactionAdmin(admin.ModelAdmin):
    list_display = (
        "account_reference",
        "order",
        "phone_number",
        "amount",
        "mpesa_receipt_number",
        "status",
        "created_at",
    )
    list_filter = ("status",)
    search_fields = (
        "account_reference",
        "phone_number",
        "mpesa_receipt_number",
        "checkout_request_id",
    )
