"""Classroom data in the personal data export: parents get their sharing history,
teachers get their classes (without other families' data)."""

from .models import Classroom, TeacherChildPermission


def export_classrooms(user) -> dict:
    if user.role == "teacher":
        return {
            "classrooms": list(
                Classroom.objects.filter(teacher=user).values(
                    "id", "name", "school_year", "age_group", "status", "created_at"
                )
            )
        }
    return {
        "teacher_permissions": list(
            TeacherChildPermission.objects.filter(child__parent=user)
            .order_by("granted_at")
            .values(
                "child_id",
                "teacher__full_name",
                "can_view_progress",
                "can_view_details",
                "can_assign",
                "status",
                "granted_at",
                "revoked_at",
            )
        )
    }
