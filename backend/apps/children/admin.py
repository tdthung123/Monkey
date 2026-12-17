from django.contrib import admin

from .models import ChildProfile


@admin.register(ChildProfile)
class ChildProfileAdmin(admin.ModelAdmin):
    """Minimal view (id, age group, status) – children's data is not browsed in admin."""

    list_display = ("id", "age_group", "status", "is_demo", "created_at")
    list_filter = ("status", "age_group", "is_demo")
    fields = ("id", "age_group", "status", "is_demo", "created_at", "deleted_at")
    readonly_fields = fields

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False
