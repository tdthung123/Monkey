"""TOTP two-factor authentication for admin accounts (FR-AUTH-13, RFC 6238).

- Secrets: 160 random bits, encrypted at rest with Fernet (MFA_ENCRYPTION_KEY).
- Codes: 6 digits, 30-second steps, one step of clock drift either way; a step that was
  used once is refused afterwards (replay protection).
- Recovery codes: 10 one-time codes of 10 base32 characters (50 bits), stored as SHA-256.
- Login: after the password is checked, an admin with 2FA gets a signed challenge (valid
  5 minutes) instead of tokens; the session starts only after a valid code.
"""

import base64
import hashlib
import hmac
import secrets
import struct
import time
from dataclasses import dataclass
from urllib.parse import quote, urlencode

import segno
from cryptography.fernet import Fernet, InvalidToken
from django.conf import settings
from django.core import signing
from django.core.cache import cache
from django.db import transaction
from django.utils import timezone

from apps.core.audit import log_action
from apps.core.exceptions import ConflictError, LockedError

from ..models import AdminMFA, MFARecoveryCode, User

STEP_SECONDS = 30
DIGITS = 6
DRIFT_STEPS = 1
RECOVERY_CODES = 10
CHALLENGE_SALT = "aikids.mfa-login"
CHALLENGE_MAX_AGE = 300
_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O, 1/I


class InvalidCode(Exception):
    pass


# ---------------------------------------------------------------------------------------
# Primitives
# ---------------------------------------------------------------------------------------
def _fernet() -> Fernet:
    key = settings.MFA_ENCRYPTION_KEY
    if not key:
        digest = hashlib.sha256(f"mfa:{settings.SECRET_KEY}".encode()).digest()
        key = base64.urlsafe_b64encode(digest).decode()
    return Fernet(key.encode() if isinstance(key, str) else key)


def _encrypt(secret: str) -> str:
    return _fernet().encrypt(secret.encode()).decode()


def _decrypt(token: str) -> str:
    try:
        return _fernet().decrypt(token.encode()).decode()
    except InvalidToken as exc:  # wrong or rotated key: treat as broken setup
        raise ConflictError(
            "Không đọc được khóa xác thực 2 lớp. Liên hệ quản trị cấp cao."
        ) from exc


def new_secret() -> str:
    return base64.b32encode(secrets.token_bytes(20)).decode().rstrip("=")


def totp(secret: str, step: int) -> str:
    padded = secret + "=" * (-len(secret) % 8)
    key = base64.b32decode(padded, casefold=True)
    digest = hmac.new(key, struct.pack(">Q", step), hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    value = struct.unpack(">I", digest[offset : offset + 4])[0] & 0x7FFFFFFF
    return str(value % 10**DIGITS).zfill(DIGITS)


def current_step(now: float | None = None) -> int:
    return int((time.time() if now is None else now) // STEP_SECONDS)


def otpauth_uri(user: User, secret: str) -> str:
    issuer = settings.MFA_ISSUER
    label = quote(f"{issuer}:{user.email}")
    query = urlencode(
        {"secret": secret, "issuer": issuer, "digits": DIGITS, "period": STEP_SECONDS}
    )
    return f"otpauth://totp/{label}?{query}"


def _hash_code(code: str) -> str:
    return hashlib.sha256(_normalise(code).encode()).hexdigest()


def _normalise(code: str) -> str:
    return "".join(ch for ch in code.upper() if ch.isalnum())


def _new_recovery_codes(user: User) -> list[str]:
    MFARecoveryCode.objects.filter(user=user).delete()
    codes = ["".join(secrets.choice(_ALPHABET) for _ in range(10)) for _ in range(RECOVERY_CODES)]
    MFARecoveryCode.objects.bulk_create(
        MFARecoveryCode(user=user, code_hash=_hash_code(c)) for c in codes
    )
    return [f"{c[:5]}-{c[5:]}" for c in codes]


# ---------------------------------------------------------------------------------------
# State
# ---------------------------------------------------------------------------------------
def is_enabled(user: User) -> bool:
    return AdminMFA.objects.filter(user=user, confirmed_at__isnull=False).exists()


def status(user: User) -> dict:
    return {
        "enabled": is_enabled(user),
        "required": settings.ADMIN_MFA_REQUIRED,
        "recovery_codes_left": MFARecoveryCode.objects.filter(
            user=user, used_at__isnull=True
        ).count(),
    }


@dataclass
class Setup:
    secret: str
    otpauth_uri: str
    qr_data_uri: str


def begin_setup(user: User, request=None) -> Setup:
    if is_enabled(user):
        raise ConflictError("Xác thực 2 lớp đã được bật.")
    secret = new_secret()
    AdminMFA.objects.update_or_create(
        user=user,
        defaults={
            "secret_encrypted": _encrypt(secret),
            "confirmed_at": None,
            "last_used_step": None,
        },
    )
    uri = otpauth_uri(user, secret)
    qr = segno.make(uri, error="m").svg_data_uri(scale=5, border=2, dark="#1f2937")
    log_action("mfa.setup_started", actor=user, request=request, target=user)
    return Setup(secret=secret, otpauth_uri=uri, qr_data_uri=qr)


def _check_totp(record: AdminMFA, code: str) -> bool:
    code = _normalise(code)
    if len(code) != DIGITS or not code.isdigit():
        return False
    secret = _decrypt(record.secret_encrypted)
    now = current_step()
    for step in range(now - DRIFT_STEPS, now + DRIFT_STEPS + 1):
        if record.last_used_step is not None and step <= record.last_used_step:
            continue
        if hmac.compare_digest(totp(secret, step), code):
            record.last_used_step = step
            record.save(update_fields=["last_used_step", "updated_at"])
            return True
    return False


@transaction.atomic
def confirm_setup(user: User, code: str, request=None) -> list[str]:
    record = AdminMFA.objects.select_for_update().filter(user=user).first()
    if record is None:
        raise ConflictError("Hãy bắt đầu cài đặt xác thực 2 lớp trước.")
    if record.enabled:
        raise ConflictError("Xác thực 2 lớp đã được bật.")
    if not _check_totp(record, code):
        raise InvalidCode
    record.confirmed_at = timezone.now()
    record.save(update_fields=["confirmed_at", "updated_at"])
    codes = _new_recovery_codes(user)
    log_action("mfa.enabled", actor=user, request=request, target=user)
    from .. import emails

    emails.send_mfa_changed_email(user, enabled=True)
    return codes


@transaction.atomic
def verify(user: User, code: str, request=None) -> bool:
    """A TOTP code, or an unused recovery code (which is then spent)."""
    record = AdminMFA.objects.select_for_update().filter(user=user, confirmed_at__isnull=False)
    record = record.first()
    if record is None:
        return False
    if _check_totp(record, code):
        return True
    if len(_normalise(code)) == 10:
        spare = (
            MFARecoveryCode.objects.select_for_update()
            .filter(user=user, used_at__isnull=True, code_hash=_hash_code(code))
            .first()
        )
        if spare is not None:
            spare.used_at = timezone.now()
            spare.save(update_fields=["used_at"])
            left = MFARecoveryCode.objects.filter(user=user, used_at__isnull=True).count()
            log_action(
                "mfa.recovery_code_used",
                actor=user,
                request=request,
                target=user,
                metadata={"left": left},
            )
            return True
    return False


def regenerate_recovery_codes(user: User, code: str, request=None) -> list[str]:
    if not verify(user, code, request):
        raise InvalidCode
    codes = _new_recovery_codes(user)
    log_action("mfa.recovery_codes_regenerated", actor=user, request=request, target=user)
    return codes


def disable(user: User, code: str, request=None) -> None:
    if settings.ADMIN_MFA_REQUIRED:
        raise ConflictError(
            "Xác thực 2 lớp là bắt buộc với quản trị viên. Mất thiết bị thì dùng mã khôi phục, "
            "hoặc nhờ quản trị cấp cao đặt lại."
        )
    if not verify(user, code, request):
        raise InvalidCode
    reset(user)
    log_action("mfa.disabled", actor=user, request=request, target=user)
    from .. import emails

    emails.send_mfa_changed_email(user, enabled=False)


def reset(user: User) -> None:
    """Remove the second factor (used by `disable` and the reset_admin_mfa command)."""
    AdminMFA.objects.filter(user=user).delete()
    MFARecoveryCode.objects.filter(user=user).delete()


# ---------------------------------------------------------------------------------------
# Login challenge
# ---------------------------------------------------------------------------------------
def make_challenge(user: User) -> str:
    return signing.dumps(
        {"u": str(user.pk), "n": secrets.token_hex(8)}, salt=CHALLENGE_SALT, compress=True
    )


def _fail_key(user: User) -> str:
    return f"mfa-fail:{user.pk}"


def complete_login(challenge: str, code: str, request) -> User:
    """Return the admin once the second factor is valid; raise otherwise."""
    try:
        data = signing.loads(challenge, salt=CHALLENGE_SALT, max_age=CHALLENGE_MAX_AGE)
    except signing.BadSignature as exc:
        raise InvalidChallenge from exc
    user = User.objects.filter(pk=data.get("u"), is_active=True).first()
    if user is None:
        raise InvalidChallenge
    # A challenge signs in once: its nonce is remembered until it would expire anyway.
    # A wrong code does not spend it, so a typo does not mean typing the password again.
    used = f"mfa-challenge:{data.get('n')}"
    if cache.get(used):
        raise InvalidChallenge
    key = _fail_key(user)
    if cache.get(key, 0) >= settings.LOGIN_MAX_FAILURES:
        raise LockedError("Bạn đã nhập sai mã quá nhiều lần. Vui lòng thử lại sau 15 phút.")
    if not verify(user, code, request):
        try:
            failures = cache.incr(key)
        except ValueError:
            cache.set(key, 1, settings.LOGIN_LOCKOUT_SECONDS)
            failures = 1
        log_action(
            "auth.mfa_failed",
            request=request,
            target_type="user",
            target_id=str(user.pk),
            metadata={"failures": failures},
        )
        raise InvalidCode
    cache.delete(key)
    cache.set(used, 1, CHALLENGE_MAX_AGE)
    return user


class InvalidChallenge(Exception):
    pass
