from django.contrib import admin
from django.utils import timezone

from apps.core.audit import log_action

from .models import TeacherProfile, VerificationStatus


@admin.register(TeacherProfile)
class TeacherProfileAdmin(admin.ModelAdmin):
    """Interim verification tool until the Admin Dashboard API (Sprint 3)."""

    list_display = ("user", "school_name", "province", "verification_status", "created_at")
    list_filter = ("verification_status",)
    search_fields = ("school_name", "user__email")
    readonly_fields = ("user", "verification_status", "verified_by", "verified_at")
    actions = ["verify", "reject"]

    def has_add_permission(self, request):
        return False

    def _set_status(self, request, queryset, new_status, action):
        for profile in queryset:
            profile.verification_status = new_status
            profile.verified_by = request.user
            profile.verified_at = (
                timezone.now() if new_status == VerificationStatus.VERIFIED else None
            )
            profile.save()
            log_action(action, actor=request.user, request=request, target=profile)

    @admin.action(description="Xác minh giáo viên đã chọn")
    def verify(self, request, queryset):
        self._set_status(request, queryset, VerificationStatus.VERIFIED, "admin.teacher_verify")

    @admin.action(description="Từ chối giáo viên đã chọn")
    def reject(self, request, queryset):
        self._set_status(request, queryset, VerificationStatus.REJECTED, "admin.teacher_reject")
