"""Versioned consents (UC-11, FR-PAR-07)."""

from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.core.audit import log_action
from apps.core.exceptions import ConflictError
from apps.core.utils import hash_ip

from ..models import (
    CHILD_SCOPED_CONSENT_TYPES,
    LEGAL_CONSENT_TYPES,
    PARENT_ONLY_CONSENT_TYPES,
    ConsentStatus,
    ConsentType,
    ParentConsent,
    Role,
    User,
)
from ..signals import consent_granted, consent_withdrawn


def current_policy_documents() -> dict:
    return {key: dict(value) for key, value in settings.LEGAL_DOCUMENTS.items()}


def required_version(consent_type: str) -> str:
    """Terms consent follows the terms version; every purpose-based consent is described
    in the privacy policy and therefore follows the privacy policy version."""
    docs = settings.LEGAL_DOCUMENTS
    if consent_type == ConsentType.TERMS:
        return docs["terms"]["version"]
    return docs["privacy_policy"]["version"]


def active_consents(user: User):
    return ParentConsent.objects.filter(parent=user, status=ConsentStatus.GRANTED)


def has_active_consent(user: User, consent_type: str) -> bool:
    return (
        active_consents(user)
        .filter(consent_type=consent_type, policy_version=required_version(consent_type))
        .exists()
    )


@transaction.atomic
def grant_consent(user: User, consent_type: str, policy_version: str, request=None, child=None):
    """Grant a consent for the current policy version.

    Returns (consent, created). Re-granting the same version is idempotent; granting a
    newer version supersedes the older record (append-only history).
    """
    if consent_type not in ConsentType.values:
        raise ValidationError({"consent_type": ["Loại đồng ý không hợp lệ."]})
    if consent_type in PARENT_ONLY_CONSENT_TYPES and user.role != Role.PARENT:
        raise ValidationError({"consent_type": ["Loại đồng ý này chỉ dành cho phụ huynh."]})
    if child is not None:
        if consent_type not in CHILD_SCOPED_CONSENT_TYPES:
            raise ValidationError({"child_id": ["Loại đồng ý này áp dụng cho cả tài khoản."]})
        if child.parent_id != user.pk:
            raise ValidationError({"child_id": ["Không tìm thấy hồ sơ trẻ."]})
    expected = required_version(consent_type)
    if policy_version != expected:
        raise ValidationError(
            {"policy_version": [f"Phiên bản chính sách hiện hành là {expected}."]}
        )

    # Lock the user's row so concurrent grants of the same type serialize.
    User.objects.select_for_update().filter(pk=user.pk).first()
    current = active_consents(user).filter(consent_type=consent_type, child=child).first()
    if current is not None and current.policy_version == policy_version:
        return current, False
    now = timezone.now()
    if current is not None:
        current.status = ConsentStatus.SUPERSEDED
        current.withdrawn_at = now
        current.save(update_fields=["status", "withdrawn_at", "updated_at"])
    try:
        consent = ParentConsent.objects.create(
            parent=user,
            child=child,
            consent_type=consent_type,
            policy_version=policy_version,
            status=ConsentStatus.GRANTED,
            granted_at=now,
            ip_hash=hash_ip(request) if request is not None else "",
        )
    except IntegrityError as exc:  # pragma: no cover - guarded by the row lock above
        raise ConflictError("Đồng ý này đã được ghi nhận.") from exc
    log_action(
        "consent.grant",
        actor=user,
        request=request,
        target=consent,
        child_id=child.pk if child is not None else None,
        metadata={"consent_type": consent_type, "policy_version": policy_version},
    )
    consent_granted.send(sender=ParentConsent, consent=consent, request=request)
    return consent, True


@transaction.atomic
def withdraw_consent(user: User, consent: ParentConsent, request=None) -> ParentConsent:
    if consent.parent_id != user.pk:  # defensive: callers already scope the lookup
        raise ValidationError("Không thể rút đồng ý này.")
    if consent.status != ConsentStatus.GRANTED:
        raise ConflictError("Đồng ý này không còn hiệu lực.")
    if consent.consent_type in LEGAL_CONSENT_TYPES:
        raise ConflictError(
            "Không thể rút đồng ý Điều khoản hoặc Chính sách riêng lẻ. "
            "Nếu không muốn tiếp tục sử dụng, hãy yêu cầu xóa tài khoản."
        )
    consent.status = ConsentStatus.WITHDRAWN
    consent.withdrawn_at = timezone.now()
    consent.save(update_fields=["status", "withdrawn_at", "updated_at"])
    log_action(
        "consent.withdraw",
        actor=user,
        request=request,
        target=consent,
        child_id=consent.child_id,
        metadata={"consent_type": consent.consent_type},
    )
    # Receivers run inside this transaction so consequences (e.g. revoking teacher
    # access) commit atomically with the withdrawal (BR-04).
    consent_withdrawn.send(sender=ParentConsent, consent=consent, request=request)
    return consent


def record_signup_consents(user: User, terms_version: str, privacy_version: str, request):
    grant_consent(user, ConsentType.TERMS, terms_version, request)
    grant_consent(user, ConsentType.PRIVACY_POLICY, privacy_version, request)
