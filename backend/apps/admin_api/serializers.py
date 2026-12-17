"""Serializers of the Admin API. Configs are validated by the same JSON Schema + semantic
checks as everywhere else (apps.learning.interactions, apps.games.services)."""

from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from apps.accounts.models import User
from apps.emotions.models import Emotion, EmotionActivity
from apps.games.models import Game, GameLevel
from apps.games.services import validate_level_config
from apps.learning.models import (
    CurriculumItem,
    HomeActivity,
    LearningCategory,
    Lesson,
    LessonContent,
    MediaAsset,
    Skill,
)
from apps.learning.services import validate_activity


def _drf(exc: DjangoValidationError):
    detail = exc.message_dict if hasattr(exc, "error_dict") else exc.messages
    return serializers.ValidationError(detail)


class UserAdminSerializer(serializers.ModelSerializer):
    verification_status = serializers.SerializerMethodField()
    teacher = serializers.SerializerMethodField()
    groups = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "full_name",
            "role",
            "is_active",
            "is_email_verified",
            "verification_status",
            "teacher",
            "groups",
            "created_at",
            "last_login",
            "deleted_at",
        ]
        read_only_fields = fields

    def get_verification_status(self, obj) -> str | None:
        profile = getattr(obj, "teacher_profile", None) if obj.role == "teacher" else None
        return profile.verification_status if profile else None

    def get_teacher(self, obj) -> dict | None:
        """School details the support team checks before verifying (S-82)."""
        profile = getattr(obj, "teacher_profile", None) if obj.role == "teacher" else None
        if profile is None:
            return None
        return {"school_name": profile.school_name, "province": profile.province}

    def get_groups(self, obj) -> list[str]:
        return sorted(g.name for g in obj.groups.all()) if obj.role == "admin" else []


class UserLockSerializer(serializers.Serializer):
    is_active = serializers.BooleanField()
    reason = serializers.CharField(max_length=200)


class ChildAccessSerializer(serializers.Serializer):
    reason = serializers.CharField(min_length=10, max_length=300)


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = LearningCategory
        fields = [
            "id",
            "code",
            "name",
            "description",
            "icon_key",
            "color_token",
            "sort_order",
            "is_active",
            "translations",
        ]


class SkillSerializer(serializers.ModelSerializer):
    category = serializers.SlugRelatedField(
        slug_field="code", queryset=LearningCategory.objects.all()
    )
    curriculum_items = serializers.SlugRelatedField(
        slug_field="code", many=True, queryset=CurriculumItem.objects.all(), required=False
    )

    class Meta:
        model = Skill
        fields = [
            "id",
            "category",
            "code",
            "name",
            "description",
            "min_age_months",
            "max_age_months",
            "is_assessable",
            "sort_order",
            "curriculum_items",
            "is_demo",
            "translations",
        ]
        read_only_fields = ["is_demo"]

    def validate(self, attrs):
        lo = attrs.get("min_age_months", getattr(self.instance, "min_age_months", 36))
        hi = attrs.get("max_age_months", getattr(self.instance, "max_age_months", 84))
        if lo > hi:
            raise serializers.ValidationError({"max_age_months": ["Phải ≥ min_age_months."]})
        return attrs


_PUBLISHABLE_READ_ONLY = [
    "status",
    "version",
    "published_at",
    "created_by",
    "reviewed_by",
    "is_demo",
]
_PUBLISHABLE_FIELDS = [
    "id",
    "slug",
    "title",
    "description",
    "instruction_text",
    "skill",
    "min_age_months",
    "max_age_months",
    "translations",
    *_PUBLISHABLE_READ_ONLY,
]


class _AgeRange:
    def validate(self, attrs):
        lo = attrs.get("min_age_months", getattr(self.instance, "min_age_months", 36))
        hi = attrs.get("max_age_months", getattr(self.instance, "max_age_months", 84))
        if lo > hi:
            raise serializers.ValidationError({"max_age_months": ["Phải ≥ min_age_months."]})
        return attrs


class LessonContentSerializer(serializers.ModelSerializer):
    skill = serializers.SlugRelatedField(
        slug_field="code", queryset=Skill.objects.all(), required=False, allow_null=True
    )

    class Meta:
        model = LessonContent
        fields = [
            "id",
            "position",
            "interaction_type",
            "skill",
            "prompt_text",
            "prompt_audio",
            "config",
            "translations",
        ]

    def validate(self, attrs):
        kind = attrs.get("interaction_type", getattr(self.instance, "interaction_type", None))
        config = attrs.get("config", getattr(self.instance, "config", None))
        try:
            validate_activity(kind, config)
        except DjangoValidationError as exc:
            raise _drf(exc) from exc
        return attrs


class LessonSerializer(_AgeRange, serializers.ModelSerializer):
    skill = serializers.SlugRelatedField(slug_field="code", queryset=Skill.objects.all())
    contents = LessonContentSerializer(many=True, read_only=True)

    class Meta:
        model = Lesson
        fields = [
            *_PUBLISHABLE_FIELDS,
            "difficulty",
            "cover_image",
            "instruction_audio",
            "contents",
        ]
        read_only_fields = _PUBLISHABLE_READ_ONLY


class GameLevelSerializer(serializers.ModelSerializer):
    class Meta:
        model = GameLevel
        fields = ["id", "level_number", "difficulty", "items_count", "config"]

    def validate(self, attrs):
        game = self.context["game"]
        config = attrs.get("config", getattr(self.instance, "config", None))
        items_count = attrs.get("items_count", getattr(self.instance, "items_count", 0))
        try:
            validate_level_config(game.game_type, config, items_count)
        except DjangoValidationError as exc:
            raise _drf(exc) from exc
        return attrs


class GameSerializer(_AgeRange, serializers.ModelSerializer):
    skill = serializers.SlugRelatedField(slug_field="code", queryset=Skill.objects.all())
    levels = GameLevelSerializer(many=True, read_only=True)

    class Meta:
        model = Game
        fields = [
            *_PUBLISHABLE_FIELDS,
            "game_type",
            "cover_image",
            "instruction_audio",
            "levels",
        ]
        read_only_fields = _PUBLISHABLE_READ_ONLY

    def validate_game_type(self, value):
        if (
            self.instance is not None
            and self.instance.levels.exists()
            and value != self.instance.game_type
        ):
            raise serializers.ValidationError("Không đổi loại trò chơi khi đã có cấp độ.")
        return value


class HomeActivitySerializer(_AgeRange, serializers.ModelSerializer):
    skill = serializers.SlugRelatedField(slug_field="code", queryset=Skill.objects.all())

    class Meta:
        model = HomeActivity
        fields = [
            "id",
            "skill",
            "title",
            "description",
            "steps",
            "materials",
            "safety_note",
            "duration_minutes",
            "image",
            "min_age_months",
            "max_age_months",
            "translations",
            "status",
            "published_at",
            "created_by",
            "reviewed_by",
            "is_demo",
        ]
        read_only_fields = ["status", "published_at", "created_by", "reviewed_by", "is_demo"]


class EmotionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Emotion
        fields = [
            "id",
            "code",
            "name",
            "description",
            "image",
            "audio",
            "sort_order",
            "translations",
        ]
        # The emotion list follows the curriculum (migration-managed); only texts/media change.
        read_only_fields = ["code"]


class EmotionActivitySerializer(serializers.ModelSerializer):
    emotion = serializers.SlugRelatedField(slug_field="code", queryset=Emotion.objects.all())

    class Meta:
        model = EmotionActivity
        fields = ["lesson", "emotion", "activity_kind", "positive_behavior_tip"]

    def validate(self, attrs):
        data = {}
        if self.instance is not None:
            data = {"lesson": self.instance.lesson, "emotion": self.instance.emotion}
        instance = EmotionActivity(**{**data, **attrs})
        try:
            instance.clean()
        except DjangoValidationError as exc:
            raise _drf(exc) from exc
        return attrs


class MediaSerializer(serializers.ModelSerializer):
    url = serializers.SerializerMethodField()

    class Meta:
        model = MediaAsset
        fields = [
            "id",
            "kind",
            "mime_type",
            "size_bytes",
            "duration_ms",
            "alt_text",
            "license_note",
            "is_demo",
            "url",
            "created_at",
        ]
        read_only_fields = fields

    def get_url(self, obj) -> str:
        from apps.learning.media import media_url

        return media_url(obj)


class MediaUploadSerializer(serializers.Serializer):
    file = serializers.FileField()
    kind = serializers.ChoiceField(choices=["image", "audio"])
    license_note = serializers.CharField(max_length=255)
    alt_text = serializers.CharField(max_length=200, required=False, allow_blank=True)
    duration_ms = serializers.IntegerField(min_value=1, required=False)
