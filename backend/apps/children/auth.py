"""Child mode (UC-16 / UC-37).

A parent opens child mode for one profile and receives a *child token*: a JWT with
token_type=child, scope=child, the child id and the parent's login session id, valid 4h.
It is accepted only by the `/child/*` API. While it is open, `/auth/refresh` refuses that
login session (409 child_mode_active): only the PIN gate brings parent tokens back.
It stops working when:
- the parent's login session is revoked (logout, password change...);
- the child profile is paused/deleted or the data-processing consent is withdrawn;
- the parent passes the PIN gate (every child token of that session issued before the
  gate is rejected).
"""

from datetime import timedelta

from django.conf import settings
from django.core.cache import cache
from django.utils import timezone
from rest_framework.permissions import BasePermission
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import AuthenticationFailed, InvalidToken, TokenError
from rest_framework_simplejwt.tokens import Token

from apps.accounts.models import AuthSession
from apps.accounts.services import sessions as session_service

from .models import ChildProfile, ChildStatus

CHILD_SCOPE = "child"


class ChildToken(Token):
    token_type = "child"
    lifetime = timedelta(hours=settings.CHILD_TOKEN_HOURS)


def issue_child_token(child: ChildProfile, parent_session_id) -> ChildToken:
    token = ChildToken()
    token["user_id"] = str(child.parent_id)
    token["child_id"] = str(child.pk)
    token["sid"] = str(parent_session_id)
    token["scope"] = CHILD_SCOPE
    session_service.mark_child_mode_open(parent_session_id, settings.CHILD_TOKEN_HOURS * 3600)
    return token


def _gate_key(session_id) -> str:
    return f"child-gate:{session_id}"


def close_child_mode(session_id) -> None:
    """Invalidate every child token issued so far for this parent login session."""
    cache.set(
        _gate_key(session_id), int(timezone.now().timestamp()), settings.CHILD_TOKEN_HOURS * 3600
    )
    session_service.clear_child_mode(session_id)


class ChildPrincipal:
    """request.user inside the child area: the child, never the parent account."""

    is_authenticated = True
    is_anonymous = False
    role = "child"

    def __init__(self, child: ChildProfile):
        self.child = child
        self.pk = child.pk
        self.id = child.pk

    def __str__(self):
        return f"child-session:{self.pk}"


class ChildJWTAuthentication(JWTAuthentication):
    def get_validated_token(self, raw_token):
        try:
            return ChildToken(raw_token)
        except TokenError as exc:
            raise InvalidToken(
                {"detail": "Phiên của bé đã hết hạn.", "code": "token_not_valid"}
            ) from exc

    def get_user(self, validated_token):
        if validated_token.get("scope") != CHILD_SCOPE:
            raise AuthenticationFailed("Token không hợp lệ.", code="token_not_valid")
        sid = validated_token.get("sid")
        gate_ts = cache.get(_gate_key(sid))
        if gate_ts is not None and validated_token["iat"] <= gate_ts:
            raise AuthenticationFailed("Chế độ trẻ đã được đóng.", code="child_mode_closed")
        session_alive = AuthSession.objects.filter(
            pk=sid,
            user_id=validated_token.get("user_id"),
            revoked_at__isnull=True,
            expires_at__gt=timezone.now(),
            user__is_active=True,
        ).exists()
        child = (
            ChildProfile.objects.select_related("parent")
            .filter(
                pk=validated_token.get("child_id"),
                parent_id=validated_token.get("user_id"),
                status=ChildStatus.ACTIVE,
                deleted_at__isnull=True,
            )
            .first()
        )
        if not session_alive or child is None:
            raise AuthenticationFailed("Phiên của bé đã kết thúc.", code="child_session_ended")
        return ChildPrincipal(child)


class IsChildSession(BasePermission):
    message = "Chỉ dùng trong chế độ trẻ."

    def has_permission(self, request, view):
        return isinstance(request.user, ChildPrincipal)


def is_child_token(raw_token: bytes | str) -> bool:
    try:
        ChildToken(raw_token)
    except TokenError:
        return False
    return True
