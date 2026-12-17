from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Q

from apps.core.models import UUIDModel
from apps.learning.models import Lesson, MediaAsset


class EmotionCode(models.TextChoices):
    HAPPY = "happy", "Vui vẻ"
    SAD = "sad", "Buồn"
    ANGRY = "angry", "Tức giận"
    SCARED = "scared", "Sợ hãi"
    SURPRISED = "surprised", "Ngạc nhiên"
    WORRIED = "worried", "Lo lắng"


EMOTIONS_CATEGORY_CODE = "emotions"


class Emotion(UUIDModel):
    code = models.CharField(max_length=12, unique=True, choices=EmotionCode.choices)
    name = models.CharField(max_length=40)
    description = models.TextField(blank=True)
    image = models.ForeignKey(
        MediaAsset, null=True, blank=True, on_delete=models.RESTRICT, related_name="+"
    )
    audio = models.ForeignKey(
        MediaAsset, null=True, blank=True, on_delete=models.RESTRICT, related_name="+"
    )
    sort_order = models.PositiveSmallIntegerField(default=0)
    translations = models.JSONField(default=dict, blank=True)

    class Meta:
        db_table = "emotions"
        ordering = ["sort_order"]
        constraints = [
            models.CheckConstraint(
                condition=Q(code__in=EmotionCode.values), name="emotion_code_valid"
            )
        ]

    def __str__(self):
        return self.name


class ActivityKind(models.TextChoices):
    STORY = "story", "Truyện ngắn"
    SITUATION = "situation", "Tình huống"
    RECOGNITION = "recognition", "Nhận diện"
    BEHAVIOR_TIP = "behavior_tip", "Gợi ý ứng xử"


class EmotionActivity(models.Model):
    """1-1 extension of a lesson in the `emotions` category (doc 07, 7.2)."""

    lesson = models.OneToOneField(
        Lesson, primary_key=True, on_delete=models.CASCADE, related_name="emotion_activity"
    )
    emotion = models.ForeignKey(Emotion, on_delete=models.RESTRICT, related_name="activities")
    activity_kind = models.CharField(max_length=14, choices=ActivityKind.choices)
    positive_behavior_tip = models.TextField(blank=True)

    class Meta:
        db_table = "emotion_activities"
        verbose_name_plural = "emotion activities"
        constraints = [
            models.CheckConstraint(
                condition=Q(activity_kind__in=ActivityKind.values),
                name="emotion_activity_kind_valid",
            )
        ]

    def __str__(self):
        return f"{self.emotion} – {self.lesson}"

    def clean(self):
        if self.lesson_id and self.lesson.skill.category.code != EMOTIONS_CATEGORY_CODE:
            raise ValidationError({"lesson": ["Bài học phải thuộc lĩnh vực Cảm xúc."]})
        if self.lesson_id and self.lesson.skill.is_assessable:
            raise ValidationError(
                {"lesson": ["Kỹ năng cảm xúc phải là kỹ năng không đánh giá (BR-07)."]}
            )
