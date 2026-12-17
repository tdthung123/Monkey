from django.contrib import admin

from .models import Emotion, EmotionActivity


@admin.register(Emotion)
class EmotionAdmin(admin.ModelAdmin):
    list_display = ("code", "name", "sort_order")
    raw_id_fields = ("image", "audio")

    def has_add_permission(self, request):
        return False  # the 6 emotions are fixed (FR-EMO-01)

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(EmotionActivity)
class EmotionActivityAdmin(admin.ModelAdmin):
    list_display = ("lesson", "emotion", "activity_kind")
    list_filter = ("emotion", "activity_kind")
    raw_id_fields = ("lesson",)
