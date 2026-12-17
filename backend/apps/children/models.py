from datetime import date

from django.conf import settings
from django.db import models
from django.db.models import Q

from apps.core.models import UUIDModel


class AgeGroup(models.TextChoices):
    G3_4 = "3-4", "3–4 tuổi"
    G4_5 = "4-5", "4–5 tuổi"
    G5_6 = "5-6", "5–6 tuổi"


# Month ranges used to match content (min/max_age_months) to an age group.
AGE_GROUP_MONTHS = {
    AgeGroup.G3_4: (36, 47),
    AgeGroup.G4_5: (48, 59),
    AgeGroup.G5_6: (60, 84),
}
AGE_GROUP_ORDER = [AgeGroup.G3_4, AgeGroup.G4_5, AgeGroup.G5_6]
# Accepted age at profile creation: 2.5 to 7 years (UC-12).
MIN_CHILD_AGE_MONTHS = 30
MAX_CHILD_AGE_MONTHS = 84


def age_in_months(birth_month: date, today: date | None = None) -> int:
    today = today or date.today()
    return (today.year - birth_month.year) * 12 + (today.month - birth_month.month)


def age_group_for_months(months: int) -> str:
    if months < 48:
        return AgeGroup.G3_4
    if months < 60:
        return AgeGroup.G4_5
    return AgeGroup.G5_6


class ChildStatus(models.TextChoices):
    ACTIVE = "active", "Đang hoạt động"
    PAUSED = "paused", "Tạm ẩn"
    DELETED = "deleted", "Đã xóa"


class ChildProfile(UUIDModel):
    """A child's profile, owned by exactly one parent (BR-02). Minimal data only:
    nickname, optional birth month, age group, a built-in avatar (doc 08, table 6)."""

    parent = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="children"
    )
    display_name = models.CharField(max_length=30)
    birth_month = models.DateField(null=True, blank=True)
    age_group = models.CharField(max_length=5, choices=AgeGroup.choices)
    age_group_overridden = models.BooleanField(default=False)
    avatar_key = models.CharField(max_length=40)
    daily_minutes_limit = models.PositiveSmallIntegerField(null=True, blank=True)
    allow_adjacent_age = models.BooleanField(default=False)
    status = models.CharField(
        max_length=10, choices=ChildStatus.choices, default=ChildStatus.ACTIVE
    )
    is_demo = models.BooleanField(default=False)
    deleted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "child_profiles"
        ordering = ["created_at"]
        constraints = [
            models.CheckConstraint(
                condition=~Q(display_name=""), name="child_display_name_not_empty"
            ),
            models.CheckConstraint(
                condition=Q(birth_month__isnull=True) | Q(birth_month__day=1),
                name="child_birth_month_first_day",
            ),
            models.CheckConstraint(
                condition=Q(age_group__in=AgeGroup.values), name="child_age_group_valid"
            ),
            models.CheckConstraint(
                condition=Q(daily_minutes_limit__isnull=True)
                | (Q(daily_minutes_limit__gte=5) & Q(daily_minutes_limit__lte=120)),
                name="child_daily_minutes_5_120",
            ),
            models.CheckConstraint(
                condition=Q(status__in=ChildStatus.values), name="child_status_valid"
            ),
            models.CheckConstraint(
                condition=~Q(status=ChildStatus.DELETED) | Q(deleted_at__isnull=False),
                name="child_deleted_has_time",
            ),
        ]
        indexes = [
            models.Index(
                fields=["parent"],
                name="child_parent_alive_ix",
                condition=Q(deleted_at__isnull=True),
            )
        ]

    def __str__(self):
        return f"child:{self.pk}"

    @property
    def effective_age_group(self) -> str:
        """Age group follows the birth month as the child grows, unless overridden."""
        if self.birth_month and not self.age_group_overridden:
            return age_group_for_months(age_in_months(self.birth_month))
        return self.age_group

    def content_age_range(self) -> tuple[int, int]:
        group = self.effective_age_group
        index = AGE_GROUP_ORDER.index(group)
        lo_group, hi_group = group, group
        if self.allow_adjacent_age:
            lo_group = AGE_GROUP_ORDER[max(index - 1, 0)]
            hi_group = AGE_GROUP_ORDER[min(index + 1, len(AGE_GROUP_ORDER) - 1)]
        return AGE_GROUP_MONTHS[lo_group][0], AGE_GROUP_MONTHS[hi_group][1]


class ChildLearningGoal(models.Model):
    """Priority learning areas chosen by the parent (doc 08, table 7)."""

    pk = models.CompositePrimaryKey("child_id", "category_id")
    child = models.ForeignKey(ChildProfile, on_delete=models.CASCADE, related_name="goals")
    category = models.ForeignKey(
        "learning.LearningCategory", on_delete=models.CASCADE, related_name="+"
    )
    priority = models.PositiveSmallIntegerField()

    class Meta:
        db_table = "child_learning_goals"
        ordering = ["priority"]
        constraints = [
            models.CheckConstraint(
                condition=Q(priority__gte=1) & Q(priority__lte=6), name="child_goal_priority_1_6"
            )
        ]

    def __str__(self):
        return f"{self.child_id}:{self.category_id}"


# Built-in avatars only: no real photos of children (FR-CHILD-04).
AVATARS = [
    ("bear", "Gấu"),
    ("bunny", "Thỏ"),
    ("cat", "Mèo"),
    ("dog", "Cún"),
    ("elephant", "Voi"),
    ("fox", "Cáo"),
    ("lion", "Sư tử"),
    ("owl", "Cú"),
    ("panda", "Gấu trúc"),
    ("penguin", "Chim cánh cụt"),
    ("tiger", "Hổ"),
    ("turtle", "Rùa"),
]
AVATAR_KEYS = {key for key, _ in AVATARS}
