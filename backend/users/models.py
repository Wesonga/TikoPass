from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    class Role(models.TextChoices):
        ATTENDEE = "ATTENDEE", "Attendee"
        ORGANIZER = "ORGANIZER", "Organizer"
        GATE_STAFF = "GATE_STAFF", "Gate Staff"
        ADMIN = "ADMIN", "Admin"

    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.ATTENDEE,
    )
    phone_number = models.CharField(
        max_length=15,
        blank=True,
        help_text="Format: 2547XXXXXXXX or 2541XXXXXXXX",
    )
    organization_name = models.CharField(
        max_length=150,
        blank=True,
        help_text="Optional club, campus group, or event brand name",
    )

    def __str__(self):
        return f"{self.username} ({self.get_role_display()})"
