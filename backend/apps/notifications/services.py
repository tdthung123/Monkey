from datetime import timedelta

from django.utils import timezone

from .models import Notification

READ_RETENTION_DAYS = 90


def notify(recipient, kind: str, title: str, body: str = "", **payload) -> Notification:
    clean = {k: str(v) for k, v in payload.items() if v is not None}
    return Notification.objects.create(
        recipient=recipient, kind=kind, title=title, body=body, payload=clean
    )


def mark_read(notification: Notification) -> Notification:
    if notification.read_at is None:
        notification.read_at = timezone.now()
        notification.save(update_fields=["read_at"])
    return notification


def mark_all_read(user) -> int:
    return Notification.objects.filter(recipient=user, read_at__isnull=True).update(
        read_at=timezone.now()
    )


def purge_read() -> int:
    """Read notifications are deleted after 90 days (doc 08, table 30)."""
    cutoff = timezone.now() - timedelta(days=READ_RETENTION_DAYS)
    deleted, _ = Notification.objects.filter(read_at__lt=cutoff).delete()
    return deleted
