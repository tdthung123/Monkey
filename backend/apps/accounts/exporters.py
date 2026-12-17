"""Account sections of the personal data export."""

from .models import AuthSession, DataRequest, ParentConsent, User


def export_account(user: User) -> dict:
    return {
        "id": str(user.pk),
        "email": user.email,
        "full_name": user.full_name,
        "phone": user.phone,
        "role": user.role,
        "locale": user.locale,
        "is_email_verified": user.is_email_verified,
        "has_parent_pin": user.has_parent_pin,
        "created_at": user.created_at,
        "last_login": user.last_login,
    }


def export_consents(user: User) -> list:
    return list(
        ParentConsent.objects.filter(parent=user)
        .order_by("granted_at")
        .values("consent_type", "policy_version", "status", "granted_at", "withdrawn_at")
    )


def export_sessions(user: User) -> list:
    # Token ids and hashed IPs are security data, not personal content: not exported.
    return list(
        AuthSession.objects.filter(user=user)
        .order_by("created_at")
        .values("user_agent", "created_at", "last_used_at", "expires_at", "revoked_at")
    )


def export_data_requests(user: User) -> list:
    return list(
        DataRequest.objects.filter(requested_by=user)
        .order_by("created_at")
        .values("request_type", "status", "created_at", "due_at", "completed_at")
    )
