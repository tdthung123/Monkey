from rest_framework import serializers

from apps.accounts.serializers import _SignupBase

from .models import TeacherProfile


def _clean(value: str) -> str:
    return " ".join(value.split())


class TeacherRegisterSerializer(_SignupBase):
    school_name = serializers.CharField(max_length=150)
    province = serializers.CharField(max_length=60, required=False, allow_blank=True, default="")

    def validate_school_name(self, value):
        value = _clean(value)
        if len(value) < 2:
            raise serializers.ValidationError("Vui lòng nhập tên trường.")
        return value

    def validate_province(self, value):
        return _clean(value)


class TeacherProfileSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source="user.email", read_only=True)
    full_name = serializers.CharField(source="user.full_name", read_only=True)

    class Meta:
        model = TeacherProfile
        fields = [
            "email",
            "full_name",
            "school_name",
            "province",
            "verification_status",
            "verified_at",
            "created_at",
        ]
        read_only_fields = [
            "email",
            "full_name",
            "verification_status",
            "verified_at",
            "created_at",
        ]

    def validate_school_name(self, value):
        value = _clean(value)
        if len(value) < 2:
            raise serializers.ValidationError("Vui lòng nhập tên trường.")
        return value

    def validate_province(self, value):
        return _clean(value)
