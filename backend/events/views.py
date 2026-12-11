from rest_framework import generics, permissions
from rest_framework.exceptions import PermissionDenied
from .models import Category, Event
from .serializers import (
    CategorySerializer,
    EventCreateSerializer,
    EventSerializer,
)


class CategoryListView(generics.ListAPIView):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [permissions.AllowAny]


class EventListView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        queryset = Event.objects.filter(
            status=Event.Status.PUBLISHED
        ).select_related("category", "organizer").prefetch_related("ticket_tiers")

        category_slug = self.request.query_params.get("category")
        featured = self.request.query_params.get("featured")
        search = self.request.query_params.get("search")

        if category_slug:
            queryset = queryset.filter(category__slug=category_slug)
        if featured in ("true", "1", "True"):
            queryset = queryset.filter(is_featured=True)
        if search:
            queryset = queryset.filter(title__icontains=search)

        return queryset

    def get_serializer_class(self):
        if self.request.method == "POST":
            return EventCreateSerializer
        return EventSerializer

    def perform_create(self, serializer):
        user = self.request.user
        if user.role not in ("ORGANIZER", "ADMIN") and not user.is_superuser:
            raise PermissionDenied("Only Organizers or Admins can create events.")
        serializer.save(organizer=user)


class EventDetailView(generics.RetrieveAPIView):
    queryset = Event.objects.select_related("category", "organizer").prefetch_related(
        "ticket_tiers"
    )
    serializer_class = EventSerializer
    permission_classes = [permissions.AllowAny]
    lookup_field = "slug"
