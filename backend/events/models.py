from django.conf import settings
from django.db import models
from django.utils.text import slugify


class Category(models.Model):
    name = models.CharField(max_length=80, unique=True)
    slug = models.SlugField(max_length=100, unique=True, blank=True)
    description = models.TextField(blank=True)

    class Meta:
        verbose_name_plural = "Categories"
        ordering = ["name"]

    def save(self, *args, **kwargs):
        if not self.slug:
            base_slug = slugify(self.name)
            slug = base_slug
            counter = 1
            while Category.objects.filter(slug=slug).exclude(pk=self.pk).exists():
                slug = f"{base_slug}-{counter}"
                counter += 1
            self.slug = slug
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class Event(models.Model):
    class Status(models.TextChoices):
        DRAFT = "DRAFT", "Draft"
        PENDING_APPROVAL = "PENDING_APPROVAL", "Pending approval"
        PUBLISHED = "PUBLISHED", "Published"
        CANCELLED = "CANCELLED", "Cancelled"

    organizer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="organized_events",
    )
    category = models.ForeignKey(
        Category,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="events",
    )
    title = models.CharField(max_length=200)
    slug = models.SlugField(max_length=230, unique=True, blank=True)
    description = models.TextField()
    poster = models.ImageField(upload_to="event_posters/", blank=True, null=True)
    venue = models.CharField(max_length=200)
    location_area = models.CharField(
        max_length=120,
        blank=True,
        help_text="Example: Kenyatta University, Kahawa Sukari, Nairobi CBD",
    )
    start_datetime = models.DateTimeField()
    end_datetime = models.DateTimeField()
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.DRAFT,
    )
    is_featured = models.BooleanField(default=False)
    planned_attendance = models.PositiveIntegerField(null=True, blank=True)
    venue_capacity = models.PositiveIntegerField(null=True, blank=True)
    security_plan = models.TextField(blank=True)
    medical_plan = models.TextField(blank=True)
    emergency_plan = models.TextField(blank=True)
    accessibility_plan = models.TextField(blank=True)
    transport_parking_plan = models.TextField(blank=True)
    cancellation_plan = models.TextField(blank=True)
    refund_policy = models.TextField(blank=True)
    cost_summary = models.TextField(blank=True)
    organizer_declaration = models.BooleanField(default=False)
    venue_evidence = models.FileField(
        upload_to="event_evidence/venue/",
        blank=True,
        null=True,
    )
    permit_evidence = models.FileField(
        upload_to="event_evidence/permits/",
        blank=True,
        null=True,
    )
    insurance_evidence = models.FileField(
        upload_to="event_evidence/insurance/",
        blank=True,
        null=True,
    )
    risk_score = models.PositiveSmallIntegerField(default=0)
    rejection_reason = models.TextField(blank=True)
    approval_notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["start_datetime"]

    def save(self, *args, **kwargs):
        if not self.slug:
            base_slug = slugify(self.title) or "event"
            slug = base_slug
            counter = 1
            while Event.objects.filter(slug=slug).exclude(pk=self.pk).exists():
                slug = f"{base_slug}-{counter}"
                counter += 1
            self.slug = slug
        super().save(*args, **kwargs)

    def __str__(self):
        return self.title


class TicketTier(models.Model):
    event = models.ForeignKey(
        Event,
        on_delete=models.CASCADE,
        related_name="ticket_tiers",
    )
    name = models.CharField(
        max_length=100,
        help_text="Example: Early Bird, Regular, VIP",
    )
    price = models.DecimalField(max_digits=10, decimal_places=2)
    total_quantity = models.PositiveIntegerField()
    tickets_sold = models.PositiveIntegerField(default=0)
    sales_start = models.DateTimeField(blank=True, null=True)
    sales_end = models.DateTimeField(blank=True, null=True)

    class Meta:
        ordering = ["price"]
        unique_together = ("event", "name")

    @property
    def remaining_quantity(self):
        return max(self.total_quantity - self.tickets_sold, 0)

    def __str__(self):
        return f"{self.event.title} - {self.name} (KES {self.price})"
