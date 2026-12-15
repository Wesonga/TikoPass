from django.urls import path
from .views import (
    CategoryListView,
    EventDetailView,
    EventListView,
    OrganizerEventListView,
)

urlpatterns = [
    path("categories/", CategoryListView.as_view(), name="category-list"),
    path("mine/", OrganizerEventListView.as_view(), name="organizer-event-list"),
    path("", EventListView.as_view(), name="event-list"),
    path("<slug:slug>/", EventDetailView.as_view(), name="event-detail"),
]
