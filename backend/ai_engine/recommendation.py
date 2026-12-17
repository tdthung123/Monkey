"""Choose content for each need, rank and diversify (doc 09, section 9.6 "Xếp hạng")."""

from __future__ import annotations

from datetime import timedelta

from . import rules
from .analyzer import data_sufficiency, skill_stats
from .schemas import Candidate, ChildContext, Need, Recommendation, SkillStats
from .settings import RuleSettings

CHILD = "child"
PARENT = "parent"
MAX_HOME_ACTIVITIES = 2


def _recent_ids(ctx: ChildContext, settings: RuleSettings) -> set[str]:
    since = ctx.now - timedelta(hours=settings.recent_exclude_hours)
    return {a.content_id for a in ctx.attempts if a.at >= since}


def _order_key(candidate: Candidate, ctx: ChildContext):
    # Not yet completed first, then easier, then by title for a stable result.
    return (candidate.id in ctx.completed_ids, candidate.difficulty, candidate.title, candidate.id)


def _pick(
    pool: list[Candidate], ctx: ChildContext, *, types: tuple[str, ...], hardest_first=False
) -> Candidate | None:
    options = [c for c in pool if c.type in types]
    if not options:
        return None
    if hardest_first:
        return sorted(
            options, key=lambda c: (c.id in ctx.completed_ids, -c.difficulty, c.title, c.id)
        )[0]
    return sorted(options, key=lambda c: _order_key(c, ctx))[0]


def _targets(need: Need, pool: list[Candidate], ctx: ChildContext, audience: str):
    """Content for one need, best first. Each need gives at most one item per type."""
    by_skill = [c for c in pool if need.skill_id and c.skill_id == need.skill_id]
    by_category = [
        c
        for c in pool
        if c.skill_id in ctx.skills and ctx.skills[c.skill_id].category_code == need.category_code
    ]
    play = ("lesson", "game")
    picks: list[Candidate | None] = []
    code = need.reason_code
    if code == rules.PRACTICE_MORE:
        # An easier lesson, a game on the same skill, and for parents an activity at home.
        picks = [_pick(by_skill, ctx, types=("lesson",)), _pick(by_skill, ctx, types=("game",))]
    elif code == rules.KEEP_GOING:
        picks = [_pick(by_skill, ctx, types=play, hardest_first=False)]
        not_done = [c for c in by_skill if c.id not in ctx.completed_ids]
        if not_done:
            picks = [_pick(not_done, ctx, types=play)]
    elif code == rules.REFRESH:
        picks = [_pick(by_skill, ctx, types=("game",)) or _pick(by_skill, ctx, types=play)]
    elif code == rules.LEVEL_UP:
        picks = [_pick(by_skill, ctx, types=play)]
    elif code == rules.INSUFFICIENT_DATA:
        picks = [_pick(by_skill, ctx, types=play) or _pick(by_category, ctx, types=play)]
    else:  # GOAL_FOCUS, EXPLORE_NEW, AGE_PATH: an easy first step in the category
        picks = [_pick(by_category, ctx, types=play)]
    if audience == PARENT and code in (rules.PRACTICE_MORE, rules.GOAL_FOCUS, rules.AGE_PATH):
        pool_home = by_skill if code == rules.PRACTICE_MORE else by_category
        picks.append(_pick(pool_home, ctx, types=("home_activity",)))
    return [p for p in picks if p is not None]


def _priority(need: Need, settings: RuleSettings) -> float:
    w = settings.weights
    score = (
        w["need"] * need.need
        + w["goal"] * need.goal_match
        + w["staleness"] * need.staleness
        + w["novelty"] * need.novelty
    )
    return round(score, 4)


def _evidence(need: Need, stats: dict[str, SkillStats], settings: RuleSettings) -> dict:
    """Snapshot of the figures behind a recommendation (FR-AI-08). No names."""
    evidence = {"window_days": settings.window_days, "reason_code": need.reason_code}
    if need.from_skill_id:
        evidence["from_skill_id"] = need.from_skill_id
    row = stats.get(need.evidence_skill_id) if need.evidence_skill_id else None
    if row is not None:
        evidence.update(
            n_attempts=row.n_attempts,
            n_items=row.n_items,
            accuracy=row.weighted_accuracy,
            first_try_rate=row.first_try_rate,
            hint_rate=row.hint_rate,
            days_practiced=row.days_practiced,
            days_since_last=row.days_since_last,
            trend=row.trend,
            level=row.level,
        )
    evidence["score"] = {
        "need": need.need,
        "goal_match": need.goal_match,
        "staleness": need.staleness,
        "novelty": need.novelty,
    }
    return evidence


def recommend(ctx: ChildContext, settings: RuleSettings, audience: str) -> list[Recommendation]:
    """Ranked recommendations for one audience, without explanations (see `explain`)."""
    stats = skill_stats(ctx.attempts, ctx.now, settings) if ctx.ai_enabled else {}
    needs = rules.evaluate(ctx, stats, settings)
    blocked = _recent_ids(ctx, settings) | set(ctx.feedback.dismissed) | set(ctx.feedback.done)
    lo, hi = ctx.age_range
    pool = [
        c
        for c in ctx.candidates
        if c.id not in blocked
        and c.skill_id in ctx.skills
        # Never outside the child's age range, even if the caller forgot to filter.
        and c.min_age_months <= hi
        and c.max_age_months >= lo
    ]
    if audience == CHILD:
        pool = [c for c in pool if c.type != "home_activity"]

    ranked: list[tuple[float, int, Need, Candidate]] = []
    for need in needs:
        priority = _priority(need, settings)
        for order, target in enumerate(_targets(need, pool, ctx, audience)):
            # Within one need, later picks (e.g. the home activity) rank a little lower.
            ranked.append((round(priority - 0.01 * order, 4), order, need, target))
    ranked.sort(key=lambda r: (-r[0], r[1], r[3].title, r[3].id))

    limit = settings.child_count if audience == CHILD else settings.parent_count
    chosen: list[Recommendation] = []
    used: set[str] = set()
    per_category: dict[str, int] = {}
    for priority, _order, need, target in ranked:
        if len(chosen) >= limit:
            break
        if target.id in used:
            continue
        # Variety across learning areas applies to what the child plays in the app; home
        # activities are a separate kind of suggestion with their own small limit.
        if target.type == "home_activity":
            bucket = "__home__"
            cap = MAX_HOME_ACTIVITIES
        else:
            bucket = ctx.skills[target.skill_id].category_code
            cap = settings.max_per_category
        if per_category.get(bucket, 0) >= cap:
            continue
        used.add(target.id)
        per_category[bucket] = per_category.get(bucket, 0) + 1
        skill_id = need.skill_id or target.skill_id
        chosen.append(
            Recommendation(
                audience=audience,
                rec_type=target.type,
                target_id=target.id,
                target_title=target.title,
                skill_id=skill_id,
                reason_code=need.reason_code,
                priority=priority,
                data_sufficiency=data_sufficiency(stats.get(need.evidence_skill_id), settings)
                if need.evidence_skill_id
                else "low",
                evidence=_evidence(need, stats, settings),
            )
        )
    return chosen
