from django.conf import settings
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import BasePermission

from apps.accounts.services.mfa import is_enabled as mfa_enabled

from .groups import SUPER, groups_of


class InAdminGroups(BasePermission):
    """Admin role + one of the view's groups. Super Admin passes everywhere.

    Views set `admin_groups` (all methods) or `admin_groups_by_method`.
    """

    message = "Tài khoản quản trị của bạn không có quyền này."

    def has_permission(self, request, view):
        user = request.user
        if not (user and user.is_authenticated and user.role == "admin" and user.is_active):
            return False
        if settings.ADMIN_MFA_REQUIRED and not mfa_enabled(user):
            # FR-AUTH-13: an admin without 2FA may only reach the 2FA setup (/me/mfa/*).
            raise PermissionDenied(
                "Hãy bật xác thực 2 lớp trước khi dùng trang quản trị.", code="mfa_setup_required"
            )
        mine = groups_of(user)
        if SUPER in mine:
            return True
        by_method = getattr(view, "admin_groups_by_method", {})
        allowed = by_method.get(request.method, getattr(view, "admin_groups", ()))
        return bool(mine & set(allowed))
