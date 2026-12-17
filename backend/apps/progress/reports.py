"""Read models for the parent/teacher progress dashboard (FR-PROG-02, FR-PROG-03)."""

from collections import defaultdict
from datetime import date, datetime, time, timedelta

from django.utils import timezone

from apps.core.i18n import localized
from apps.learning.models import LearningCategory, Skill

from .models import LearningResult, ResultStatus, SkillLevel, SkillProgress
from .services import sticker_for

MAX_RANGE_DAYS = 366


def _local_date(dt) -> date:
    return timezone.localtime(dt).date()


def day_bounds(start: date, end: date):
    tz = timezone.get_current_timezone()
    return (
        timezone.make_aware(datetime.combine(start, time.min), tz),
        timezone.make_aware(datetime.combine(end + timedelta(days=1), time.min), tz),
    )


def _skill_map(results) -> dict[str, Skill]:
    ids = {i["skill_id"] for r in results for i in r.item_details}
    return {str(s.pk): s for s in Skill.objects.filter(pk__in=ids).select_related("category")}


def summary(child, start: date, end: date) -> dict:
    lo, hi = day_bounds(start, end)
    results = list(
        LearningResult.objects.filter(
            child=child, status=ResultStatus.COMPLETED, completed_at__gte=lo, completed_at__lt=hi
        ).only("item_details", "completed_at", "duration_ms", "lesson_id", "game_id")
    )
    skills = _skill_map(results)
    by_category: dict[str, dict] = {}
    for category in LearningCategory.objects.filter(is_active=True):
        by_category[category.code] = {
            "code": category.code,
            "name": localized(category, "name"),
            "attempts": 0,
            "items_total": 0,
            "items_correct": 0,
            "participation_only": category.code == "emotions",
        }
    for result in results:
        touched = set()
        for item in result.item_details:
            skill = skills.get(item["skill_id"])
            if skill is None or skill.category.code not in by_category:
                continue
            row = by_category[skill.category.code]
            touched.add(skill.category.code)
            if item.get("assessable", True):
                row["items_total"] += 1
                row["items_correct"] += 1 if item["correct"] else 0
        for code in touched:
            by_category[code]["attempts"] += 1
    for row in by_category.values():
        if row["participation_only"]:
            # Emotion activities record participation only (FR-EMO-03, BR-07).
            row["items_total"] = row["items_correct"] = None
    return {
        "child_id": str(child.pk),
        "from": start.isoformat(),
        "to": end.isoformat(),
        "attempts": len(results),
        "lessons_completed": len({r.lesson_id for r in results if r.lesson_id}),
        "games_completed": len([r for r in results if r.game_id]),
        "duration_ms": sum(r.duration_ms for r in results),
        "days_learned": len({_local_date(r.completed_at) for r in results}),
        "by_category": list(by_category.values()),
    }


def skills(child, category_code: str | None = None) -> list[dict]:
    from apps.recommendations.settings_store import progress_rules

    window_days = progress_rules().window_days
    rows = SkillProgress.objects.filter(child=child).select_related("skill__category")
    if category_code:
        rows = rows.filter(skill__category__code=category_code)
    return [
        {
            "skill": {
                "code": row.skill.code,
                "name": localized(row.skill, "name"),
                "category": row.skill.category.code,
            },
            "level": row.level,
            "level_label": SkillLevel(row.level).label,
            # Raw figures are always shown next to the level (FR-PROG-03).
            "attempts_count": row.attempts_count,
            "items_total": row.items_total,
            "items_correct": row.items_correct,
            "first_try_correct": row.first_try_correct,
            "days_practiced": row.days_practiced,
            "recent_accuracy": float(row.recent_accuracy)
            if row.recent_accuracy is not None
            else None,
            "last_practiced_at": row.last_practiced_at,
            "window_days": window_days,
        }
        for row in rows.order_by("skill__category__sort_order", "skill__sort_order")
    ]


def _bucket(day: date, period: str) -> date:
    if period == "week":
        return day - timedelta(days=day.weekday())
    if period == "month":
        return day.replace(day=1)
    return day


def _buckets(start: date, end: date, period: str) -> list[date]:
    keys, day = [], _bucket(start, period)
    while day <= end:
        keys.append(day)
        if period == "day":
            day += timedelta(days=1)
        elif period == "week":
            day += timedelta(days=7)
        else:
            day = (day.replace(day=28) + timedelta(days=4)).replace(day=1)
    return keys


def timeseries(child, start: date, end: date, period: str, skill: Skill | None) -> dict:
    lo, hi = day_bounds(start, end)
    results = LearningResult.objects.filter(
        child=child, status=ResultStatus.COMPLETED, completed_at__gte=lo, completed_at__lt=hi
    ).only("item_details", "completed_at", "duration_ms")
    rows = defaultdict(lambda: {"attempts": 0, "items_total": 0, "items_correct": 0, "ms": 0})
    skill_key = str(skill.pk) if skill else None
    for result in results.iterator():
        items = result.item_details
        if skill_key:
            items = [i for i in items if i["skill_id"] == skill_key]
            if not items:
                continue
        row = rows[_bucket(_local_date(result.completed_at), period)]
        row["attempts"] += 1
        row["ms"] += result.duration_ms
        for item in items:
            if item.get("assessable", True):
                row["items_total"] += 1
                row["items_correct"] += 1 if item["correct"] else 0
    return {
        "period": period,
        "from": start.isoformat(),
        "to": end.isoformat(),
        "skill": skill.code if skill else None,
        "points": [
            {
                "date": key.isoformat(),
                "attempts": rows[key]["attempts"],
                "items_total": rows[key]["items_total"],
                "items_correct": rows[key]["items_correct"],
                "duration_ms": rows[key]["ms"],
            }
            for key in _buckets(start, end, period)
        ],
    }


def result_row(result: LearningResult) -> dict:
    target = result.lesson or result.game
    skill = target.skill
    participation_only = not skill.is_assessable
    return {
        "id": result.pk,
        "type": "lesson" if result.lesson_id else "game",
        "target": {"id": str(target.pk), "title": localized(target, "title")},
        "skill": {"code": skill.code, "name": localized(skill, "name")},
        "category": skill.category.code,
        "status": result.status,
        "participation_only": participation_only,
        "total_items": result.total_items,
        "correct_items": None if participation_only else result.correct_items,
        "hints_used": result.hints_used,
        "duration_ms": result.duration_ms,
        "started_at": result.started_at,
        "completed_at": result.completed_at,
        "sticker": sticker_for(result),
    }


def result_detail(result: LearningResult) -> dict:
    data = result_row(result)
    skills = {
        str(s.pk): s.code
        for s in Skill.objects.filter(pk__in={i["skill_id"] for i in result.item_details})
    }
    data["items"] = [
        {
            "content_ref": item["content_ref"],
            "skill": skills.get(item["skill_id"]),
            "correct": None if not item.get("assessable", True) else item["correct"],
            "tries": item["tries"],
            "hint_used": item["hint_used"],
            "ms": item["ms"],
        }
        for item in result.item_details
    ]
    return data


def achievements(child) -> dict:
    completed = LearningResult.objects.filter(child=child, status=ResultStatus.COMPLETED)
    counts: dict[str, int] = defaultdict(int)
    days = set()
    recent = []
    for result in completed.order_by("-completed_at").only("id", "status", "completed_at"):
        key = sticker_for(result)
        counts[key] += 1
        days.add(_local_date(result.completed_at))
        if len(recent) < 10:
            recent.append({"key": key, "earned_at": result.completed_at})
    return {
        "total_stickers": sum(counts.values()),
        "stickers": [{"key": k, "count": v} for k, v in sorted(counts.items())],
        "recent": recent,
        "days_learned": len(days),
    }


# --------------------------------------------------------------------------------------
# Child area helpers (S-43 stars, S-45 level badges, S-49 rest screen)
# --------------------------------------------------------------------------------------
def completed_content_ids(child) -> tuple[set[str], set[str]]:
    """(lesson ids, game ids) the child has completed at least once."""
    rows = LearningResult.objects.filter(child=child, status=ResultStatus.COMPLETED).values_list(
        "lesson_id", "game_id"
    )
    lessons = {str(lesson) for lesson, _ in rows if lesson}
    games = {str(game) for _, game in rows if game}
    return lessons, games


def completed_level_ids(child, game) -> set[str]:
    return {
        str(level_id)
        for level_id in LearningResult.objects.filter(
            child=child, game=game, status=ResultStatus.COMPLETED, game_session__isnull=False
        ).values_list("game_session__level_id", flat=True)
    }


def minutes_today(child) -> int:
    """Minutes of activity recorded today (local time), rounded down."""
    start = timezone.make_aware(datetime.combine(timezone.localdate(), time.min))
    total_ms = sum(
        LearningResult.objects.filter(child=child, completed_at__gte=start).values_list(
            "duration_ms", flat=True
        )
    )
    return total_ms // 60_000
