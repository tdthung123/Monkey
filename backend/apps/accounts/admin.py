from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import AuthSession, DataRequest, ParentConsent, User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    ordering = ("-created_at",)
    list_display = ("email", "role", "full_name", "is_active", "is_email_verified", "created_at")
    list_filter = ("role", "is_active", "is_email_verified", "is_staff")
    search_fields = ("email", "full_name")
    readonly_fields = (
        "id",
        "created_at",
        "updated_at",
        "last_login",
        "deleted_at",
        "parent_pin_hash",
    )
    fieldsets = (
        (None, {"fields": ("id", "email", "password")}),
        ("Thông tin", {"fields": ("full_name", "phone", "locale", "role")}),
        (
            "Trạng thái",
            {
                "fields": (
                    "is_active",
                    "is_email_verified",
                    "is_staff",
                    "is_superuser",
                    "deleted_at",
                )
            },
        ),
        ("Quyền", {"fields": ("groups", "user_permissions")}),
        ("Thời gian", {"fields": ("last_login", "created_at", "updated_at")}),
    )
    add_fieldsets = (
        (
            None,
            {
                "classes": ("wide",),
                "fields": ("email", "full_name", "role", "password1", "password2"),
            },
        ),
    )


@admin.register(AuthSession)
class AuthSessionAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "created_at", "last_used_at", "expires_at", "revoked_at")
    list_filter = ("revoke_reason",)
    raw_id_fields = ("user",)
    exclude = ("refresh_jti", "previous_jti")
    readonly_fields = ("user", "user_agent", "ip_hash", "created_at", "last_used_at", "expires_at")


@admin.register(ParentConsent)
class ParentConsentAdmin(admin.ModelAdmin):
    list_display = ("parent", "consent_type", "policy_version", "status", "granted_at")
    list_filter = ("consent_type", "status")

    def has_change_permission(self, request, obj=None):
        return False

    def has_add_permission(self, request):
        return False


@admin.register(DataRequest)
class DataRequestAdmin(admin.ModelAdmin):
    list_display = ("id", "request_type", "status", "due_at", "completed_at")
    list_filter = ("request_type", "status")
    raw_id_fields = ("requested_by",)
