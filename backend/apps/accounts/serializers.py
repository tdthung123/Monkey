from django.conf import settings
from rest_framework import serializers

from .models import AuthSession, ConsentType, DataRequest, DataRequestType, ParentConsent, User

LOCALE_CHOICES = [code for code, _ in settings.LANGUAGES]


def _strip(value: str) -> str:
    return " ".join(value.split())


class _SignupBase(serializers.Serializer):
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(write_only=True, min_length=8, max_length=128)
    full_name = serializers.CharField(max_length=100)
    locale = serializers.ChoiceField(choices=LOCALE_CHOICES, default="vi")
    accept_terms = serializers.BooleanField()
    accept_privacy_policy = serializers.BooleanField()
    terms_version = serializers.CharField(max_length=20)
    privacy_policy_version = serializers.CharField(max_length=20)

    def validate_full_name(self, value):
        value = _strip(value)
        if len(value) < 2:
            raise serializers.ValidationError("Vui lòng nhập họ tên.")
        return value

    def validate_accept_terms(self, value):
        if value is not True:
            raise serializers.ValidationError("Bạn cần đồng ý Điều khoản sử dụng.")
        return value

    def validate_accept_privacy_policy(self, value):
        if value is not True:
            raise serializers.ValidationError("Bạn cần đồng ý Chính sách quyền riêng tư.")
        return value

    def validate(self, attrs):
        docs = settings.LEGAL_DOCUMENTS
        errors = {}
        if attrs["terms_version"] != docs["terms"]["version"]:
            errors["terms_version"] = ["Điều khoản đã được cập nhật, vui lòng tải lại trang."]
        if attrs["privacy_policy_version"] != docs["privacy_policy"]["version"]:
            errors["privacy_policy_version"] = [
                "Chính sách quyền riêng tư đã được cập nhật, vui lòng tải lại trang."
            ]
        if errors:
            raise serializers.ValidationError(errors)
        return attrs


class ParentRegisterSerializer(_SignupBase):
    phone = serializers.RegexField(
        r"^\+?[0-9 ]{8,20}$", max_length=20, required=False, allow_blank=True
    )


class UserSerializer(serializers.ModelSerializer):
    has_parent_pin = serializers.BooleanField(read_only=True)
    deletion_scheduled_at = serializers.DateTimeField(source="deleted_at", read_only=True)
    admin_groups = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "role",
            "full_name",
            "phone",
            "locale",
            "is_email_verified",
            "has_parent_pin",
            "deletion_scheduled_at",
            "admin_groups",
            "mfa",
            "created_at",
        ]
        read_only_fields = fields

    mfa = serializers.SerializerMethodField()

    def get_mfa(self, obj) -> dict | None:
        """Admins only: whether 2FA is on and whether the site requires it (FR-AUTH-13)."""
        if obj.role != "admin":
            return None
        from django.conf import settings

        from .services.mfa import is_enabled

        return {"enabled": is_enabled(obj), "required": settings.ADMIN_MFA_REQUIRED}

    def get_admin_groups(self, obj) -> list[str]:
        """Internal admin groups, so the admin UI shows only what the account may use."""
        from apps.admin_api.groups import groups_of

        return sorted(groups_of(obj))


class MeUpdateSerializer(serializers.ModelSerializer):
    """Email changes are not self-service in the MVP (they need re-verification)."""

    phone = serializers.RegexField(
        r"^\+?[0-9 ]{8,20}$", max_length=20, required=False, allow_blank=True, allow_null=True
    )
    locale = serializers.ChoiceField(choices=LOCALE_CHOICES, required=False)

    class Meta:
        model = User
        fields = ["full_name", "phone", "locale"]

    def validate_full_name(self, value):
        value = _strip(value)
        if len(value) < 2:
            raise serializers.ValidationError("Vui lòng nhập họ tên.")
        return value

    def validate_phone(self, value):
        return value or None


class TokenResponseSerializer(serializers.Serializer):
    access = serializers.CharField()
    access_expires_in = serializers.IntegerField(help_text="Giây")
    user = UserSerializer()


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(write_only=True, max_length=128)


class MFAChallengeSerializer(serializers.Serializer):
    mfa_required = serializers.BooleanField()
    mfa_token = serializers.CharField()


class LoginMFASerializer(serializers.Serializer):
    mfa_token = serializers.CharField(max_length=1000)
    code = serializers.CharField(max_length=20)


class MFAStatusSerializer(serializers.Serializer):
    enabled = serializers.BooleanField()
    required = serializers.BooleanField()
    recovery_codes_left = serializers.IntegerField()


class MFASetupSerializer(serializers.Serializer):
    secret = serializers.CharField()
    otpauth_uri = serializers.CharField()
    qr_data_uri = serializers.CharField(help_text="data:image/svg+xml URI of the QR code")


class MFACodeSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=20)


class MFAPasswordCodeSerializer(serializers.Serializer):
    password = serializers.CharField(write_only=True, max_length=128)
    code = serializers.CharField(max_length=20)


class PasswordOnlySerializer(serializers.Serializer):
    password = serializers.CharField(write_only=True, max_length=128)


class RecoveryCodesSerializer(serializers.Serializer):
    recovery_codes = serializers.ListField(child=serializers.CharField())


class EmailSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254)


class TokenSerializer(serializers.Serializer):
    token = serializers.CharField(max_length=512)


class PasswordResetSerializer(serializers.Serializer):
    uid = serializers.CharField(max_length=64)
    token = serializers.CharField(max_length=128)
    new_password = serializers.CharField(write_only=True, min_length=8, max_length=128)


class PasswordChangeSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True, max_length=128)
    new_password = serializers.CharField(write_only=True, min_length=8, max_length=128)


class ParentPinSerializer(serializers.Serializer):
    password = serializers.CharField(write_only=True, max_length=128)
    pin = serializers.CharField(write_only=True, max_length=6)


class AuthSessionSerializer(serializers.ModelSerializer):
    is_current = serializers.SerializerMethodField()

    class Meta:
        model = AuthSession
        fields = ["id", "user_agent", "created_at", "last_used_at", "expires_at", "is_current"]

    def get_is_current(self, obj) -> bool:
        return str(obj.pk) == str(self.context.get("current_session_id"))


class ConsentSerializer(serializers.ModelSerializer):
    consent_type_label = serializers.CharField(source="get_consent_type_display", read_only=True)
    can_withdraw = serializers.SerializerMethodField()

    class Meta:
        model = ParentConsent
        fields = [
            "id",
            "consent_type",
            "child_id",
            "consent_type_label",
            "policy_version",
            "status",
            "granted_at",
            "withdrawn_at",
            "can_withdraw",
        ]

    def get_can_withdraw(self, obj) -> bool:
        return obj.status == "granted" and obj.consent_type not in ("terms", "privacy_policy")


class ConsentGrantSerializer(serializers.Serializer):
    consent_type = serializers.ChoiceField(choices=ConsentType.choices)
    policy_version = serializers.CharField(max_length=20)
    child_id = serializers.UUIDField(
        required=False, allow_null=True, help_text="Chỉ cho ai_analysis / teacher_sharing"
    )


class PolicyDocumentSerializer(serializers.Serializer):
    version = serializers.CharField()
    url = serializers.URLField()


class DataControllerSerializer(serializers.Serializer):
    name = serializers.CharField(allow_blank=True)
    address = serializers.CharField(allow_blank=True)
    email = serializers.CharField(allow_blank=True)
    dpo_name = serializers.CharField(allow_blank=True)
    dpo_email = serializers.CharField(allow_blank=True)
    hosting_location = serializers.CharField(allow_blank=True)
    processors = serializers.ListField(child=serializers.CharField())


class PoliciesSerializer(serializers.Serializer):
    terms = PolicyDocumentSerializer()
    privacy_policy = PolicyDocumentSerializer()
    consent_types = serializers.ListField(child=serializers.DictField())
    controller = DataControllerSerializer()


class DataRequestSerializer(serializers.ModelSerializer):
    download_available = serializers.BooleanField(read_only=True)

    class Meta:
        model = DataRequest
        fields = [
            "id",
            "request_type",
            "status",
            "created_at",
            "due_at",
            "completed_at",
            "cancelled_at",
            "result_expires_at",
            "download_available",
        ]
        read_only_fields = fields


class DataRequestCreateSerializer(serializers.Serializer):
    request_type = serializers.ChoiceField(choices=DataRequestType.choices)
    password = serializers.CharField(
        write_only=True, required=False, max_length=128, help_text="Bắt buộc khi xóa dữ liệu"
    )


class AccountDeleteSerializer(serializers.Serializer):
    password = serializers.CharField(write_only=True, max_length=128)


class DetailSerializer(serializers.Serializer):
    detail = serializers.CharField()
