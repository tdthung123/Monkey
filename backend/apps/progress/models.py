"""Learning results and progress (doc 08, group E).

`learning_results` is the immutable source of truth (BR-05); `skill_progress` is a cache
that `recompute_skill_progress` can rebuild from it at any time.
"""

from django.db import models
from django.db.models import F, Q
from django.utils import timezone

from apps.children.models import ChildProfile
from apps.core.models import UUIDModel
from apps.games.models import Game, GameLevel
from apps.learning.models import Lesson, Skill

MAX_DURATION_MS = 3_600_000


class SessionStatus(models.TextChoices):
    IN_PROGRESS = "in_progress", "Đang chơi"
    COMPLETED = "completed", "Hoàn thành"
    ABANDONED = "abandoned", "Bỏ dở"


class GameSession(UUIDModel):
    child = models.ForeignKey(ChildProfile, on_delete=models.CASCADE, related_name="game_sessions")
    game = models.ForeignKey(Game, on_delete=models.RESTRICT, related_name="sessions")
    level = models.ForeignKey(GameLevel, on_delete=models.RESTRICT, related_name="sessions")
    status = models.CharField(
        max_length=12, choices=SessionStatus.choices, default=SessionStatus.IN_PROGRESS
    )
    started_at = models.DateTimeField(default=timezone.now)
    ended_at = models.DateTimeField(null=True, blank=True)
    client_meta = models.JSONField(default=dict, blank=True)

    class Meta:
        db_table = "game_sessions"
        constraints = [
            models.CheckConstraint(
                condition=Q(status__in=SessionStatus.values), name="game_session_status_valid"
            ),
            models.CheckConstraint(
                condition=Q(status=SessionStatus.IN_PROGRESS) | Q(ended_at__isnull=False),
                name="game_session_ended_has_time",
            ),
        ]
        indexes = [
            models.Index(F("child"), F("started_at").desc(), name="game_session_child_ix"),
            models.Index(
                fields=["started_at"],
                condition=Q(status="in_progress"),
                name="game_session_open_ix",
            ),
        ]

    def __str__(self):
        return f"session:{self.pk}"


class ResultStatus(models.TextChoices):
    COMPLETED = "completed", "Hoàn thành"
    ABANDONED = "abandoned", "Bỏ dở"


class LearningResult(models.Model):
    """One lesson or game attempt, graded by the server. Insert-only."""

    id = models.BigAutoField(primary_key=True)
    client_attempt_id = models.UUIDField(unique=True)
    child = models.ForeignKey(ChildProfile, on_delete=models.CASCADE, related_name="results")
    lesson = models.ForeignKey(
        Lesson, null=True, blank=True, on_delete=models.RESTRICT, related_name="results"
    )
    game = models.ForeignKey(
        Game, null=True, blank=True, on_delete=models.RESTRICT, related_name="results"
    )
    game_session = models.OneToOneField(
        GameSession, null=True, blank=True, on_delete=models.SET_NULL, related_name="result"
    )
    assignment = models.ForeignKey(
        "classrooms.Assignment",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="results",
    )
    status = models.CharField(max_length=10, choices=ResultStatus.choices)
    total_items = models.PositiveSmallIntegerField()
    correct_items = models.PositiveSmallIntegerField()
    total_tries = models.PositiveSmallIntegerField()
    hints_used = models.PositiveSmallIntegerField()
    duration_ms = models.PositiveIntegerField()
    # [{content_ref, skill_id, correct, tries, hint_used, ms}] – graded by the server.
    item_details = models.JSONField()
    started_at = models.DateTimeField()
    completed_at = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "learning_results"
        constraints = [
            models.CheckConstraint(
                condition=Q(status__in=ResultStatus.values), name="result_status_valid"
            ),
            models.CheckConstraint(
                condition=(Q(lesson__isnull=False) & Q(game__isnull=True))
                | (Q(lesson__isnull=True) & Q(game__isnull=False)),
                name="result_one_target",
            ),
            models.CheckConstraint(
                condition=Q(correct_items__lte=F("total_items")), name="result_correct_le_total"
            ),
            models.CheckConstraint(
                condition=Q(total_tries__gte=F("correct_items")), name="result_tries_ge_correct"
            ),
            models.CheckConstraint(
                condition=Q(duration_ms__lte=MAX_DURATION_MS), name="result_duration_max"
            ),
            models.CheckConstraint(
                condition=Q(completed_at__gte=F("started_at")), name="result_time_order"
            ),
        ]
        indexes = [
            models.Index(F("child"), F("completed_at").desc(), name="result_child_time_ix"),
            models.Index(fields=["child", "lesson"], name="result_child_lesson_ix"),
            models.Index(fields=["child", "game"], name="result_child_game_ix"),
            models.Index(
                fields=["assignment"],
                condition=Q(assignment__isnull=False),
                name="result_assignment_ix",
            ),
        ]

    def __str__(self):
        return f"result:{self.pk}"


class SkillLevel(models.TextChoices):
    INSUFFICIENT = "insufficient", "Chưa đủ dữ liệu để nhận xét"
    EXPLORING = "exploring", "Đang làm quen"
    PROGRESSING = "progressing", "Đang tiến bộ"
    MASTERED = "mastered", "Đã thành thạo"


class SkillProgress(models.Model):
    """Per (child, skill) figures over the analysis window (cache of learning_results)."""

    id = models.BigAutoField(primary_key=True)
    child = models.ForeignKey(ChildProfile, on_delete=models.CASCADE, related_name="skill_progress")
    skill = models.ForeignKey(Skill, on_delete=models.CASCADE, related_name="progress")
    attempts_count = models.PositiveIntegerField(default=0)
    items_total = models.PositiveIntegerField(default=0)
    items_correct = models.PositiveIntegerField(default=0)
    first_try_correct = models.PositiveIntegerField(default=0)
    days_practiced = models.PositiveSmallIntegerField(default=0)
    recent_accuracy = models.DecimalField(max_digits=5, decimal_places=4, null=True, blank=True)
    level = models.CharField(
        max_length=12, choices=SkillLevel.choices, default=SkillLevel.INSUFFICIENT
    )
    last_practiced_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "skill_progress"
        constraints = [
            models.UniqueConstraint(
                fields=["child", "skill"], name="skill_progress_child_skill_uq"
            ),
            models.CheckConstraint(
                condition=Q(recent_accuracy__isnull=True)
                | (Q(recent_accuracy__gte=0) & Q(recent_accuracy__lte=1)),
                name="skill_progress_accuracy_0_1",
            ),
            models.CheckConstraint(
                condition=Q(level__in=SkillLevel.values), name="skill_progress_level_valid"
            ),
            models.CheckConstraint(
                condition=Q(items_correct__lte=F("items_total"))
                & Q(first_try_correct__lte=F("items_correct")),
                name="skill_progress_counts_valid",
            ),
        ]

    def __str__(self):
        return f"{self.child_id}:{self.skill_id}={self.level}"
