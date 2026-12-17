"""Runs the AI engine for a child and keeps its recommendations (FR-AI-01..11)."""

from __future__ import annotations

import logging
from datetime import timedelta
from decimal import Decimal

from django.core.cache import cache
from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework.exceptions import Throttled

from ai_engine import RULES_VERSION, engine
from ai_engine.schemas import Attempt, Candidate, ChildContext, Feedback, ItemOutcome, SkillInfo
from apps.accounts.models import ConsentStatus, ConsentType, ParentConsent
from apps.accounts.services.consents import required_version
from apps.children.models import ChildLearningGoal, ChildStatus
from apps.core.i18n import localized
from apps.core.uuid7 import uuid7
from apps.games.selectors import published_games
from apps.learning.models import Skill
from apps.learning.selectors import overlaps_age, published_home_activities, published_lessons
from apps.notifications.models import Notification, NotificationKind
from apps.notifications.services import notify
from apps.progress.models import LearningResult, ResultStatus

from .models import AIRecommendation, Audience, RecStatus
from .settings_store import active_settings, approved_templates

logger = logging.getLogger("aikids.ai")

RECOMMENDATION_TTL = timedelta(hours=48)
DISMISSED_MEMORY = timedelta(days=14)  # hidden content is not suggested again for 14 days
DONE_MEMORY = timedelta(days=3)
PURGE_AFTER = timedelta(days=90)
REFRESH_EVERY_SECONDS = 600  # POST .../refresh: once per 10 minutes per child (doc 10, #53)
NOTIFY_EVERY = timedelta(hours=24)


def ai_enabled(child) -> bool:
    """The parent consented to AI analysis for this child, or for all their children,
    under the current privacy policy (FR-AI-11)."""
    return ParentConsent.objects.filter(
        Q(child=child) | Q(child__isnull=True),
        parent_id=child.parent_id,
        consent_type=ConsentType.AI_ANALYSIS,
        status=ConsentStatus.GRANTED,
        policy_version=required_version(ConsentType.AI_ANALYSIS),
    ).exists()


def _skills() -> dict[str, SkillInfo]:
    rows = Skill.objects.filter(category__is_active=True).select_related("category")
    return {
        str(s.pk): SkillInfo(
            id=str(s.pk),
            code=s.code,
            name=localized(s, "name"),
            category_code=s.category.code,
            category_name=localized(s.category, "name"),
            sort_order=s.sort_order,
            assessable=s.is_assessable,
        )
        for s in rows
    }


def _candidates(lo: int, hi: int) -> tuple[Candidate, ...]:
    items = []
    for lesson in published_lessons(lo, hi):
        items.append(
            Candidate(
                str(lesson.pk),
                "lesson",
                localized(lesson, "title"),
                str(lesson.skill_id),
                lesson.difficulty,
                lesson.min_age_months,
                lesson.max_age_months,
            )
        )
    for game in published_games(lo, hi):
        levels = list(game.levels.all())
        difficulty = min((lvl.difficulty for lvl in levels), default=1)
        items.append(
            Candidate(
                str(game.pk),
                "game",
                localized(game, "title"),
                str(game.skill_id),
                difficulty,
                game.min_age_months,
                game.max_age_months,
            )
        )
    for activity in published_home_activities().filter(overlaps_age(lo, hi)):
        items.append(
            Candidate(
                str(activity.pk),
                "home_activity",
                localized(activity, "title"),
                str(activity.skill_id),
                1,
                activity.min_age_months,
                activity.max_age_months,
            )
        )
    return tuple(items)


def _attempts(child, since, *, with_items: bool) -> tuple[Attempt, ...]:
    rows = LearningResult.objects.filter(
        child=child, status=ResultStatus.COMPLETED, completed_at__gte=since
    ).values_list("completed_at", "lesson_id", "game_id", "item_details")
    attempts = []
    for completed_at, lesson_id, game_id, details in rows:
        items = ()
        if with_items:
            items = tuple(
                ItemOutcome(
                    skill_id=str(i["skill_id"]),
                    correct=bool(i["correct"]),
                    tries=int(i.get("tries", 1)),
                    hint_used=bool(i.get("hint_used", False)),
                    assessable=bool(i.get("assessable", True)),
                )
                for i in details
            )
        attempts.append(
            Attempt(
                at=completed_at,
                content_type="lesson" if lesson_id else "game",
                content_id=str(lesson_id or game_id),
                items=items,
            )
        )
    return tuple(attempts)


def _feedback(child, now) -> Feedback:
    rows = AIRecommendation.objects.filter(
        child=child,
        audience=Audience.PARENT,
        status__in=[RecStatus.DISMISSED, RecStatus.DONE],
        status_changed_at__gte=now - DISMISSED_MEMORY,
    ).values_list("status", "status_changed_at", "lesson_id", "game_id", "home_activity_id")
    dismissed, done = set(), set()
    for status, changed_at, *targets in rows:
        target = next((str(t) for t in targets if t), None)
        if target is None:
            continue
        if status == RecStatus.DISMISSED:
            dismissed.add(target)
        elif changed_at >= now - DONE_MEMORY:
            done.add(target)
    return Feedback(dismissed=frozenset(dismissed), done=frozenset(done))


def build_context(child, now=None, *, ai: bool | None = None) -> ChildContext:
    """Everything the engine needs, read from the database. Without consent, no learning
    data is loaded except what was played in the last day (to avoid repeating it)."""
    now = now or timezone.now()
    settings, _ = active_settings()
    ai = ai_enabled(child) if ai is None else ai
    lo, hi = child.content_age_range()
    if ai:
        attempts = _attempts(child, now - timedelta(days=settings.window_days), with_items=True)
    else:
        attempts = _attempts(
            child, now - timedelta(hours=settings.recent_exclude_hours), with_items=False
        )
    completed = LearningResult.objects.filter(child=child, status=ResultStatus.COMPLETED)
    completed_ids = {
        str(x) for pair in completed.values_list("lesson_id", "game_id") for x in pair if x
    }
    goals = tuple(
        ChildLearningGoal.objects.filter(child=child)
        .order_by("priority")
        .values_list("category__code", flat=True)
    )
    return ChildContext(
        now=now,
        ai_enabled=ai,
        skills=_skills(),
        candidates=_candidates(lo, hi),
        age_range=(lo, hi),
        attempts=attempts,
        completed_ids=frozenset(completed_ids),
        goal_categories=goals,
        feedback=_feedback(child, now),
    )


def _templates_for(child) -> dict:
    locale = getattr(child.parent, "locale", "vi") or "vi"
    chosen = approved_templates("vi")
    if locale != "vi":
        chosen = {**chosen, **approved_templates(locale)}
    return chosen


def _target_fields(rec) -> dict:
    return {
        "lesson_id": rec.target_id if rec.rec_type == "lesson" else None,
        "game_id": rec.target_id if rec.rec_type == "game" else None,
        "home_activity_id": rec.target_id if rec.rec_type == "home_activity" else None,
    }


@transaction.atomic
def analyze_child(child, *, now=None) -> dict[str, list[AIRecommendation]]:
    """Run the engine and replace the child's active recommendations (both audiences)."""
    now = now or timezone.now()
    if child.deleted_at is not None or child.status != ChildStatus.ACTIVE:
        return {Audience.CHILD: [], Audience.PARENT: []}
    settings, versions = active_settings()
    ctx = build_context(child, now)
    templates = _templates_for(child)
    result = engine.run(ctx, settings, {k: v[0] for k, v in templates.items()})
    previous_top = (
        AIRecommendation.objects.filter(
            child=child, audience=Audience.PARENT, status=RecStatus.ACTIVE
        )
        .order_by("-priority_score", "created_at")
        .first()
    )
    AIRecommendation.objects.filter(child=child, status=RecStatus.ACTIVE).update(
        status=RecStatus.SUPERSEDED, status_changed_at=now
    )
    saved: dict[str, list[AIRecommendation]] = {}
    for audience, recs in result.items():
        rows = []
        for rec in recs:
            template_id = templates[rec.template_key][1] if rec.template_key else None
            rows.append(
                AIRecommendation(
                    id=uuid7(),
                    child=child,
                    audience=audience,
                    rec_type=rec.rec_type,
                    skill_id=rec.skill_id,
                    reason_code=rec.reason_code,
                    explanation=rec.explanation,
                    explanation_source=rec.explanation_source,
                    template_id=template_id,
                    data_sufficiency=rec.data_sufficiency,
                    priority_score=Decimal(str(rec.priority)),
                    evidence={**rec.evidence, "settings_versions": versions},
                    rules_version=RULES_VERSION,
                    expires_at=now + RECOMMENDATION_TTL,
                    **_target_fields(rec),
                )
            )
        saved[audience] = AIRecommendation.objects.bulk_create(rows)
    _maybe_notify(child, ctx.ai_enabled, previous_top, saved.get(Audience.PARENT, []), now)
    logger.info(
        "ai.analyzed",
        extra={"data": {"ai_enabled": ctx.ai_enabled, "count": sum(map(len, saved.values()))}},
    )
    return saved


def _maybe_notify(child, ai: bool, previous_top, parent_recs, now) -> None:
    """Tell the parent about a new top suggestion, at most once a day per child, and only
    for personal (AI) suggestions: the age path changes rarely and is not news."""
    if not ai or not parent_recs:
        return
    top = parent_recs[0]
    if previous_top is not None and previous_top.target_id == top.target_id:
        return
    recent = Notification.objects.filter(
        recipient_id=child.parent_id,
        kind=NotificationKind.RECOMMENDATION_NEW,
        payload__child_id=str(child.pk),
        created_at__gte=now - NOTIFY_EVERY,
    ).exists()
    if recent:
        return
    notify(
        child.parent,
        NotificationKind.RECOMMENDATION_NEW,
        f"Có gợi ý mới cho {child.display_name}",
        top.explanation,
        child_id=child.pk,
    )


def current(child, audience: str) -> list[AIRecommendation]:
    """Active recommendations; computed on the spot if there are none yet or they expired."""
    now = timezone.now()
    qs = (
        AIRecommendation.objects.filter(
            child=child, audience=audience, status=RecStatus.ACTIVE, expires_at__gt=now
        )
        .select_related("lesson", "game", "home_activity", "skill", "skill__category")
        .order_by("-priority_score", "created_at")
    )
    rows = list(qs)
    if rows:
        return rows
    has_any_active = AIRecommendation.objects.filter(
        child=child, status=RecStatus.ACTIVE, expires_at__gt=now
    ).exists()
    if has_any_active:
        return []  # analysed, but nothing left for this audience (e.g. all hidden)
    analyze_child(child)
    return list(qs.all())


def refresh(child) -> list[AIRecommendation]:
    """Parent asks for a new analysis (doc 10, #53): at most once per 10 minutes."""
    key = f"ai:refresh:{child.pk}"
    if not cache.add(key, 1, REFRESH_EVERY_SECONDS):
        ttl = getattr(cache, "ttl", None)
        wait = ttl(key) if callable(ttl) else REFRESH_EVERY_SECONDS
        raise Throttled(wait=wait or REFRESH_EVERY_SECONDS)
    analyze_child(child)
    return current(child, Audience.PARENT)


def set_status(rec: AIRecommendation, status: str) -> AIRecommendation:
    if rec.status != RecStatus.ACTIVE:
        return rec
    rec.status = status
    rec.status_changed_at = timezone.now()
    rec.save(update_fields=["status", "status_changed_at"])
    return rec


def forget_analysis(parent, child=None) -> int:
    """AI consent withdrawn (FR-AI-11): delete the recommendations built from the child's
    learning data. The age-based path is rebuilt on the next request."""
    qs = AIRecommendation.objects.filter(child__parent=parent)
    if child is not None:
        qs = qs.filter(child=child)
    deleted, _ = qs.delete()
    return deleted


def expire_and_purge(now=None) -> tuple[int, int]:
    now = now or timezone.now()
    expired = AIRecommendation.objects.filter(status=RecStatus.ACTIVE, expires_at__lte=now).update(
        status=RecStatus.EXPIRED, status_changed_at=now
    )
    purged, _ = (
        AIRecommendation.objects.exclude(status=RecStatus.ACTIVE)
        .filter(created_at__lt=now - PURGE_AFTER)
        .delete()
    )
    return expired, purged


def export_recommendations(user) -> list:
    """Data export (FR-PAR, doc 05): the recommendations kept for the parent's children."""
    rows = AIRecommendation.objects.filter(child__parent=user).select_related("child")
    return [
        {
            "child": r.child.display_name,
            "audience": r.audience,
            "rec_type": r.rec_type,
            "reason_code": r.reason_code,
            "explanation": r.explanation,
            "data_sufficiency": r.data_sufficiency,
            "evidence": r.evidence,
            "status": r.status,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows.order_by("created_at")
    ]
