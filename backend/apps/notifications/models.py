from django.conf import settings
from django.db import models
from django.db.models import F, Q

from apps.core.models import UUIDModel


class NotificationKind(models.TextChoices):
    TEACHER_INVITATION = "teacher_invitation", "Lời mời kết nối giáo viên"
    CONNECTION_ACCEPTED = "connection_accepted", "Phụ huynh đã chấp nhận kết nối"
    PERMISSION_REVOKED = "permission_revoked", "Phụ huynh đã thu hồi quyền"
    ASSIGNMENT_NEW = "assignment_new", "Bài được giao mới"
    TEACHER_VERIFIED = "teacher_verified", "Tài khoản giáo viên đã được xác minh"
    TEACHER_REJECTED = "teacher_rejected", "Tài khoản giáo viên chưa được xác minh"
    RECOMMENDATION_NEW = "recommendation_new", "Có gợi ý học mới cho bé"


class Notification(UUIDModel):
    """In-app notification (FR-PAR-08). `payload` holds ids only, never sensitive data."""

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications"
    )
    kind = models.CharField(max_length=30, choices=NotificationKind.choices)
    title = models.CharField(max_length=150)
    body = models.TextField(blank=True)
    payload = models.JSONField(default=dict, blank=True)
    read_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "notifications"
        constraints = [
            models.CheckConstraint(
                condition=Q(kind__in=NotificationKind.values), name="notification_kind_valid"
            )
        ]
        indexes = [
            models.Index(
                F("recipient"), F("read_at"), F("created_at").desc(), name="notification_inbox_ix"
            )
        ]

    def __str__(self):
        return f"{self.kind}:{self.recipient_id}"
