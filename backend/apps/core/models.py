from django.contrib.postgres.indexes import BrinIndex
from django.db import models

from .uuid7 import uuid7


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class UUIDModel(TimeStampedModel):
    """Base for entities whose id appears in URLs (UUIDv7, not guessable)."""

    id = models.UUIDField(primary_key=True, default=uuid7, editable=False)

    class Meta:
        abstract = True


class ImmutableRecordError(Exception):
    """Raised when code tries to update or delete an append-only record."""


class AuditLog(models.Model):
    """Append-only log of sensitive actions (doc 08, table 31).

    No hard FK to child profiles so that the log survives deletion of a child.
    The application DB role should only have INSERT/SELECT on this table
    (see the apply_db_privileges management command).
    """

    id = models.BigAutoField(primary_key=True)
    actor = models.ForeignKey(
        "accounts.User",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
        db_index=False,
    )
    actor_role = models.CharField(max_length=16, blank=True)
    action = models.CharField(max_length=64)
    target_type = models.CharField(max_length=40, blank=True)
    target_id = models.CharField(max_length=64, blank=True)
    child_id = models.UUIDField(null=True, blank=True)
    ip_hash = models.CharField(max_length=64, blank=True)
    user_agent = models.CharField(max_length=255, blank=True)
    request_id = models.CharField(max_length=64, blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "audit_logs"
        ordering = ["-created_at", "-id"]
        indexes = [
            models.Index(fields=["actor", "-created_at"], name="audit_actor_created_ix"),
            models.Index(fields=["target_type", "target_id"], name="audit_target_ix"),
            models.Index(fields=["child_id", "-created_at"], name="audit_child_created_ix"),
            models.Index(fields=["action", "-created_at"], name="audit_action_created_ix"),
            BrinIndex(fields=["created_at"], name="audit_created_brin"),
        ]

    def __str__(self):
        return f"{self.created_at:%Y-%m-%d %H:%M} {self.action}"

    def save(self, *args, **kwargs):
        if not self._state.adding:
            raise ImmutableRecordError("audit_logs is append-only.")
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise ImmutableRecordError("audit_logs is append-only.")
