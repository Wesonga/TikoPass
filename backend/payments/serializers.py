from rest_framework import serializers
from .models import MpesaTransaction


class StkPushRequestSerializer(serializers.Serializer):
    order_id = serializers.IntegerField()
    phone_number = serializers.CharField(
        max_length=15,
        help_text="Format: 2547XXXXXXXX or 2541XXXXXXXX",
    )

    def validate_phone_number(self, value):
        cleaned = "".join(ch for ch in value if ch.isdigit())
        if cleaned.startswith("0") and len(cleaned) == 10:
            cleaned = "254" + cleaned[1:]
        elif cleaned.startswith("+254"):
            cleaned = cleaned[1:]
        if not (cleaned.startswith("254") and len(cleaned) == 12):
            raise serializers.ValidationError(
                "Enter a valid Kenyan mobile number like 254712345678."
            )
        return cleaned


class MpesaTransactionSerializer(serializers.ModelSerializer):
    class Meta:
        model = MpesaTransaction
        fields = [
            "id",
            "order",
            "phone_number",
            "amount",
            "account_reference",
            "merchant_request_id",
            "checkout_request_id",
            "mpesa_receipt_number",
            "result_code",
            "result_desc",
            "status",
            "created_at",
        ]
