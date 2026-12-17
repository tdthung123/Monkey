from rest_framework.permissions import BasePermission


class _RolePermission(BasePermission):
    role: str = ""
    message = "Chức năng này không dành cho loại tài khoản của bạn."

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.role == self.role)


class IsParent(_RolePermission):
    role = "parent"


class IsTeacher(_RolePermission):
    role = "teacher"


class IsAdmin(_RolePermission):
    role = "admin"


class IsAdminRoleUser(BasePermission):
    """Admin role and staff flag (used for API docs in production)."""

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.role == "admin" and user.is_staff)
