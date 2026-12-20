"""Login sessions and JWT issuing/rotation.

Each login creates one `auth_sessions` row. The refresh token carries the session id
(`sid`) and its `jti`; only the jti stored on the session is valid, so every rotation
implicitly revokes the previous refresh token. Presenting an older refresh token is
treated as token theft: every session of the user is revoked (FR-AUTH-05).
"""

import logging
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from django.core.cache import cache
from django.db import transaction
from django.utils import timezone
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from apps.core.audit import log_action
from apps.core.utils import hash_ip, user_agent

from ..models import AuthSession, User

logger = logging.getLogger("aikids.auth")

TOKEN_SCOPE_USER = "user"
# A refresh presented with the immediately previous jti within this window is a
# concurrent-request race (e.g. two tabs), not theft.
ROTATION_RACE_GRACE = timedelta(seconds=10)


class RefreshRejected(Exception):
    """The refresh token cannot be used (invalid, expired, revoked or reused)."""


@dataclass
class IssuedTokens:
    session: AuthSession
    access: str
    refresh: str
    refresh_expires_at: datetime


def _build_refresh(user: User, session_id) -> RefreshToken:
    token = RefreshToken.for_user(user)
    token["sid"] = str(session_id)
    token["role"] = user.role
    token["scope"] = TOKEN_SCOPE_USER
    return token


def _exp(token) -> datetime:
    return datetime.fromtimestamp(token["exp"], tz=UTC)


def create_session(user: User, request) -> IssuedTokens:
    session = AuthSession(
        user=user,
        user_agent=user_agent(request),
        ip_hash=hash_ip(request),
        refresh_jti="pending",
        expires_at=timezone.now(),
    )
    refresh = _build_refresh(user, session.id)
    session.refresh_jti = refresh["jti"]
    session.expires_at = _exp(refresh)
    session.save()
    return IssuedTokens(session, str(refresh.access_token), str(refresh), session.expires_at)


def rotate_refresh_token(raw_token: str, request) -> IssuedTokens:
    """Rotate a refresh token. Raises RefreshRejected when it cannot be used.

    Revocations triggered by a rejected token (reuse detection, inactive user) are
    committed before the exception is raised, so they are never rolled back.
    """
    try:
        old = RefreshToken(raw_token)
    except TokenError as exc:
        raise RefreshRejected("invalid") from exc

    outcome, payload = _rotate_locked(old, request)
    if outcome == "ok":
        return payload
    if outcome == "reuse_detected":
        session = payload
        revoked = revoke_all_sessions(session.user, reason="refresh_reuse")
        log_action(
            "auth.refresh_reuse_detected",
            actor=session.user,
            request=request,
            target=session,
            metadata={"revoked_sessions": revoked},
        )
        logger.warning("Refresh token reuse detected; all sessions revoked")
    elif outcome == "user_inactive":
        revoke_session(payload, reason="user_inactive")
    raise RefreshRejected(outcome)


@transaction.atomic
def _rotate_locked(old: RefreshToken, request):
    session = (
        AuthSession.objects.select_for_update()
        .select_related("user")
        .filter(pk=old.get("sid"), user_id=old.get("user_id"))
        .first()
    )
    if session is None or not session.is_active:
        return "session_inactive", None
    user = session.user
    if not user.is_active:
        return "user_inactive", session

    jti = old["jti"]
    if jti != session.refresh_jti:
        in_grace = (
            jti == session.previous_jti
            and session.rotated_at is not None
            and timezone.now() - session.rotated_at <= ROTATION_RACE_GRACE
        )
        if not in_grace:
            return "reuse_detected", session
        # Benign race: two tabs refreshed at once, or the page was reloaded before the
        # browser stored the new cookie (the first answer was dropped). Rejecting here would
        # sign the user out, because the browser never received the newer token. Issue a new
        # pair instead; the token just replaced stays usable for the same short grace window.

    new = _build_refresh(user, session.id)
    session.previous_jti = session.refresh_jti
    session.refresh_jti = new["jti"]
    session.rotated_at = timezone.now()
    session.last_used_at = session.rotated_at
    session.expires_at = _exp(new)
    session.ip_hash = hash_ip(request)
    session.user_agent = user_agent(request) or session.user_agent
    session.save(
        update_fields=[
            "previous_jti",
            "refresh_jti",
            "rotated_at",
            "last_used_at",
            "expires_at",
            "ip_hash",
            "user_agent",
            "updated_at",
        ]
    )
    return "ok", IssuedTokens(session, str(new.access_token), str(new), session.expires_at)


def revoke_session(session: AuthSession, reason: str = "logout") -> None:
    if session.revoked_at is None:
        session.revoked_at = timezone.now()
        session.revoke_reason = reason
        session.save(update_fields=["revoked_at", "revoke_reason", "updated_at"])


def revoke_all_sessions(user: User, reason: str, except_session_id=None) -> int:
    qs = AuthSession.objects.filter(user=user, revoked_at__isnull=True)
    if except_session_id is not None:
        qs = qs.exclude(pk=except_session_id)
    return qs.update(revoked_at=timezone.now(), revoke_reason=reason, updated_at=timezone.now())


def session_from_refresh(raw_token: str) -> AuthSession | None:
    """Best-effort lookup of the session behind a refresh cookie (used by logout)."""
    try:
        token = RefreshToken(raw_token)
    except TokenError:
        return None
    return AuthSession.objects.filter(
        pk=token.get("sid"), user_id=token.get("user_id"), refresh_jti=token["jti"]
    ).first()


# ---------------------------------------------------------------------------------------
# Child mode marker (UC-16 / UC-37)
# ---------------------------------------------------------------------------------------
# While a parent login session has child mode open, the refresh cookie must not hand out
# parent tokens again (a reload in the child's browser would otherwise skip the PIN gate).
# The children app sets the marker when it issues a child token and clears it when the
# PIN gate is passed; it expires with the child token.
def _child_mode_key(session_id) -> str:
    return f"child-mode-open:{session_id}"


def mark_child_mode_open(session_id, ttl_seconds: int) -> None:
    cache.set(_child_mode_key(session_id), 1, ttl_seconds)


def clear_child_mode(session_id) -> None:
    cache.delete(_child_mode_key(session_id))


def child_mode_open(session_id) -> bool:
    return cache.get(_child_mode_key(session_id)) is not None


def cleanup_sessions(retention_days: int) -> int:
    """Delete sessions that expired or were revoked more than `retention_days` ago."""
    cutoff = timezone.now() - timedelta(days=retention_days)
    deleted, _ = AuthSession.objects.filter(expires_at__lt=cutoff).delete()
    deleted_revoked, _ = AuthSession.objects.filter(revoked_at__lt=cutoff).delete()
    return deleted + deleted_revoked
