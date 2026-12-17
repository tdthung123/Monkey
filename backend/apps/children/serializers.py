from rest_framework import serializers

from .models import AVATARS, AgeGroup, ChildProfile, ChildStatus


def _clean_name(value: str) -> str:
    value = " ".join(value.split())
    if not value:
        raise serializers.ValidationError("Vui lòng nhập tên gọi của bé.")
    return value


class ChildProfileSerializer(serializers.ModelSerializer):
    effective_age_group = serializers.CharField(read_only=True)
    goals = serializers.SerializerMethodField()

    class Meta:
        model = ChildProfile
        fields = [
            "id",
            "display_name",
            "birth_month",
            "age_group",
            "age_group_overridden",
            "effective_age_group",
            "avatar_key",
            "daily_minutes_limit",
            "allow_adjacent_age",
            "status",
            "goals",
            "created_at",
            "updated_at",
            "deleted_at",
        ]
        read_only_fields = fields

    def get_goals(self, obj) -> list[str]:
        return [goal.category.code for goal in obj.goals.all()]


class ChildCreateSerializer(serializers.Serializer):
    display_name = serializers.CharField(max_length=30)
    birth_month = serializers.DateField(
        required=False, allow_null=True, help_text="Chỉ dùng tháng và năm (ngày sẽ là 01)"
    )
    age_group = serializers.ChoiceField(choices=AgeGroup.choices, required=False, allow_null=True)
    avatar_key = serializers.CharField(max_length=40)
    daily_minutes_limit = serializers.IntegerField(
        min_value=5, max_value=120, required=False, allow_null=True
    )
    allow_adjacent_age = serializers.BooleanField(required=False, default=False)
    goal_category_codes = serializers.ListField(
        child=serializers.CharField(max_length=30), required=False, max_length=6
    )

    def validate_display_name(self, value):
        return _clean_name(value)


class ChildUpdateSerializer(serializers.Serializer):
    display_name = serializers.CharField(max_length=30, required=False)
    birth_month = serializers.DateField(required=False, allow_null=True)
    age_group = serializers.ChoiceField(choices=AgeGroup.choices, required=False, allow_null=True)
    avatar_key = serializers.CharField(max_length=40, required=False)
    daily_minutes_limit = serializers.IntegerField(
        min_value=5, max_value=120, required=False, allow_null=True
    )
    allow_adjacent_age = serializers.BooleanField(required=False)
    status = serializers.ChoiceField(
        choices=[ChildStatus.ACTIVE, ChildStatus.PAUSED], required=False
    )

    def validate_display_name(self, value):
        return _clean_name(value)


class GoalsSerializer(serializers.Serializer):
    category_codes = serializers.ListField(
        child=serializers.CharField(max_length=30), max_length=6, allow_empty=True
    )


class AvatarSerializer(serializers.Serializer):
    key = serializers.CharField()
    label = serializers.CharField()


AVATAR_LIST = [{"key": key, "label": label} for key, label in AVATARS]


class ChildSessionCreateSerializer(serializers.Serializer):
    child_id = serializers.UUIDField()


class ChildSessionSerializer(serializers.Serializer):
    child_token = serializers.CharField()
    expires_in = serializers.IntegerField(help_text="Giây")
    child = ChildProfileSerializer()


class ParentGateSerializer(serializers.Serializer):
    pin = serializers.RegexField(r"^\d{4,6}$", max_length=6)


class ChildMeSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    display_name = serializers.CharField()
    avatar_key = serializers.CharField()
    age_group = serializers.CharField()
    daily_minutes_limit = serializers.IntegerField(allow_null=True)
    minutes_today = serializers.IntegerField(help_text="Số phút đã học hôm nay (giờ địa phương)")
