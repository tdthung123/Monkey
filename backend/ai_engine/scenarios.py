"""Fixed scenarios with expected results (doc 09: "Kiểm thử AI"). Used by the test suite
and by the admin "Chạy thử" screen to check settings and templates before using them."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta

from . import rules
from .analyzer import INSUFFICIENT
from .explanation import LIMITATION  # noqa: F401  (re-exported for callers)
from .safety import banned_terms_in
from .schemas import Attempt, Candidate, ChildContext, Feedback, ItemOutcome, SkillInfo

NOW = datetime(2026, 12, 15, 9, 0, tzinfo=UTC)

SKILLS = {
    s.id: s
    for s in (
        SkillInfo("s-count5", "math_count_1_5", "Đếm số đến 5", "math", "Toán", 1),
        SkillInfo("s-count10", "math_count_6_10", "Đếm số đến 10", "math", "Toán", 2),
        SkillInfo("s-shapes", "math_shapes", "Nhận biết hình", "math", "Toán", 3),
        SkillInfo("s-letters", "lang_letters", "Làm quen chữ cái", "language", "Ngôn ngữ", 1),
        SkillInfo("s-colors", "sci_colors", "Nhận biết màu sắc", "science", "Khám phá", 1),
    )
}


def _c(cid, ctype, title, skill, difficulty=1, lo=36, hi=84):
    return Candidate(cid, ctype, title, skill, difficulty, lo, hi)


CANDIDATES = (
    _c("l-count5-a", "lesson", "Đếm quả táo", "s-count5", 1),
    _c("l-count5-b", "lesson", "Đếm ngón tay", "s-count5", 2),
    _c("g-count5", "game", "Đếm trái cây", "s-count5", 1),
    _c("h-count5", "home_activity", "Đếm đồ chơi trong nhà", "s-count5"),
    _c("l-count10", "lesson", "Đếm đến 10", "s-count10", 1),
    _c("g-count10", "game", "Xếp hàng số", "s-count10", 2),
    _c("l-shapes", "lesson", "Hình tròn hình vuông", "s-shapes", 1),
    _c("l-letters", "lesson", "Chữ A Ă Â", "s-letters", 1),
    _c("g-letters", "game", "Ghép chữ", "s-letters", 1),
    _c("h-letters", "home_activity", "Tìm chữ trên bao bì", "s-letters"),
    _c("l-colors", "lesson", "Màu của quả", "s-colors", 1),
    _c("g-colors", "game", "Tô màu đúng", "s-colors", 1),
    # Only for 5–6 year olds: must never be offered to the 4–5 year old below.
    _c("l-letters-old", "lesson", "Ghép vần", "s-letters", 3, lo=60, hi=84),
)

AGE_4_5 = (48, 59)


def attempt(days_ago, content_id, skill_id, correct, total, *, ctype="lesson", hints=0, tries=1):
    items = []
    for i in range(total):
        ok = i < correct
        items.append(
            ItemOutcome(skill_id, ok, tries if ok else 2, hint_used=i < hints, assessable=True)
        )
    return Attempt(NOW - timedelta(days=days_ago), ctype, content_id, tuple(items))


def context(attempts=(), *, ai=True, goals=(), completed=(), feedback=None, age=AGE_4_5):
    return ChildContext(
        now=NOW,
        ai_enabled=ai,
        skills=SKILLS,
        candidates=CANDIDATES,
        age_range=age,
        attempts=tuple(attempts),
        completed_ids=frozenset(completed),
        goal_categories=tuple(goals),
        feedback=feedback or Feedback(),
    )


@dataclass
class Scenario:
    key: str
    title: str
    ctx: ChildContext
    expect_reasons: tuple[str, ...] = ()  # each must appear in the parent list
    expect_first: str | None = None  # reason code of the top parent recommendation
    expect_absent: tuple[str, ...] = ()  # content ids that must not be recommended
    expect_targets: tuple[str, ...] = ()  # content ids that must be recommended (parent)
    notes: list[str] = field(default_factory=list)


def _struggling():
    # 4 attempts, 20 answers, 8 correct: accuracy 0.4 -> "exploring".
    return [attempt(d, "l-count5-a", "s-count5", 2, 5) for d in (1, 3, 5, 8)]


def _mastered():
    return [attempt(d, "g-count5", "s-count5", 5, 5, ctype="game") for d in (2, 4, 6, 9)]


SCENARIOS = (
    Scenario(
        "new_child",
        "Bé mới, chưa có lượt học nào",
        context(),
        expect_reasons=(rules.EXPLORE_NEW,),
        expect_absent=("l-letters-old",),
    ),
    Scenario(
        "little_data",
        "Bé mới học 2 lượt (dưới ngưỡng dữ liệu)",
        context(
            [attempt(1, "l-count5-a", "s-count5", 3, 3), attempt(2, "g-count5", "s-count5", 2, 3)]
        ),
        expect_reasons=(rules.INSUFFICIENT_DATA,),
    ),
    Scenario(
        "struggling",
        "Bé đang làm quen với một kỹ năng (đúng 40%)",
        context(_struggling()),
        expect_first=rules.PRACTICE_MORE,
        expect_targets=("g-count5", "h-count5"),
    ),
    Scenario(
        "mastered",
        "Bé đã thành thạo Đếm số đến 5",
        context(_mastered()),
        expect_reasons=(rules.LEVEL_UP,),
        expect_targets=("l-count10",),
    ),
    Scenario(
        "stale",
        "Bé tiến bộ nhưng 20 ngày chưa luyện lại",
        context([attempt(d, "l-count5-a", "s-count5", 4, 5) for d in (20, 22, 25)]),
        expect_reasons=(rules.REFRESH,),
    ),
    Scenario(
        "goal",
        "Phụ huynh ưu tiên Ngôn ngữ, bé chưa học lĩnh vực này",
        context(_mastered(), goals=("language",)),
        expect_first=rules.GOAL_FOCUS,
    ),
    Scenario(
        "ai_off",
        "Phụ huynh chưa bật phân tích AI cho bé",
        context(_struggling(), ai=False),
        expect_reasons=(rules.AGE_PATH,),
    ),
    Scenario(
        "recent_and_hidden",
        "Bài vừa học trong 24 giờ và bài phụ huynh đã ẩn không được gợi ý lại",
        context(
            _struggling() + [attempt(0, "g-count5", "s-count5", 1, 5, ctype="game")],
            feedback=Feedback(dismissed=frozenset({"h-count5"})),
        ),
        expect_absent=("g-count5", "h-count5", "l-letters-old"),
    ),
)


CAPABILITY_WORDS = ("làm quen với kỹ năng", "tiến bộ", "làm tốt", "thành thạo")


def check(scenario: Scenario, result: dict, settings) -> list[str]:
    """Problems in a result; an empty list means the scenario passes."""
    problems = []
    parent, child = result["parent"], result["child"]
    reasons = [r.reason_code for r in parent]
    ids = [r.target_id for r in parent] + [r.target_id for r in child]
    if not parent or not child:
        problems.append("Không có đề xuất.")
    for code in scenario.expect_reasons:
        if code not in reasons:
            problems.append(f"Thiếu lý do {code}.")
    if scenario.expect_first and (not reasons or reasons[0] != scenario.expect_first):
        problems.append(f"Đề xuất đầu tiên phải là {scenario.expect_first}.")
    for cid in scenario.expect_absent:
        if cid in ids:
            problems.append(f"Không được gợi ý {cid}.")
    for cid in scenario.expect_targets:
        if cid not in [r.target_id for r in parent]:
            problems.append(f"Thiếu gợi ý {cid}.")
    # Rules that hold for every scenario.
    lo, hi = scenario.ctx.age_range
    by_id = {c.id: c for c in scenario.ctx.candidates}
    for rec in parent + child:
        target = by_id[rec.target_id]
        if target.min_age_months > hi or target.max_age_months < lo:
            problems.append(f"Gợi ý sai tuổi: {rec.target_id}.")
        if banned_terms_in(rec.explanation, settings.banned_terms):
            problems.append(f"Có từ cấm trong lời giải thích của {rec.target_id}.")
        level = rec.evidence.get("level")
        if (level in (None, INSUFFICIENT)) and any(w in rec.explanation for w in CAPABILITY_WORDS):
            problems.append(f"Nhận xét năng lực khi chưa đủ dữ liệu ({rec.target_id}).")
        if not scenario.ctx.ai_enabled and "n_items" in rec.evidence:
            problems.append("Dùng dữ liệu học tập khi chưa bật phân tích AI.")
    if any(r.rec_type == "home_activity" for r in child):
        problems.append("Màn hình của bé không được có hoạt động tại nhà.")
    if len(child) > settings.child_count or len(parent) > settings.parent_count:
        problems.append("Quá số đề xuất cho phép.")
    categories = {}
    for rec in [r for r in parent if r.rec_type != "home_activity"]:
        cat = scenario.ctx.skills[by_id[rec.target_id].skill_id].category_code
        categories[cat] = categories.get(cat, 0) + 1
    if any(n > settings.max_per_category for n in categories.values()):
        problems.append("Quá nhiều đề xuất cùng một lĩnh vực.")
    return problems
