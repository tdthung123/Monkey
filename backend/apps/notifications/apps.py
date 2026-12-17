from django.apps import AppConfig


class NotificationsConfig(AppConfig):
    name = "apps.notifications"
    label = "notifications"
    verbose_name = "Thông báo"

    def ready(self):
        from apps.accounts.services.data_requests import register_exporter

        from .models import Notification

        def export_notifications(user) -> list:
            return list(
                Notification.objects.filter(recipient=user)
                .order_by("created_at")
                .values("kind", "title", "body", "read_at", "created_at")
            )

        register_exporter("notifications", export_notifications)
