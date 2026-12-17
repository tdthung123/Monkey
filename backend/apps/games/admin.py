from django.contrib import admin

from apps.learning.admin import WorkflowAdminMixin

from .models import Game, GameLevel


class GameLevelInline(admin.StackedInline):
    model = GameLevel
    extra = 0


@admin.register(Game)
class GameAdmin(WorkflowAdminMixin, admin.ModelAdmin):
    list_display = ("title", "game_type", "skill", "status", "is_demo", "published_at")
    list_filter = ("status", "game_type", "is_demo")
    search_fields = ("title", "slug")
    prepopulated_fields = {"slug": ("title",)}
    raw_id_fields = ("instruction_audio", "cover_image")
    inlines = [GameLevelInline]
