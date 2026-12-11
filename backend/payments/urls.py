from django.urls import path
from .views import (
    InitiateStkPushView,
    MpesaCallbackView,
    TransactionStatusView,
)

urlpatterns = [
    path("stk-push/", InitiateStkPushView.as_view(), name="mpesa-stk-push"),
    path("callback/", MpesaCallbackView.as_view(), name="mpesa-callback"),
    path(
        "status/<str:checkout_request_id>/",
        TransactionStatusView.as_view(),
        name="mpesa-tx-status",
    ),
]
