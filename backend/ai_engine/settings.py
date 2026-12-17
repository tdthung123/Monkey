"""Rule settings: defaults of doc 09, section 9.6, overridable by admins (FR-ADM-06)."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field, fields, replace

# Wording that must never reach parents or children (FR-AI-06, BR-06). Admins can
# extend the list; these defaults cannot be removed (see `validate_value`).
DEFAULT_BANNED_TERMS = (
    "chậm phát triển",
    "chậm hiểu",
    "kém",
    "yếu kém",
    "dốt",
    "ngu",
    "rối loạn",
    "bất thường",
    "khuyết tật",
    "tự kỷ",
    "tăng động",
    "thiểu năng",
    "có vấn đề",
    "tụt hậu",
    "thua kém",
    "không bình thường",
    "chẩn đoán",
)


@dataclass(frozen=True)
class RuleSettings:
    window_days: int = 30
    half_life_days: int = 14
    min_attempts: int = 3
    min_items: int = 10
    exploring_below: float = 0.6
    mastery_threshold: float = 0.85
    mastery_first_try_rate: float = 0.75
    mastery_min_days: int = 2
    refresh_after_days: int = 14
    recent_exclude_hours: int = 24
    max_per_category: int = 2
    child_count: int = 3
    parent_count: int = 5
    weights: dict = field(
        default_factory=lambda: {"need": 0.4, "goal": 0.2, "staleness": 0.2, "novelty": 0.2}
    )
    banned_terms: tuple[str, ...] = DEFAULT_BANNED_TERMS

    def as_dict(self) -> dict:
        data = asdict(self)
        data["banned_terms"] = list(self.banned_terms)
        return data


KEYS = tuple(f.name for f in fields(RuleSettings))


def _number(value, *, lo, hi, integer):
    if isinstance(value, bool) or not isinstance(value, int | float):
        raise ValueError("Phải là số.")
    if integer and int(value) != value:
        raise ValueError("Phải là số nguyên.")
    if not lo <= value <= hi:
        raise ValueError(f"Phải trong khoảng {lo}–{hi}.")
    return int(value) if integer else float(value)


_LIMITS = {
    "window_days": (7, 90, True),
    "half_life_days": (1, 60, True),
    "min_attempts": (1, 20, True),
    "min_items": (1, 100, True),
    "exploring_below": (0.1, 0.9, False),
    "mastery_threshold": (0.5, 1.0, False),
    "mastery_first_try_rate": (0.0, 1.0, False),
    "mastery_min_days": (1, 14, True),
    "refresh_after_days": (3, 60, True),
    "recent_exclude_hours": (0, 168, True),
    "max_per_category": (1, 5, True),
    "child_count": (1, 5, True),
    "parent_count": (1, 10, True),
}


def validate_value(key: str, value):
    """Check one setting; returns the normalised value or raises ValueError."""
    if key not in KEYS:
        raise ValueError("Khóa cấu hình không tồn tại.")
    if key in _LIMITS:
        lo, hi, integer = _LIMITS[key]
        return _number(value, lo=lo, hi=hi, integer=integer)
    if key == "weights":
        if not isinstance(value, dict) or set(value) != {"need", "goal", "staleness", "novelty"}:
            raise ValueError("Cần đủ 4 trọng số: need, goal, staleness, novelty.")
        clean = {k: _number(v, lo=0.0, hi=1.0, integer=False) for k, v in value.items()}
        if abs(sum(clean.values()) - 1.0) > 0.001:
            raise ValueError("Tổng các trọng số phải bằng 1.")
        return clean
    if key == "banned_terms":
        if not isinstance(value, list) or not all(isinstance(t, str) for t in value):
            raise ValueError("Cần một danh sách từ/cụm từ.")
        terms = []
        for term in value:
            term = " ".join(term.split()).lower()
            if term and term not in terms:
                terms.append(term)
        missing = [t for t in DEFAULT_BANNED_TERMS if t not in terms]
        if missing:
            raise ValueError("Không được bỏ các từ cấm mặc định: " + ", ".join(missing))
        return terms
    raise ValueError("Khóa cấu hình không tồn tại.")  # pragma: no cover


def check_consistency(settings: RuleSettings) -> None:
    if settings.exploring_below >= settings.mastery_threshold:
        raise ValueError("Ngưỡng 'đang làm quen' phải nhỏ hơn ngưỡng 'thành thạo'.")


def from_values(values: dict) -> RuleSettings:
    """Build settings from stored values; unknown keys are ignored."""
    clean = {}
    for key, value in values.items():
        if key in KEYS:
            clean[key] = tuple(value) if key == "banned_terms" else value
    settings = replace(RuleSettings(), **clean)
    check_consistency(settings)
    return settings
