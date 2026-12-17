from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from rest_framework.exceptions import PermissionDenied
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import AuthenticationFailed, InvalidToken

from .models import AuthSession
from .services.sessions import TOKEN_SCOPE_USER


class SessionJWTAuthentication(JWTAuthentication):
    def get_validated_token(self, raw_token):
        try:
            return super().get_validated_token(raw_token)
        except InvalidToken:
            from apps.children.auth import is_child_token

            if is_child_token(raw_token):
                raise PermissionDenied("Chế độ trẻ không truy cập được khu vực này.") from None
            raise

    """Bearer access token bound to a live `auth_sessions` row.

    Revoking a session (logout, logout-all, password change/reset, reuse detection)
    invalidates its access tokens immediately instead of after their 15 min lifetime.
    Child-mode tokens (scope=child, Sprint 2) are rejected here.
    """

    def get_user(self, validated_token):
        if validated_token.get("scope") != TOKEN_SCOPE_USER or not validated_token.get("sid"):
            raise AuthenticationFailed(_("Token không hợp lệ."), code="token_not_valid")
        session = (
            AuthSession.objects.select_related("user")
            .filter(
                pk=validated_token["sid"],
                user_id=validated_token.get("user_id"),
                revoked_at__isnull=True,
                expires_at__gt=timezone.now(),
            )
            .first()
        )
        if session is None or not session.user.is_active:
            raise AuthenticationFailed(_("Phiên đăng nhập đã kết thúc."), code="session_revoked")
        return session.user
