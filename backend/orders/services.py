from django.db import transaction
from django.db.models import F
from events.models import TicketTier
from .models import Order, Ticket


def fulfill_order(order):
    with transaction.atomic():
        locked_order = Order.objects.select_for_update().get(pk=order.pk)
        if locked_order.status == Order.Status.PAID:
            return locked_order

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

        return locked_order
