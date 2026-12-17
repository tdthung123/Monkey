"""Read queries for content, always filtered to what a given audience may see."""

from django.db.models import Q

from .models import ContentStatus, HomeActivity, LearningCategory, Lesson


def overlaps_age(lo: int, hi: int) -> Q:
    return Q(min_age_months__lte=hi, max_age_months__gte=lo)


def published_lessons(lo: int, hi: int):
    return Lesson.objects.filter(
        overlaps_age(lo, hi),
        status=ContentStatus.PUBLISHED,
        skill__category__is_active=True,
    ).select_related("skill", "skill__category", "cover_image", "instruction_audio")


def active_categories():
    return LearningCategory.objects.filter(is_active=True)


def published_home_activities():
    return HomeActivity.objects.filter(status=ContentStatus.PUBLISHED).select_related(
        "skill", "skill__category", "image"
    )
