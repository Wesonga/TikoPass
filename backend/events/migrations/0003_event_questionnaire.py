from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("events", "0002_event_pending_approval"),
    ]

    operations = [
        migrations.AddField(model_name="event", name="planned_attendance", field=models.PositiveIntegerField(blank=True, null=True)),
        migrations.AddField(model_name="event", name="venue_capacity", field=models.PositiveIntegerField(blank=True, null=True)),
        migrations.AddField(model_name="event", name="security_plan", field=models.TextField(blank=True)),
        migrations.AddField(model_name="event", name="medical_plan", field=models.TextField(blank=True)),
        migrations.AddField(model_name="event", name="emergency_plan", field=models.TextField(blank=True)),
        migrations.AddField(model_name="event", name="accessibility_plan", field=models.TextField(blank=True)),
        migrations.AddField(model_name="event", name="transport_parking_plan", field=models.TextField(blank=True)),
        migrations.AddField(model_name="event", name="cancellation_plan", field=models.TextField(blank=True)),
        migrations.AddField(model_name="event", name="refund_policy", field=models.TextField(blank=True)),
        migrations.AddField(model_name="event", name="cost_summary", field=models.TextField(blank=True)),
        migrations.AddField(model_name="event", name="organizer_declaration", field=models.BooleanField(default=False)),
        migrations.AddField(model_name="event", name="venue_evidence", field=models.FileField(blank=True, null=True, upload_to="event_evidence/venue/")),
        migrations.AddField(model_name="event", name="permit_evidence", field=models.FileField(blank=True, null=True, upload_to="event_evidence/permits/")),
        migrations.AddField(model_name="event", name="insurance_evidence", field=models.FileField(blank=True, null=True, upload_to="event_evidence/insurance/")),
        migrations.AddField(model_name="event", name="risk_score", field=models.PositiveSmallIntegerField(default=0)),
        migrations.AddField(model_name="event", name="rejection_reason", field=models.TextField(blank=True)),
        migrations.AddField(model_name="event", name="approval_notes", field=models.TextField(blank=True)),
    ]
