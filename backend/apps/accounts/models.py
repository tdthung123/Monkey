from django.contrib.auth.models import AbstractBaseUser, PermissionsMixin
from django.db import models
from django.db.models import Q
from django.db.models.functions import Lower
from django.utils import timezone

from apps.core.models import UUIDModel
from apps.core.uuid7 import uuid7

from .managers import UserManager


class Role(models.TextChoices):
    PARENT = "parent", "Phụ huynh"
    TEACHER = "teacher", "Giáo viên"
    ADMIN = "admin", "Quản trị viên"


class User(AbstractBaseUser, PermissionsMixin):
    """Account for parents, teachers and admins (doc 08, table 1).

    Children never have accounts. Email is stored lower-cased and unique
    case-insensitively (functional unique index on LOWER(email)).
    """

    id = models.UUIDField(primary_key=True, default=uuid7, editable=False)
    email = models.EmailField(max_length=254)
    role = models.CharField(max_length=16, choices=Role.choices)
    full_name = models.CharField(max_length=100)
    phone = models.CharField(max_length=20, blank=True, null=True)  # noqa: DJ001 - NULL = not given
    locale = models.CharField(max_length=10, default="vi")
    parent_pin_hash = models.CharField(max_length=128, blank=True, null=True)  # noqa: DJ001 - CHECK uses NULL
    pin_failed_count = models.PositiveSmallIntegerField(default=0)
    pin_locked_until = models.DateTimeField(null=True, blank=True)
    is_email_verified = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    # Set when the user asks to delete the account; hard-deleted after the grace period.
    deleted_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = UserManager()

    USERNAME_FIELD = "email"
    EMAIL_FIELD = "email"
    REQUIRED_FIELDS = ["full_name"]

    class Meta:
        db_table = "users"
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(Lower("email"), name="users_email_ci_uniq"),
            models.CheckConstraint(condition=Q(role__in=Role.values), name="users_role_valid"),
            models.CheckConstraint(
                condition=Q(role=Role.PARENT) | Q(parent_pin_hash__isnull=True),
                name="users_pin_only_parent",
            ),
            models.CheckConstraint(condition=~Q(email=""), name="users_email_not_empty"),
        ]
        indexes = [
            models.Index(fields=["role", "is_active"], name="users_role_active_ix"),
            models.Index(
                fields=["created_at"],
                name="users_not_deleted_ix",
                condition=Q(deleted_at__isnull=True),
            ),
        ]

    def __str__(self):
        return f"{self.role}:{self.pk}"

    def save(self, *args, **kwargs):
        if self.email:
            self.email = UserManager.normalize_email(self.email)
        super().save(*args, **kwargs)

    @property
    def is_parent(self):
        return self.role == Role.PARENT

    @property
    def is_teacher(self):
        return self.role == Role.TEACHER

    @property
    def has_parent_pin(self):
        return bool(self.parent_pin_hash)

    @property
    def deletion_scheduled(self):
        return self.deleted_at is not None


class AuthSession(UUIDModel):
    """One login session / device. Holds the only valid refresh token id (rotation)."""

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="auth_sessions")
    refresh_jti = models.CharField(max_length=64, unique=True)
    # Previous refresh id, accepted as a benign race (no reuse alarm) for a few seconds.
    previous_jti = models.CharField(max_length=64, blank=True)
    rotated_at = models.DateTimeField(null=True, blank=True)
    user_agent = models.CharField(max_length=255, blank=True)
    ip_hash = models.CharField(max_length=64, blank=True)
    last_used_at = models.DateTimeField(default=timezone.now)
    expires_at = models.DateTimeField()
    revoked_at = models.DateTimeField(null=True, blank=True)
    revoke_reason = models.CharField(max_length=32, blank=True)

    class Meta:
        db_table = "auth_sessions"
        ordering = ["-last_used_at"]
        indexes = [models.Index(fields=["user", "revoked_at"], name="auth_sess_user_revoked_ix")]

    def __str__(self):
        return f"session:{self.pk}"

    @property
    def is_active(self):
        return self.revoked_at is None and self.expires_at > timezone.now()


class ConsentType(models.TextChoices):
    TERMS = "terms", "Điều khoản sử dụng"
    PRIVACY_POLICY = "privacy_policy", "Chính sách quyền riêng tư"
    CHILD_DATA_PROCESSING = "child_data_processing", "Xử lý dữ liệu học tập của trẻ"
    AI_ANALYSIS = "ai_analysis", "Phân tích và đề xuất bằng AI"
    TEACHER_SHARING = "teacher_sharing", "Chia sẻ dữ liệu với giáo viên"
    MARKETING_EMAIL = "marketing_email", "Nhận email giới thiệu tính năng"


# Consents tied to accepting a legal document; they cannot be withdrawn on their own
# (withdrawing them means deleting the account).
LEGAL_CONSENT_TYPES = {ConsentType.TERMS, ConsentType.PRIVACY_POLICY}
# Consents only meaningful for parent accounts.
PARENT_ONLY_CONSENT_TYPES = set(ConsentType.values) - {c.value for c in LEGAL_CONSENT_TYPES}
# Consents that may be given for one specific child (child_id set) or account-wide.
CHILD_SCOPED_CONSENT_TYPES = {ConsentType.AI_ANALYSIS, ConsentType.TEACHER_SHARING}


class ConsentStatus(models.TextChoices):
    GRANTED = "granted", "Đã đồng ý"
    WITHDRAWN = "withdrawn", "Đã rút"
    # Added to the approved design: a consent replaced by a newer policy version.
    SUPERSEDED = "superseded", "Đã thay bằng phiên bản mới"


class ParentConsent(UUIDModel):
    """Append-only, versioned consent per purpose (doc 08, table 4).

    The FK column keeps the approved name `parent_id`; teachers also store their
    acceptance of the terms/privacy policy here (account-holder consent).
    `child` is NULL for account-wide consents.
    """

    parent = models.ForeignKey(User, on_delete=models.CASCADE, related_name="consents")
    child = models.ForeignKey(
        "children.ChildProfile",
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="consents",
    )
    consent_type = models.CharField(max_length=40, choices=ConsentType.choices)
    policy_version = models.CharField(max_length=20)
    status = models.CharField(
        max_length=12, choices=ConsentStatus.choices, default=ConsentStatus.GRANTED
    )
    granted_at = models.DateTimeField(default=timezone.now)
    withdrawn_at = models.DateTimeField(null=True, blank=True)
    ip_hash = models.CharField(max_length=64, blank=True)

    class Meta:
        db_table = "parent_consents"
        ordering = ["-granted_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(consent_type__in=ConsentType.values), name="consent_type_valid"
            ),
            models.CheckConstraint(
                condition=Q(status__in=ConsentStatus.values), name="consent_status_valid"
            ),
            models.CheckConstraint(
                condition=Q(status=ConsentStatus.GRANTED) | Q(withdrawn_at__isnull=False),
                name="consent_withdrawn_has_time",
            ),
            models.UniqueConstraint(
                fields=["parent", "child", "consent_type"],
                condition=Q(status=ConsentStatus.GRANTED),
                nulls_distinct=False,
                name="consent_one_active_per_type",
            ),
        ]
        indexes = [
            models.Index(fields=["parent", "consent_type", "status"], name="consent_lookup_ix")
        ]

    def __str__(self):
        return f"{self.consent_type}@{self.policy_version}:{self.status}"


class DataRequestType(models.TextChoices):
    EXPORT = "export", "Xuất dữ liệu"
    DELETE = "delete", "Xóa dữ liệu"


class DataRequestStatus(models.TextChoices):
    PENDING = "pending", "Đang chờ"
    PROCESSING = "processing", "Đang xử lý"
    COMPLETED = "completed", "Hoàn tất"
    CANCELLED = "cancelled", "Đã hủy"
    FAILED = "failed", "Thất bại"


OPEN_DATA_REQUEST_STATUSES = [DataRequestStatus.PENDING, DataRequestStatus.PROCESSING]


class DataRequest(UUIDModel):
    """Export / deletion request (doc 08, table 5). `child_id` arrives in Sprint 2."""

    requested_by = models.ForeignKey(
        User, null=True, on_delete=models.SET_NULL, related_name="data_requests"
    )
    request_type = models.CharField(max_length=10, choices=DataRequestType.choices)
    status = models.CharField(
        max_length=12, choices=DataRequestStatus.choices, default=DataRequestStatus.PENDING
    )
    due_at = models.DateTimeField()
    completed_at = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    result_file_key = models.CharField(max_length=255, blank=True)
    result_expires_at = models.DateTimeField(null=True, blank=True)
    failure_reason = models.CharField(max_length=255, blank=True)

    class Meta:
        db_table = "data_requests"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(request_type__in=DataRequestType.values), name="datareq_type_valid"
            ),
            models.CheckConstraint(
                condition=Q(status__in=DataRequestStatus.values), name="datareq_status_valid"
            ),
            models.UniqueConstraint(
                fields=["requested_by", "request_type"],
                condition=Q(status__in=OPEN_DATA_REQUEST_STATUSES),
                name="datareq_one_open_per_type",
            ),
        ]
        indexes = [models.Index(fields=["status", "due_at"], name="datareq_status_due_ix")]

    def __str__(self):
        return f"{self.request_type}:{self.status}"

    @property
    def download_available(self):
        return (
            self.request_type == DataRequestType.EXPORT
            and self.status == DataRequestStatus.COMPLETED
            and bool(self.result_file_key)
            and self.result_expires_at is not None
            and self.result_expires_at > timezone.now()
        )


class AdminMFA(models.Model):
    """TOTP second factor for admin accounts (FR-AUTH-13).

    The shared secret is encrypted with MFA_ENCRYPTION_KEY (Fernet), so a database dump alone
    does not let anyone generate codes. `last_used_step` blocks replaying a code.
    """

    user = models.OneToOneField(
        User, primary_key=True, on_delete=models.CASCADE, related_name="mfa"
    )
    secret_encrypted = models.TextField()
    confirmed_at = models.DateTimeField(null=True, blank=True)
    last_used_step = models.BigIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "user_mfa"

    def __str__(self) -> str:
        return f"2FA {self.user_id} ({'bật' if self.enabled else 'chưa xác nhận'})"

    @property
    def enabled(self) -> bool:
        return self.confirmed_at is not None


class MFARecoveryCode(models.Model):
    """One-time recovery codes (stored as SHA-256; each code has 50 random bits)."""

    id = models.UUIDField(primary_key=True, default=uuid7, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="mfa_recovery_codes")
    code_hash = models.CharField(max_length=64)
    used_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "user_mfa_recovery_codes"
        indexes = [models.Index(fields=["user", "used_at"], name="mfa_codes_user_used_idx")]

    def __str__(self) -> str:
        return f"Mã khôi phục {self.pk}"
