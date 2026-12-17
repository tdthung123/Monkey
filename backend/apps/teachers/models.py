from django.conf import settings
from django.db import models
from django.db.models import Q

from apps.core.models import TimeStampedModel


class VerificationStatus(models.TextChoices):
    PENDING = "pending", "Chờ xác minh"
    VERIFIED = "verified", "Đã xác minh"
    REJECTED = "rejected", "Bị từ chối"


class TeacherProfile(TimeStampedModel):
    """1-1 extension of users for teachers (doc 08, table 2)."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        primary_key=True,
        on_delete=models.CASCADE,
        related_name="teacher_profile",
    )
    school_name = models.CharField(max_length=150)
    province = models.CharField(max_length=60, blank=True)
    verification_status = models.CharField(
        max_length=10, choices=VerificationStatus.choices, default=VerificationStatus.PENDING
    )
    verified_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )
    verified_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "teacher_profiles"
        constraints = [
            models.CheckConstraint(
                condition=Q(verification_status__in=VerificationStatus.values),
                name="teacher_verification_valid",
            ),
            models.CheckConstraint(condition=~Q(school_name=""), name="teacher_school_not_empty"),
        ]
        indexes = [models.Index(fields=["verification_status"], name="teacher_verif_ix")]

    def __str__(self):
        return f"teacher:{self.user_id}"

    @property
    def is_verified(self):
        return self.verification_status == VerificationStatus.VERIFIED
