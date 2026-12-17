"""AI recommendations, explanation templates and rule settings (doc 08, tables 27–29)."""

from django.conf import settings
from django.db import models
from django.db.models import F, Q

from ai_engine.rules import REASON_CODES
from apps.core.models import UUIDModel


class Audience(models.TextChoices):
    CHILD = "child", "Bé"
    PARENT = "parent", "Phụ huynh"


class RecType(models.TextChoices):
    LESSON = "lesson", "Bài học"
    GAME = "game", "Trò chơi"
    HOME_ACTIVITY = "home_activity", "Hoạt động tại nhà"
    SKILL_FOCUS = "skill_focus", "Kỹ năng cần chú ý"


class RecStatus(models.TextChoices):
    ACTIVE = "active", "Đang hiệu lực"
    DISMISSED = "dismissed", "Phụ huynh đã ẩn"
    DONE = "done", "Đã làm"
    SUPERSEDED = "superseded", "Đã thay bằng đề xuất mới"
    EXPIRED = "expired", "Hết hạn"


class Sufficiency(models.TextChoices):
    LOW = "low", "Thấp"
    MEDIUM = "medium", "Trung bình"
    HIGH = "high", "Cao"


class ExplanationSource(models.TextChoices):
    TEMPLATE = "template", "Mẫu câu đã duyệt"
    LLM = "llm", "LLM viết lại"
    FALLBACK = "fallback", "Câu dự phòng"


class AIRecommendation(models.Model):
    """One recommendation with the evidence and rule version behind it (FR-AI-08)."""

    id = models.UUIDField(primary_key=True, editable=False)
    child = models.ForeignKey(
        "children.ChildProfile", on_delete=models.CASCADE, related_name="recommendations"
    )
    audience = models.CharField(max_length=10, choices=Audience.choices)
    rec_type = models.CharField(max_length=20, choices=RecType.choices)
    lesson = models.ForeignKey(
        "learning.Lesson", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    game = models.ForeignKey(
        "games.Game", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    home_activity = models.ForeignKey(
        "learning.HomeActivity", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    skill = models.ForeignKey(
        "learning.Skill", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    reason_code = models.CharField(max_length=30)
    explanation = models.TextField()
    explanation_source = models.CharField(max_length=10, choices=ExplanationSource.choices)
    template = models.ForeignKey(
        "AIExplanationTemplate",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="recommendations",
    )
    data_sufficiency = models.CharField(max_length=6, choices=Sufficiency.choices)
    priority_score = models.DecimalField(max_digits=6, decimal_places=4)
    evidence = models.JSONField()
    rules_version = models.CharField(max_length=40)
    status = models.CharField(max_length=12, choices=RecStatus.choices, default=RecStatus.ACTIVE)
    created_at = models.DateTimeField(auto_now_add=True)
    status_changed_at = models.DateTimeField(null=True, blank=True)
    expires_at = models.DateTimeField()

    class Meta:
        db_table = "ai_recommendations"
        ordering = ["-priority_score", "created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(audience__in=Audience.values), name="ai_rec_audience_valid"
            ),
            models.CheckConstraint(
                condition=Q(rec_type__in=RecType.values), name="ai_rec_type_valid"
            ),
            models.CheckConstraint(
                condition=Q(status__in=RecStatus.values), name="ai_rec_status_valid"
            ),
            models.CheckConstraint(
                condition=Q(data_sufficiency__in=Sufficiency.values),
                name="ai_rec_sufficiency_valid",
            ),
            models.CheckConstraint(
                condition=Q(explanation_source__in=ExplanationSource.values),
                name="ai_rec_source_valid",
            ),
            models.CheckConstraint(
                condition=Q(reason_code__in=REASON_CODES), name="ai_rec_reason_valid"
            ),
            # At most one target, and the target matches the type while it exists
            # (targets are SET NULL when content is deleted).
            models.CheckConstraint(
                condition=(
                    Q(lesson__isnull=True, game__isnull=True)
                    | Q(lesson__isnull=True, home_activity__isnull=True)
                    | Q(game__isnull=True, home_activity__isnull=True)
                )
                & (Q(game__isnull=True, home_activity__isnull=True) | ~Q(rec_type=RecType.LESSON))
                & (Q(lesson__isnull=True, home_activity__isnull=True) | ~Q(rec_type=RecType.GAME))
                & (Q(lesson__isnull=True, game__isnull=True) | ~Q(rec_type=RecType.HOME_ACTIVITY)),
                name="ai_rec_one_target_matching_type",
            ),
        ]
        indexes = [
            models.Index(
                F("child"),
                F("audience"),
                F("status"),
                F("created_at").desc(),
                name="ai_rec_child_lookup_ix",
            ),
            models.Index(fields=["status", "expires_at"], name="ai_rec_expiry_ix"),
        ]

    def __str__(self):
        return f"{self.child_id}:{self.audience}:{self.reason_code}"

    @property
    def target(self):
        return self.lesson or self.game or self.home_activity

    @property
    def target_id(self):
        return self.lesson_id or self.game_id or self.home_activity_id


class TemplateStatus(models.TextChoices):
    DRAFT = "draft", "Bản nháp"
    APPROVED = "approved", "Đã duyệt"
    RETIRED = "retired", "Ngừng dùng"


class AIExplanationTemplate(UUIDModel):
    """Explanation sentence with variables; only `approved` ones are used (FR-ADM-06)."""

    reason_code = models.CharField(max_length=30)
    audience = models.CharField(max_length=10, choices=Audience.choices)
    locale = models.CharField(max_length=5, default="vi")
    template_text = models.TextField()
    version = models.PositiveIntegerField()
    status = models.CharField(
        max_length=10, choices=TemplateStatus.choices, default=TemplateStatus.DRAFT
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    approved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "ai_explanation_templates"
        ordering = ["reason_code", "audience", "locale", "-version"]
        constraints = [
            models.UniqueConstraint(
                fields=["reason_code", "audience", "locale", "version"],
                name="ai_template_version_uq",
            ),
            # One template in use per (reason, audience, locale).
            models.UniqueConstraint(
                fields=["reason_code", "audience", "locale"],
                condition=Q(status="approved"),
                name="ai_template_one_approved",
            ),
            models.CheckConstraint(
                condition=Q(status__in=TemplateStatus.values), name="ai_template_status_valid"
            ),
            models.CheckConstraint(
                condition=Q(reason_code__in=REASON_CODES), name="ai_template_reason_valid"
            ),
            models.CheckConstraint(
                condition=Q(audience__in=Audience.values), name="ai_template_audience_valid"
            ),
        ]

    def __str__(self):
        return f"{self.reason_code}/{self.audience}/{self.locale} v{self.version}"


class AIRuleSetting(UUIDModel):
    """Versioned setting value; the active version is used (doc 08, table 29)."""

    key = models.CharField(max_length=40)
    value = models.JSONField()
    version = models.PositiveIntegerField()
    is_active = models.BooleanField(default=True)
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )

    class Meta:
        db_table = "ai_rule_settings"
        ordering = ["key", "-version"]
        constraints = [
            models.UniqueConstraint(fields=["key", "version"], name="ai_setting_version_uq"),
            models.UniqueConstraint(
                fields=["key"], condition=Q(is_active=True), name="ai_setting_one_active"
            ),
        ]

    def __str__(self):
        return f"{self.key} v{self.version}"
