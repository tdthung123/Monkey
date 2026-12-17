"""Recording attempts and keeping skill progress up to date (FR-PROG-01, FR-PROG-03)."""

import math
from dataclasses import dataclass
from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import Max
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.core.exceptions import ConflictError
from apps.games.models import GameLevel
from apps.games.selectors import published_games
from apps.learning.models import Skill
from apps.learning.selectors import published_lessons

from .grading import AnswerFormatError, grade
from .models import (
    MAX_DURATION_MS,
    GameSession,
    LearningResult,
    ResultStatus,
    SessionStatus,
    SkillProgress,
)

# Personal rewards only, never ranked (FR-GAME-04). Keys map to images in the frontend.
STICKERS = (
    "star_blue",
    "star_pink",
    "sun_smile",
    "rainbow",
    "balloon",
    "flower",
    "rocket",
    "whale",
    "butterfly",
    "kite",
    "cloud_happy",
    "apple",
)
CLOCK_SKEW = timedelta(minutes=5)
MAX_OFFLINE_AGE = timedelta(days=30)


def sticker_for(result: LearningResult) -> str | None:
    if result.status != ResultStatus.COMPLETED:
        return None
    return STICKERS[result.pk % len(STICKERS)]


# --------------------------------------------------------------------------------------
# Game sessions
# --------------------------------------------------------------------------------------
def start_game_session(child, game_id, level_id, client_meta=None) -> GameSession:
    lo, hi = child.content_age_range()
    game = get_object_or_404(published_games(lo, hi), pk=game_id)
    level = get_object_or_404(GameLevel, pk=level_id, game=game)
    return GameSession.objects.create(
        child=child, game=game, level=level, client_meta=client_meta or {}
    )


def abandon_game_session(session: GameSession) -> GameSession:
    if session.status != SessionStatus.IN_PROGRESS:
        raise ConflictError("Phiên chơi đã kết thúc.")
    session.status = SessionStatus.ABANDONED
    session.ended_at = timezone.now()
    session.save(update_fields=["status", "ended_at"])
    return session


def abandon_stale_sessions() -> int:
    """Sessions left `in_progress` for more than 2 hours become `abandoned` (doc 08, 24)."""
    cutoff = timezone.now() - timedelta(hours=settings.GAME_SESSION_STALE_HOURS)
    return GameSession.objects.filter(
        status=SessionStatus.IN_PROGRESS, started_at__lt=cutoff
    ).update(status=SessionStatus.ABANDONED, ended_at=timezone.now())


# --------------------------------------------------------------------------------------
# Attempts
# --------------------------------------------------------------------------------------
@dataclass
class _Activity:
    interaction_type: str
    config: dict
    skill_id: object
    assessable: bool


def _lesson_activities(lesson) -> dict[str, _Activity]:
    skills = {lesson.skill_id: lesson.skill}
    activities = {}
    for content in lesson.contents.select_related("skill"):
        skill = content.skill if content.skill_id else lesson.skill
        skills.setdefault(skill.pk, skill)
        activities[str(content.pk)] = _Activity(
            content.interaction_type, content.config, skill.pk, skill.is_assessable
        )
    return activities


def _game_activities(session: GameSession) -> dict[str, _Activity]:
    game = session.game
    return {
        item["id"]: _Activity(game.interaction_type, item, game.skill_id, game.skill.is_assessable)
        for item in session.level.config.get("items", [])
    }


def _check_times(started_at, completed_at) -> int:
    now = timezone.now()
    errors = {}
    if completed_at < started_at:
        errors["completed_at"] = ["Phải sau started_at."]
    elif completed_at > now + CLOCK_SKEW:
        errors["completed_at"] = ["Thời điểm ở tương lai."]
    elif started_at < now - MAX_OFFLINE_AGE:
        errors["started_at"] = ["Lượt học quá cũ (hơn 30 ngày)."]
    duration_ms = int((completed_at - started_at).total_seconds() * 1000)
    if not errors and duration_ms > MAX_DURATION_MS:
        errors["completed_at"] = ["Một lượt không được dài hơn 60 phút."]
    if errors:
        raise ValidationError(errors)
    return duration_ms


def _grade_items(activities: dict[str, _Activity], items: list, status: str) -> list[dict]:
    seen, graded, errors = set(), [], {}
    for index, item in enumerate(items):
        ref = item["content_ref"]
        activity = activities.get(ref)
        if activity is None:
            errors[str(index)] = ["content_ref không thuộc bài học/cấp độ này."]
            continue
        if ref in seen:
            errors[str(index)] = ["content_ref bị gửi trùng."]
            continue
        seen.add(ref)
        try:
            correct = grade(activity.interaction_type, activity.config, item["answer"])
        except AnswerFormatError as exc:
            errors[str(index)] = [str(exc)]
            continue
        graded.append(
            {
                "content_ref": ref,
                "skill_id": str(activity.skill_id),
                "assessable": activity.assessable,
                "correct": correct,
                "tries": item["tries"],
                "hint_used": item["hint_used"],
                "ms": item["ms"],
            }
        )
    if errors:
        raise ValidationError({"items": errors})
    if status == ResultStatus.COMPLETED and seen != set(activities):
        raise ValidationError({"items": ["Lượt hoàn thành phải gửi kết quả của mọi hoạt động."]})
    return graded


def record_attempt(child, data: dict) -> tuple[LearningResult, bool]:
    """Store a graded attempt. Returns (result, created); re-sending the same
    `client_attempt_id` returns the stored result without writing anything."""
    existing = LearningResult.objects.filter(client_attempt_id=data["client_attempt_id"]).first()
    if existing is not None:
        return _existing_for(child, existing), False

    duration_ms = _check_times(data["started_at"], data["completed_at"])
    lo, hi = child.content_age_range()
    lesson = session = None
    if data.get("lesson_id"):
        lesson = get_object_or_404(published_lessons(lo, hi), pk=data["lesson_id"])
        activities = _lesson_activities(lesson)
    else:
        session = get_object_or_404(
            GameSession.objects.select_related("game__skill", "level"),
            pk=data["game_session_id"],
            child=child,
        )
        if data.get("game_id") and str(data["game_id"]) != str(session.game_id):
            raise ValidationError({"game_id": ["Không khớp với phiên chơi."]})
        if session.status == SessionStatus.COMPLETED or hasattr(session, "result"):
            raise ConflictError("Phiên chơi này đã có kết quả.")
        activities = _game_activities(session)

    assignment = None
    if data.get("assignment_id"):
        from apps.classrooms.services import check_assignment_for_attempt

        assignment = check_assignment_for_attempt(
            child, data["assignment_id"], lesson=lesson, game=session.game if session else None
        )
    graded = _grade_items(activities, data["items"], data["status"])
    correct = sum(1 for i in graded if i["correct"])
    try:
        with transaction.atomic():
            result = LearningResult.objects.create(
                client_attempt_id=data["client_attempt_id"],
                child=child,
                lesson=lesson,
                game=session.game if session else None,
                game_session=session,
                assignment=assignment,
                status=data["status"],
                total_items=len(graded),
                correct_items=correct,
                total_tries=sum(i["tries"] for i in graded),
                hints_used=sum(1 for i in graded if i["hint_used"]),
                duration_ms=duration_ms,
                item_details=graded,
                started_at=data["started_at"],
                completed_at=data["completed_at"],
            )
            if session is not None:
                session.status = (
                    SessionStatus.COMPLETED
                    if data["status"] == ResultStatus.COMPLETED
                    else SessionStatus.ABANDONED
                )
                session.ended_at = data["completed_at"]
                session.save(update_fields=["status", "ended_at"])
            skill_ids = {i["skill_id"] for i in graded if i["assessable"]}
            refresh_skill_progress(child, skill_ids)
    except IntegrityError:
        # Two identical submissions raced: the other one won.
        existing = LearningResult.objects.filter(
            client_attempt_id=data["client_attempt_id"]
        ).first()
        if existing is not None:
            return _existing_for(child, existing), False
        if session is not None:
            raise ConflictError("Phiên chơi này đã có kết quả.") from None
        raise
    return result, True


def _existing_for(child, result: LearningResult) -> LearningResult:
    if result.child_id != child.pk:
        raise ConflictError("client_attempt_id đã được dùng.")
    return result


def next_suggestion(child, result: LearningResult) -> dict | None:
    """A simple next step until the AI engine (Sprint 7) takes over this field."""
    if result.status != ResultStatus.COMPLETED:
        return None
    if result.game_id:
        level = result.game_session.level if result.game_session_id else None
        if level is None:
            return None
        following = (
            GameLevel.objects.filter(game_id=result.game_id, level_number__gt=level.level_number)
            .order_by("level_number")
            .first()
        )
        if following is None:
            return None
        return {
            "type": "game",
            "id": str(result.game_id),
            "level_id": str(following.pk),
            "level": following.level_number,
        }
    lo, hi = child.content_age_range()
    done = LearningResult.objects.filter(
        child=child, status=ResultStatus.COMPLETED, lesson__isnull=False
    ).values("lesson_id")
    lesson = (
        published_lessons(lo, hi)
        .filter(skill_id=result.lesson.skill_id)
        .exclude(pk__in=done)
        .order_by("difficulty", "title")
        .first()
    )
    return {"type": "lesson", "id": str(lesson.pk)} if lesson else None


# --------------------------------------------------------------------------------------
# Skill progress
# --------------------------------------------------------------------------------------
def classify(*, attempts: int, items: int, accuracy, first_try_rate, days: int) -> str:
    """Level rule of doc 09, section 9.6, with the thresholds admins set for the AI
    engine, so the dashboard and the recommendations always agree."""
    from ai_engine.analyzer import classify as engine_classify
    from apps.recommendations.settings_store import progress_rules

    return engine_classify(
        attempts=attempts,
        items=items,
        accuracy=accuracy,
        first_try_rate=first_try_rate,
        days=days,
        settings=progress_rules(),
    )


def _figures(child, skill_id: str, now) -> dict:
    from apps.recommendations.settings_store import progress_rules

    rules = progress_rules()
    window_start = now - timedelta(days=rules.window_days)
    results = LearningResult.objects.filter(
        child=child, status=ResultStatus.COMPLETED, completed_at__gte=window_start
    ).only("item_details", "completed_at")
    attempts = items = correct = first_try = 0
    weight_sum = weighted_correct = 0.0
    days = set()
    for result in results.iterator():
        mine = [i for i in result.item_details if i["skill_id"] == skill_id]
        if not mine:
            continue
        attempts += 1
        days.add(timezone.localtime(result.completed_at).date())
        age_days = max((now - result.completed_at).total_seconds() / 86400, 0)
        weight = math.pow(0.5, age_days / rules.half_life_days)
        for item in mine:
            items += 1
            weight_sum += weight
            if item["correct"]:
                correct += 1
                weighted_correct += weight
                if item["tries"] == 1 and not item["hint_used"]:
                    first_try += 1
    accuracy = (weighted_correct / weight_sum) if weight_sum else None
    first_try_rate = (first_try / items) if items else 0.0
    return {
        "attempts_count": attempts,
        "items_total": items,
        "items_correct": correct,
        "first_try_correct": first_try,
        "days_practiced": len(days),
        "recent_accuracy": (Decimal(str(round(accuracy, 4))) if accuracy is not None else None),
        "level": classify(
            attempts=attempts,
            items=items,
            accuracy=accuracy,
            first_try_rate=first_try_rate,
            days=len(days),
        ),
    }


def refresh_skill_progress(child, skill_ids) -> None:
    """Recompute the cached figures of the given skills from learning_results."""
    now = timezone.now()
    assessable = Skill.objects.filter(pk__in=list(skill_ids), is_assessable=True)
    for skill in assessable:
        key = str(skill.pk)
        last = LearningResult.objects.filter(
            child=child, status=ResultStatus.COMPLETED, item_details__contains=[{"skill_id": key}]
        ).aggregate(last=Max("completed_at"))["last"]
        SkillProgress.objects.update_or_create(
            child=child,
            skill=skill,
            defaults={**_figures(child, key, now), "last_practiced_at": last},
        )


def recompute_all(child) -> int:
    """Rebuild every skill_progress row of a child (window moves even without new data)."""
    skill_ids = set(SkillProgress.objects.filter(child=child).values_list("skill_id", flat=True))
    from apps.recommendations.settings_store import progress_rules

    since = timezone.now() - timedelta(days=progress_rules().window_days)
    for details in LearningResult.objects.filter(
        child=child, status=ResultStatus.COMPLETED, completed_at__gte=since
    ).values_list("item_details", flat=True):
        skill_ids |= {i["skill_id"] for i in details if i.get("assessable", True)}
    refresh_skill_progress(child, {str(s) for s in skill_ids})
    return len(skill_ids)
