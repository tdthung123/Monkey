"""Stateless one-time tokens for email verification and password reset."""

from django.conf import settings
from django.contrib.auth.tokens import PasswordResetTokenGenerator
from django.core import signing
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode

_VERIFY_SALT = "aikids.accounts.verify-email"


def make_email_verification_token(user) -> str:
    return signing.dumps({"u": str(user.pk), "e": user.email}, salt=_VERIFY_SALT, compress=True)


def read_email_verification_token(token: str) -> dict | None:
    try:
        return signing.loads(token, salt=_VERIFY_SALT, max_age=settings.EMAIL_VERIFICATION_MAX_AGE)
    except signing.BadSignature:
        return None


class _PasswordResetTokenGenerator(PasswordResetTokenGenerator):
    """Django's generator: single use (bound to password hash + last_login), 1h expiry."""

    key_salt = "aikids.accounts.password-reset"


password_reset_token_generator = _PasswordResetTokenGenerator()


def encode_uid(user) -> str:
    return urlsafe_base64_encode(force_bytes(str(user.pk)))


def decode_uid(uidb64: str) -> str | None:
    try:
        return force_str(urlsafe_base64_decode(uidb64))
    except (TypeError, ValueError, OverflowError):
        return None
