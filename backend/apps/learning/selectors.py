"""Read queries for content, always filtered to what a given audience may see."""

from django.db.models import Prefetch, Q

from .models import (
    ContentStatus,
    CurriculumItem,
    CurriculumSource,
    HomeActivity,
    LearningCategory,
    Lesson,
    Skill,
)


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


def curriculum_sources():
    """Sources with their items and the non-demo skills of active categories citing them."""
    skills = Skill.objects.filter(is_demo=False, category__is_active=True).select_related(
        "category"
    )
    items = CurriculumItem.objects.prefetch_related(Prefetch("skills", queryset=skills))
    return CurriculumSource.objects.prefetch_related(Prefetch("items", queryset=items))
