from rest_framework.permissions import BasePermission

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
        mine = groups_of(user)
        if SUPER in mine:
            return True
        by_method = getattr(view, "admin_groups_by_method", {})
        allowed = by_method.get(request.method, getattr(view, "admin_groups", ()))
        return bool(mine & set(allowed))
