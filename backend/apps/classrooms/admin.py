from django.contrib import admin

from .models import Assignment, Classroom, ClassroomMember, TeacherChildPermission


@admin.register(Classroom)
class ClassroomAdmin(admin.ModelAdmin):
    list_display = ("name", "teacher", "school_year", "status", "created_at")
    list_filter = ("status",)
    search_fields = ("name",)


@admin.register(TeacherChildPermission)
class TeacherChildPermissionAdmin(admin.ModelAdmin):
    """Read-only: only the parent grants or revokes (FR-TEA-05)."""

    list_display = ("teacher", "child", "status", "granted_at", "revoked_at")
    list_filter = ("status",)

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False


@admin.register(ClassroomMember)
class ClassroomMemberAdmin(admin.ModelAdmin):
    list_display = ("classroom", "display_name_in_class", "status", "joined_at")
    list_filter = ("status",)


@admin.register(Assignment)
class AssignmentAdmin(admin.ModelAdmin):
    list_display = ("classroom", "lesson", "game", "available_from", "due_date", "status")
    list_filter = ("status",)
