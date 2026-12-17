"""Reasons to recommend something (doc 09, section 9.6 "Quy tắc mẫu")."""

from __future__ import annotations

from .analyzer import EXPLORING, INSUFFICIENT, MASTERED, PROGRESSING
from .schemas import ChildContext, Need, SkillStats
from .settings import RuleSettings

PRACTICE_MORE = "PRACTICE_MORE"
KEEP_GOING = "KEEP_GOING"
LEVEL_UP = "LEVEL_UP"
REFRESH = "REFRESH"
GOAL_FOCUS = "GOAL_FOCUS"
EXPLORE_NEW = "EXPLORE_NEW"
INSUFFICIENT_DATA = "INSUFFICIENT_DATA"
# Added to the design: the age-based default path used when the parent has not turned
# on AI analysis for the child (FR-AI-11). It uses no learning data at all.
AGE_PATH = "AGE_PATH"

REASON_CODES = (
    PRACTICE_MORE,
    KEEP_GOING,
    LEVEL_UP,
    REFRESH,
    GOAL_FOCUS,
    EXPLORE_NEW,
    INSUFFICIENT_DATA,
    AGE_PATH,
)


def _goal_match(ctx: ChildContext, category_code: str) -> float:
    if category_code not in ctx.goal_categories:
        return 0.0
    # First goal 1.0, then slightly less for lower priorities.
    return round(1.0 - 0.1 * ctx.goal_categories.index(category_code), 2)


def _staleness(stats: SkillStats, settings: RuleSettings) -> float:
    if stats.days_since_last is None:
        return 0.0
    return round(min(stats.days_since_last / settings.refresh_after_days, 1.0), 4)


def next_skill_id(ctx: ChildContext, skill_id: str, stats: dict[str, SkillStats]) -> str | None:
    """The next skill of the same category (by curriculum order) not yet mastered and
    with content the child can be offered."""
    current = ctx.skills[skill_id]
    with_content = {c.skill_id for c in ctx.candidates if c.type != "home_activity"}
    following = sorted(
        (
            s
            for s in ctx.skills.values()
            if s.category_code == current.category_code
            and s.sort_order > current.sort_order
            and s.id in with_content
            and (s.id not in stats or stats[s.id].level != MASTERED)
        ),
        key=lambda s: (s.sort_order, s.code),
    )
    return following[0].id if following else None


def evaluate(ctx: ChildContext, stats: dict[str, SkillStats], settings: RuleSettings) -> list[Need]:
    """Every need found for the child, unranked. Without AI consent only AGE_PATH."""
    categories_with_content = {
        ctx.skills[c.skill_id].category_code for c in ctx.candidates if c.skill_id in ctx.skills
    }
    if not ctx.ai_enabled:
        return [
            Need(AGE_PATH, None, code, need=0.5, goal_match=0.0, staleness=0.0, novelty=1.0)
            for code in sorted(categories_with_content)
        ]

    needs: list[Need] = []
    practised_categories: dict[str, int] = {}
    for skill_id, row in stats.items():
        skill = ctx.skills.get(skill_id)
        if skill is None:
            continue
        practised_categories[skill.category_code] = (
            practised_categories.get(skill.category_code, 0) + row.n_attempts
        )
        goal = _goal_match(ctx, skill.category_code)
        stale = _staleness(row, settings)
        if row.level == INSUFFICIENT:
            needs.append(
                Need(INSUFFICIENT_DATA, skill_id, skill.category_code, 0.5, goal, stale, 0.5)
            )
        elif row.level == EXPLORING:
            needs.append(Need(PRACTICE_MORE, skill_id, skill.category_code, 1.0, goal, stale, 0.0))
        elif stale and row.days_since_last > settings.refresh_after_days:
            needs.append(Need(REFRESH, skill_id, skill.category_code, 0.5, goal, 1.0, 0.0))
        elif row.level == PROGRESSING:
            needs.append(Need(KEEP_GOING, skill_id, skill.category_code, 0.6, goal, stale, 0.0))
        elif row.level == MASTERED:
            target = next_skill_id(ctx, skill_id, stats)
            if target is not None:
                needs.append(
                    Need(LEVEL_UP, target, skill.category_code, 0.4, goal, 0.0, 1.0, skill_id)
                )

    for code in sorted(categories_with_content):
        practised = practised_categories.get(code, 0)
        goal = _goal_match(ctx, code)
        if goal and practised < settings.min_attempts:
            needs.append(
                Need(GOAL_FOCUS, None, code, 0.7, goal, 0.0, 1.0 if not practised else 0.5)
            )
        elif not practised:
            needs.append(Need(EXPLORE_NEW, None, code, 0.3, 0.0, 0.0, 1.0))
    return needs
