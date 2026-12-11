from django.urls import path
from .views import (
    MyTicketsListView,
    OrderDetailView,
    OrderListCreateView,
    TicketCheckInView,
)

urlpatterns = [
    path("", OrderListCreateView.as_view(), name="order-list-create"),
    path("<int:pk>/", OrderDetailView.as_view(), name="order-detail"),
    path("my-tickets/", MyTicketsListView.as_view(), name="my-tickets"),
    path("check-in/", TicketCheckInView.as_view(), name="ticket-check-in"),
]
