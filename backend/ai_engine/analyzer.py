"""Per-skill figures over the analysis window (doc 09, section 9.6; FR-AI-02/03)."""

from __future__ import annotations

import math
from collections import defaultdict
from datetime import datetime, timedelta, tzinfo

from .schemas import Attempt, SkillStats
from .settings import RuleSettings

INSUFFICIENT = "insufficient"
EXPLORING = "exploring"
PROGRESSING = "progressing"
MASTERED = "mastered"


def classify(
    *,
    attempts: int,
    items: int,
    accuracy: float | None,
    first_try_rate: float,
    days: int,
    settings: RuleSettings,
) -> str:
    """Level of one skill. Below the data threshold nothing is concluded (BR-06)."""
    if attempts < settings.min_attempts or items < settings.min_items or accuracy is None:
        return INSUFFICIENT
    if accuracy < settings.exploring_below:
        return EXPLORING
    if (
        accuracy >= settings.mastery_threshold
        and first_try_rate >= settings.mastery_first_try_rate
        and days >= settings.mastery_min_days
    ):
        return MASTERED
    return PROGRESSING


def _accuracy(rows) -> float | None:
    return (sum(1 for r in rows if r) / len(rows)) if rows else None


def skill_stats(
    attempts: tuple[Attempt, ...] | list[Attempt],
    now: datetime,
    settings: RuleSettings,
    tz: tzinfo | None = None,
) -> dict[str, SkillStats]:
    """Figures for every assessable skill practised inside the window."""
    window_start = now - timedelta(days=settings.window_days)
    half = now - timedelta(days=settings.window_days / 2)
    acc = defaultdict(
        lambda: {
            "attempts": 0,
            "items": 0,
            "first_try": 0,
            "hints": 0,
            "w_sum": 0.0,
            "w_correct": 0.0,
            "days": set(),
            "last": None,
            "older": [],
            "recent": [],
        }
    )
    for attempt in attempts:
        if attempt.at < window_start or attempt.at > now:
            continue
        local_day = (attempt.at.astimezone(tz) if tz else attempt.at).date()
        age_days = max((now - attempt.at).total_seconds() / 86400, 0)
        weight = math.pow(0.5, age_days / settings.half_life_days)
        seen = set()
        for item in attempt.items:
            if not item.assessable:
                continue
            row = acc[item.skill_id]
            if item.skill_id not in seen:
                seen.add(item.skill_id)
                row["attempts"] += 1
                row["days"].add(local_day)
                if row["last"] is None or attempt.at > row["last"]:
                    row["last"] = attempt.at
            row["items"] += 1
            row["w_sum"] += weight
            row["hints"] += 1 if item.hint_used else 0
            if item.correct:
                row["w_correct"] += weight
                if item.tries == 1 and not item.hint_used:
                    row["first_try"] += 1
            (row["recent"] if attempt.at >= half else row["older"]).append(item.correct)
    stats = {}
    for skill_id, row in acc.items():
        accuracy = (row["w_correct"] / row["w_sum"]) if row["w_sum"] else None
        first_try_rate = row["first_try"] / row["items"] if row["items"] else 0.0
        older, recent = _accuracy(row["older"]), _accuracy(row["recent"])
        # A trend needs a few answers on both sides, otherwise it is noise.
        trend = (
            round(recent - older, 4) if len(row["older"]) >= 3 and len(row["recent"]) >= 3 else None
        )
        stats[skill_id] = SkillStats(
            skill_id=skill_id,
            n_attempts=row["attempts"],
            n_items=row["items"],
            weighted_accuracy=round(accuracy, 4) if accuracy is not None else None,
            first_try_rate=round(first_try_rate, 4),
            hint_rate=round(row["hints"] / row["items"], 4) if row["items"] else 0.0,
            days_practiced=len(row["days"]),
            days_since_last=(now - row["last"]).days if row["last"] else None,
            trend=trend,
            level=classify(
                attempts=row["attempts"],
                items=row["items"],
                accuracy=accuracy,
                first_try_rate=first_try_rate,
                days=len(row["days"]),
                settings=settings,
            ),
        )
    return stats


def data_sufficiency(stats: SkillStats | None, settings: RuleSettings) -> str:
    """low = below the threshold; high = at least twice the threshold."""
    if stats is None or stats.level == INSUFFICIENT:
        return "low"
    if stats.n_attempts >= 2 * settings.min_attempts and stats.n_items >= 2 * settings.min_items:
        return "high"
    return "medium"
