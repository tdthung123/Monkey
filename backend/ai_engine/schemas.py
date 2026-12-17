"""Plain input/output records of the engine (no names or other personal data)."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime


@dataclass(frozen=True)
class ItemOutcome:
    skill_id: str
    correct: bool
    tries: int
    hint_used: bool
    assessable: bool = True


@dataclass(frozen=True)
class Attempt:
    """One completed lesson/game attempt (abandoned attempts are not analysed)."""

    at: datetime
    content_type: str  # "lesson" | "game"
    content_id: str
    items: tuple[ItemOutcome, ...]


@dataclass(frozen=True)
class SkillInfo:
    id: str
    code: str
    name: str
    category_code: str
    category_name: str
    sort_order: int
    assessable: bool = True


@dataclass(frozen=True)
class Candidate:
    """Published, age-appropriate content the engine may recommend."""

    id: str
    type: str  # "lesson" | "game" | "home_activity"
    title: str
    skill_id: str
    difficulty: int = 1
    min_age_months: int = 0
    max_age_months: int = 999


@dataclass(frozen=True)
class Feedback:
    """What the parent did with earlier recommendations (FR-AI-10)."""

    dismissed: frozenset[str] = frozenset()  # content ids hidden recently
    done: frozenset[str] = frozenset()  # content ids marked done recently


@dataclass(frozen=True)
class ChildContext:
    now: datetime
    ai_enabled: bool  # parent consent "ai_analysis" for this child (FR-AI-11)
    skills: dict[str, SkillInfo]
    candidates: tuple[Candidate, ...]  # published content (age is checked again here)
    age_range: tuple[int, int] = (0, 999)  # months the child may be offered
    attempts: tuple[Attempt, ...] = ()  # window of `window_days`, completed only
    completed_ids: frozenset[str] = frozenset()  # content completed at any time
    goal_categories: tuple[str, ...] = ()  # category codes, parent priority order
    feedback: Feedback = field(default_factory=Feedback)


@dataclass(frozen=True)
class SkillStats:
    skill_id: str
    n_attempts: int
    n_items: int
    weighted_accuracy: float | None
    first_try_rate: float
    hint_rate: float
    days_practiced: int
    days_since_last: int | None
    trend: float | None  # accuracy of the recent half minus the older half
    level: str  # insufficient | exploring | progressing | mastered


@dataclass(frozen=True)
class Need:
    """A reason to recommend something, before content is chosen."""

    reason_code: str
    skill_id: str | None
    category_code: str
    need: float  # 0..1, how much practice helps
    goal_match: float  # 0..1
    staleness: float  # 0..1
    novelty: float  # 0..1
    # The skill whose figures led to this need when it differs from `skill_id`
    # (LEVEL_UP: mastered skill -> next skill).
    from_skill_id: str | None = None

    @property
    def evidence_skill_id(self) -> str | None:
        return self.from_skill_id or self.skill_id


@dataclass(frozen=True)
class Recommendation:
    audience: str  # "child" | "parent"
    rec_type: str  # "lesson" | "game" | "home_activity"
    target_id: str
    target_title: str
    skill_id: str
    reason_code: str
    priority: float
    data_sufficiency: str  # low | medium | high
    evidence: dict
    explanation: str = ""
    explanation_source: str = "template"  # template | fallback
    template_key: tuple[str, str] | None = None  # (reason_code, audience) used
