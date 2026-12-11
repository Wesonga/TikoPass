import base64
from datetime import datetime
import os
from django.db import transaction
from django.db.models import F
from django.shortcuts import get_object_or_404
import requests
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from events.models import TicketTier
from orders.models import Order, Ticket
from .models import MpesaTransaction
from .serializers import MpesaTransactionSerializer, StkPushRequestSerializer


def fulfill_paid_order(order, mpesa_receipt=None):
    """Mark order PAID, increment sold count safely, and issue tickets once."""
    with transaction.atomic():
        locked_order = Order.objects.select_for_update().get(pk=order.pk)
        if locked_order.status == Order.Status.PAID:
            return

        tier = TicketTier.objects.select_for_update().get(pk=locked_order.ticket_tier_id)
        if tier.remaining_quantity < locked_order.quantity:
            raise ValueError("Insufficient remaining ticket inventory to fulfill order.")

        TicketTier.objects.filter(pk=tier.pk).update(
            tickets_sold=F("tickets_sold") + locked_order.quantity
        )

        locked_order.status = Order.Status.PAID
        locked_order.save(update_fields=["status", "updated_at"])

        buyer = locked_order.buyer
        attendee_name = (
            f"{buyer.first_name} {buyer.last_name}".strip() or buyer.username
        )
        for _ in range(locked_order.quantity):
            Ticket.objects.create(
                order=locked_order,
                attendee_name=attendee_name,
                attendee_phone=buyer.phone_number or "",
            )


def get_daraja_access_token():
    consumer_key = os.getenv("DARAJA_CONSUMER_KEY")
    consumer_secret = os.getenv("DARAJA_CONSUMER_SECRET")
    auth_url = os.getenv(
        "DARAJA_AUTH_URL",
        "https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials",
    )
    response = requests.get(
        auth_url,
        auth=(consumer_key, consumer_secret),
        timeout=20,
    )
    response.raise_for_status()
    return response.json()["access_token"]


class InitiateStkPushView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = StkPushRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        order = get_object_or_404(
            Order,
            pk=serializer.validated_data["order_id"],
            buyer=request.user,
        )
        if order.status == Order.Status.PAID:
            return Response(
                {"detail": "This order is already paid."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        phone = serializer.validated_data["phone_number"]
        amount_int = int(round(float(order.total_amount)))

        shortcode = os.getenv("DARAJA_SHORTCODE", "174379")
        passkey = os.getenv("DARAJA_PASSKEY", "")
        callback_url = os.getenv("DARAJA_CALLBACK_URL", "")
        stk_url = os.getenv(
            "DARAJA_STK_URL",
            "https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest",
        )

        timestamp = datetime.now().strftime("%Y%m%d%H%M%S")
        password_raw = f"{shortcode}{passkey}{timestamp}".encode("utf-8")
        password_b64 = base64.b64encode(password_raw).decode("utf-8")

        token = get_daraja_access_token()
        payload = {
            "BusinessShortCode": shortcode,
            "Password": password_b64,
            "Timestamp": timestamp,
            "TransactionType": "CustomerPayBillOnline",
            "Amount": amount_int,
            "PartyA": phone,
            "PartyB": shortcode,
            "PhoneNumber": phone,
            "CallBackURL": callback_url,
            "AccountReference": order.reference[:12],
            "TransactionDesc": f"TicoPass {order.reference}",
        }

        daraja_res = requests.post(
            stk_url,
            json=payload,
            headers={"Authorization": f"Bearer {token}"},
            timeout=25,
        )
        daraja_data = daraja_res.json()

        if daraja_res.status_code != 200 or daraja_data.get("ResponseCode") != "0":
            return Response(
                {
                    "detail": "Failed to initiate M-Pesa STK Push.",
                    "daraja_response": daraja_data,
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )

        tx = MpesaTransaction.objects.create(
            order=order,
            phone_number=phone,
            amount=order.total_amount,
            account_reference=order.reference,
            merchant_request_id=daraja_data.get("MerchantRequestID", ""),
            checkout_request_id=daraja_data.get("CheckoutRequestID", ""),
            status=MpesaTransaction.Status.INITIATED,
        )

        return Response(
            {
                "detail": "STK Push sent. Enter your M-Pesa PIN on your phone.",
                "transaction": MpesaTransactionSerializer(tx).data,
            },
            status=status.HTTP_200_OK,
        )


class MpesaCallbackView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        data = request.data
        stk_callback = data.get("Body", {}).get("stkCallback", {})

        checkout_id = stk_callback.get("CheckoutRequestID")
        result_code = stk_callback.get("ResultCode")
        result_desc = stk_callback.get("ResultDesc", "")

        with transaction.atomic():
            tx = (
                MpesaTransaction.objects.select_for_update()
                .filter(checkout_request_id=checkout_id)
                .first()
            )
            if not tx:
                return Response({"ResultCode": 0, "ResultDesc": "Accepted"})

            order = Order.objects.select_for_update().get(pk=tx.order_id)
            tx.result_code = result_code
            tx.result_desc = result_desc
            tx.raw_callback = data

            if result_code == 0:
                metadata_items = stk_callback.get("CallbackMetadata", {}).get("Item", [])
                receipt = None
                for item in metadata_items:
                    if item.get("Name") == "MpesaReceiptNumber":
                        receipt = item.get("Value")
                        break

                tx.mpesa_receipt_number = receipt
                tx.status = MpesaTransaction.Status.SUCCESS
                tx.save()
                fulfill_paid_order(order, mpesa_receipt=receipt)
            else:
                tx.status = (
                    MpesaTransaction.Status.CANCELLED
                    if result_code == 1032
                    else MpesaTransaction.Status.FAILED
                )
                tx.save()

                has_other_initiated_payment = MpesaTransaction.objects.filter(
                    order=order,
                    status=MpesaTransaction.Status.INITIATED,
                ).exclude(pk=tx.pk).exists()
                if not has_other_initiated_payment and order.status == Order.Status.PENDING:
                    order.status = Order.Status.FAILED
                    order.save(update_fields=["status", "updated_at"])

        return Response({"ResultCode": 0, "ResultDesc": "Callback processed"})


class TransactionStatusView(generics.RetrieveAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = MpesaTransactionSerializer
    lookup_field = "checkout_request_id"

    def get_queryset(self):
        return MpesaTransaction.objects.filter(order__buyer=self.request.user)
