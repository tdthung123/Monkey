"""Registration, login, email verification and password flows (UC-01..UC-08)."""

import logging
import re
from dataclasses import dataclass

from django.conf import settings
from django.contrib.auth import authenticate, password_validation
from django.contrib.auth.hashers import check_password, make_password
from django.core.cache import cache
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import AuthenticationFailed, ValidationError

from apps.core.audit import log_action
from apps.core.exceptions import ConflictError, LockedError
from apps.core.utils import hash_ip, hash_value

from .. import emails
from ..models import Role, User
from ..tokens import decode_uid, password_reset_token_generator, read_email_verification_token
from . import consents as consent_service
from . import mfa as mfa_service
from . import sessions as session_service

logger = logging.getLogger("aikids.auth")

INVALID_CREDENTIALS = "Email hoặc mật khẩu không đúng."


# ---------------------------------------------------------------------------------------
# Registration
# ---------------------------------------------------------------------------------------
def _validate_password(password: str, user: User | None = None) -> None:
    try:
        password_validation.validate_password(password, user=user)
    except DjangoValidationError as exc:
        raise ValidationError({"password": list(exc.messages)}) from exc


def _ensure_email_free(email: str) -> None:
    if User.objects.filter(email__iexact=email.strip()).exists():
        raise ValidationError({"email": ["Email này đã được đăng ký."]})


@transaction.atomic
def register_user(
    *,
    role: str,
    email: str,
    password: str,
    full_name: str,
    terms_version: str,
    privacy_version: str,
    request=None,
    phone: str | None = None,
    locale: str = "vi",
) -> User:
    if role not in (Role.PARENT, Role.TEACHER):
        raise ValidationError({"role": ["Vai trò không hợp lệ."]})
    _ensure_email_free(email)
    candidate = User(email=email, full_name=full_name, role=role)
    _validate_password(password, candidate)
    user = User.objects.create_user(
        email=email,
        password=password,
        full_name=full_name,
        role=role,
        phone=phone or None,
        locale=locale,
    )
    consent_service.record_signup_consents(user, terms_version, privacy_version, request)
    log_action("auth.register", actor=user, request=request, target=user, metadata={"role": role})
    emails.send_verification_email(user)
    return user


# ---------------------------------------------------------------------------------------
# Email verification
# ---------------------------------------------------------------------------------------
def verify_email(token: str, request=None) -> User:
    data = read_email_verification_token(token)
    user = None
    if data:
        user = User.objects.filter(pk=data.get("u"), email=data.get("e")).first()
    if user is None:
        raise ValidationError({"token": ["Liên kết xác minh không hợp lệ hoặc đã hết hạn."]})
    if not user.is_email_verified:
        user.is_email_verified = True
        user.save(update_fields=["is_email_verified", "updated_at"])
        log_action("auth.email_verified", actor=user, request=request, target=user)
    return user


def resend_verification(email: str) -> None:
    """Always succeeds from the caller's view (no account enumeration)."""
    user = User.objects.filter(email__iexact=email.strip(), is_active=True).first()
    if user is not None and not user.is_email_verified:
        emails.send_verification_email(user)


# ---------------------------------------------------------------------------------------
# Login with lockout (FR-AUTH-11)
# ---------------------------------------------------------------------------------------
def _lockout_key(email: str, request) -> str:
    return f"login-fail:{hash_value(email)}:{hash_ip(request)}"


def login(email: str, password: str, request) -> "session_service.IssuedTokens | MFAChallenge":
    key = _lockout_key(email, request)
    failures = cache.get(key, 0)
    if failures >= settings.LOGIN_MAX_FAILURES:
        raise LockedError("Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau 15 phút.")

    user = authenticate(request, email=email, password=password)
    if user is None:
        try:
            failures = cache.incr(key)
        except ValueError:
            cache.set(key, 1, settings.LOGIN_LOCKOUT_SECONDS)
            failures = 1
        known = User.objects.filter(email__iexact=email.strip()).only("id", "role").first()
        log_action(
            "auth.login_failed",
            request=request,
            target_type="user" if known else "",
            target_id=str(known.pk) if known else "",
            metadata={"failures": failures},
        )
        raise AuthenticationFailed(INVALID_CREDENTIALS)

    cache.delete(key)
    if user.role == "admin" and mfa_service.is_enabled(user):
        # Password is right; the session starts only after the second factor (FR-AUTH-13).
        return MFAChallenge(mfa_service.make_challenge(user))
    return start_session(user, request)


@dataclass
class MFAChallenge:
    token: str


def start_session(user: User, request, *, mfa: bool = False) -> session_service.IssuedTokens:
    tokens = session_service.create_session(user, request)
    user.last_login = timezone.now()
    user.save(update_fields=["last_login"])
    log_action(
        "auth.login", actor=user, request=request, target=tokens.session, metadata={"mfa": mfa}
    )
    return tokens


# ---------------------------------------------------------------------------------------
# Password flows
# ---------------------------------------------------------------------------------------
def request_password_reset(email: str, request=None) -> None:
    """Same response whether or not the account exists (FR-AUTH-07)."""
    user = User.objects.filter(email__iexact=email.strip(), is_active=True).first()
    if user is None or not user.has_usable_password():
        return
    emails.send_password_reset_email(user)
    log_action("auth.password_reset_requested", actor=user, request=request, target=user)


@transaction.atomic
def reset_password(uidb64: str, token: str, new_password: str, request=None) -> User:
    invalid = ValidationError(
        {"token": ["Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn."]}
    )
    uid = decode_uid(uidb64)
    if not uid:
        raise invalid
    try:
        user = User.objects.select_for_update().get(pk=uid, is_active=True)
    except (User.DoesNotExist, DjangoValidationError, ValueError) as exc:
        raise invalid from exc
    if not password_reset_token_generator.check_token(user, token):
        raise invalid
    _validate_password(new_password, user)
    user.set_password(new_password)
    # The reset link proves control of the mailbox, so the email is verified.
    user.is_email_verified = True
    user.save(update_fields=["password", "is_email_verified", "updated_at"])
    revoked = session_service.revoke_all_sessions(user, reason="password_reset")
    log_action(
        "auth.password_reset",
        actor=user,
        request=request,
        target=user,
        metadata={"revoked_sessions": revoked},
    )
    emails.send_password_changed_email(user)
    return user


@transaction.atomic
def change_password(user: User, old_password: str, new_password: str, current_session_id, request):
    if not user.check_password(old_password):
        raise ValidationError({"old_password": ["Mật khẩu hiện tại không đúng."]})
    if old_password == new_password:
        raise ValidationError({"new_password": ["Mật khẩu mới phải khác mật khẩu hiện tại."]})
    _validate_password(new_password, user)
    user.set_password(new_password)
    user.save(update_fields=["password", "updated_at"])
    revoked = session_service.revoke_all_sessions(
        user, reason="password_change", except_session_id=current_session_id
    )
    log_action(
        "auth.password_change",
        actor=user,
        request=request,
        target=user,
        metadata={"revoked_sessions": revoked},
    )
    emails.send_password_changed_email(user)


# ---------------------------------------------------------------------------------------
# Parent gate PIN (FR-AUTH-12)
# ---------------------------------------------------------------------------------------
_PIN_RE = re.compile(r"^\d{4,6}$")


def _is_trivial_pin(pin: str) -> bool:
    if len(set(pin)) == 1:
        return True
    digits = [int(c) for c in pin]
    steps = {b - a for a, b in zip(digits, digits[1:], strict=False)}
    return steps in ({1}, {-1})


def set_parent_pin(user: User, password: str, pin: str, request=None) -> None:
    if user.role != Role.PARENT:
        raise ConflictError("Chỉ tài khoản phụ huynh có mã PIN.")
    if not user.check_password(password):
        raise ValidationError({"password": ["Mật khẩu không đúng."]})
    if not _PIN_RE.match(pin or ""):
        raise ValidationError({"pin": ["Mã PIN gồm 4 đến 6 chữ số."]})
    if _is_trivial_pin(pin):
        raise ValidationError({"pin": ["Mã PIN quá dễ đoán (ví dụ 1111, 1234). Hãy chọn mã khác."]})
    user.parent_pin_hash = make_password(pin)
    user.pin_failed_count = 0
    user.pin_locked_until = None
    user.save(
        update_fields=["parent_pin_hash", "pin_failed_count", "pin_locked_until", "updated_at"]
    )
    log_action("auth.parent_pin_set", actor=user, request=request, target=user)


def check_parent_pin(user: User, pin: str) -> bool:
    return bool(user.parent_pin_hash) and check_password(pin, user.parent_pin_hash)
