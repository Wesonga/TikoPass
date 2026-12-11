from django.urls import path
from .views import CategoryListView, EventDetailView, EventListView

urlpatterns = [
    path("categories/", CategoryListView.as_view(), name="category-list"),
    path("", EventListView.as_view(), name="event-list"),
    path("<slug:slug>/", EventDetailView.as_view(), name="event-detail"),
]
