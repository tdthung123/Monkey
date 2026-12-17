"""Interim editorial tools in Django admin until the Admin Dashboard API (Sprint 3).
Status changes go through the workflow services (validation, four-eyes rule, audit)."""

from django.contrib import admin, messages
from django.core.exceptions import ValidationError

from . import services
from .models import (
    CurriculumItem,
    CurriculumSource,
    HomeActivity,
    LearningCategory,
    Lesson,
    LessonContent,
    MediaAsset,
    Skill,
)


class WorkflowAdminMixin:
    actions = ["submit_for_review", "publish", "reject", "archive"]
    readonly_fields = ("status", "published_at", "reviewed_by", "created_by")

    def save_model(self, request, obj, form, change):
        if not change and obj.created_by_id is None:
            obj.created_by = request.user
        super().save_model(request, obj, form, change)

    def _run(self, request, queryset, func, label):
        done = 0
        for obj in queryset:
            try:
                func(obj, request.user, request)
                done += 1
            except ValidationError as exc:
                self.message_user(request, f"{obj}: {'; '.join(exc.messages)}", messages.ERROR)
        if done:
            self.message_user(request, f"{label}: {done} mục.", messages.SUCCESS)

    @admin.action(description="Gửi duyệt")
    def submit_for_review(self, request, queryset):
        self._run(request, queryset, services.submit_for_review, "Đã gửi duyệt")

    @admin.action(description="Duyệt và xuất bản")
    def publish(self, request, queryset):
        self._run(request, queryset, services.publish, "Đã xuất bản")

    @admin.action(description="Trả lại bản nháp")
    def reject(self, request, queryset):
        self._run(request, queryset, services.reject, "Đã trả lại")

    @admin.action(description="Lưu trữ")
    def archive(self, request, queryset):
        self._run(request, queryset, services.archive, "Đã lưu trữ")


@admin.register(LearningCategory)
class LearningCategoryAdmin(admin.ModelAdmin):
    list_display = ("code", "name", "sort_order", "is_active")
    list_editable = ("sort_order", "is_active")


@admin.register(Skill)
class SkillAdmin(admin.ModelAdmin):
    list_display = (
        "code",
        "name",
        "category",
        "min_age_months",
        "max_age_months",
        "is_assessable",
        "is_demo",
    )
    list_filter = ("category", "is_assessable", "is_demo")
    search_fields = ("code", "name")
    filter_horizontal = ("curriculum_items",)


@admin.register(CurriculumSource)
class CurriculumSourceAdmin(admin.ModelAdmin):
    list_display = ("document_number", "title", "issued_on", "status", "accessed_on")
    list_filter = ("status",)


@admin.register(CurriculumItem)
class CurriculumItemAdmin(admin.ModelAdmin):
    list_display = ("code", "title", "domain", "source", "min_age_months", "max_age_months")
    list_filter = ("source", "domain")
    search_fields = ("code", "title", "section_ref")


@admin.register(MediaAsset)
class MediaAssetAdmin(admin.ModelAdmin):
    """Files are added with `manage.py import_media` (type/size/SVG checks)."""

    list_display = ("id", "kind", "mime_type", "size_bytes", "alt_text", "is_demo", "created_at")
    list_filter = ("kind", "mime_type", "is_demo")
    search_fields = ("alt_text", "license_note")
    readonly_fields = (
        "kind",
        "storage_key",
        "mime_type",
        "size_bytes",
        "checksum_sha256",
        "uploaded_by",
    )

    def has_add_permission(self, request):
        return False


class LessonContentInline(admin.StackedInline):
    model = LessonContent
    extra = 0
    raw_id_fields = ("skill", "prompt_audio")


@admin.register(Lesson)
class LessonAdmin(WorkflowAdminMixin, admin.ModelAdmin):
    list_display = ("title", "skill", "difficulty", "status", "is_demo", "published_at")
    list_filter = ("status", "skill__category", "difficulty", "is_demo")
    search_fields = ("title", "slug")
    prepopulated_fields = {"slug": ("title",)}
    raw_id_fields = ("instruction_audio", "cover_image")
    inlines = [LessonContentInline]


@admin.register(HomeActivity)
class HomeActivityAdmin(WorkflowAdminMixin, admin.ModelAdmin):
    list_display = ("title", "skill", "duration_minutes", "status", "is_demo")
    list_filter = ("status", "skill__category", "is_demo")
    search_fields = ("title",)
    raw_id_fields = ("image",)
