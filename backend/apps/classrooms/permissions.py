from rest_framework.permissions import BasePermission


class IsVerifiedTeacher(BasePermission):
    message = "Tài khoản giáo viên cần được xác minh trước khi dùng chức năng lớp học."

    def has_permission(self, request, view):
        user = request.user
        if not (user and user.is_authenticated and user.role == "teacher"):
            return False
        profile = getattr(user, "teacher_profile", None)
        return bool(profile and profile.is_verified)
