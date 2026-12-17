"""Refresh-token cookie helpers and CSRF guard for cookie-authenticated endpoints."""

from urllib.parse import urlsplit

from django.conf import settings
from rest_framework.permissions import BasePermission


def set_refresh_cookie(response, token: str, expires_at) -> None:
    response.set_cookie(
        settings.REFRESH_COOKIE_NAME,
        token,
        expires=expires_at,
        path=settings.REFRESH_COOKIE_PATH,
        domain=settings.REFRESH_COOKIE_DOMAIN,
        secure=settings.REFRESH_COOKIE_SECURE,
        httponly=True,
        samesite=settings.REFRESH_COOKIE_SAMESITE,
    )


def clear_refresh_cookie(response) -> None:
    response.delete_cookie(
        settings.REFRESH_COOKIE_NAME,
        path=settings.REFRESH_COOKIE_PATH,
        domain=settings.REFRESH_COOKIE_DOMAIN,
        samesite=settings.REFRESH_COOKIE_SAMESITE,
    )


def read_refresh_cookie(request) -> str | None:
    return request.COOKIES.get(settings.REFRESH_COOKIE_NAME)


def _origin_allowed(request) -> bool:
    origin = request.META.get("HTTP_ORIGIN")
    if not origin:
        return True  # same-origin requests from some browsers omit Origin
    if origin in settings.CORS_ALLOWED_ORIGINS:
        return True
    return urlsplit(origin).netloc == request.get_host()


class CookieRequestGuard(BasePermission):
    """CSRF defence for endpoints authenticated by the refresh cookie.

    Besides SameSite=Strict, require a custom header (forces a CORS preflight, which
    only allowed origins pass) and reject requests from unknown origins.
    """

    message = "Yêu cầu không hợp lệ."

    def has_permission(self, request, view):
        return request.META.get("HTTP_X_REQUESTED_WITH") == "XMLHttpRequest" and _origin_allowed(
            request
        )
