from django.contrib import admin

from .models import GameSession, LearningResult, SkillProgress


@admin.register(LearningResult)
class LearningResultAdmin(admin.ModelAdmin):
    """Read-only: results are insert-only source data (BR-05)."""

    list_display = ("id", "child", "lesson", "game", "status", "correct_items", "total_items")
    list_filter = ("status",)

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(SkillProgress)
class SkillProgressAdmin(admin.ModelAdmin):
    list_display = ("child", "skill", "level", "attempts_count", "items_total", "items_correct")
    list_filter = ("level",)
    readonly_fields = [f.name for f in SkillProgress._meta.fields]


@admin.register(GameSession)
class GameSessionAdmin(admin.ModelAdmin):
    list_display = ("id", "child", "game", "level", "status", "started_at")
    list_filter = ("status",)
