"""Explanations from approved templates (doc 09, section 9.6 "Giải thích")."""

from __future__ import annotations

import string
from dataclasses import replace

from . import safety
from .schemas import ChildContext, Recommendation
from .settings import RuleSettings

# Variables a template may use. Values come only from the evidence and content titles.
VARIABLES = {
    "skill_name": "Tên kỹ năng được gợi ý",
    "from_skill_name": "Kỹ năng bé đã thành thạo (chỉ cho LEVEL_UP)",
    "category_name": "Tên lĩnh vực",
    "target_title": "Tên bài học / trò chơi / hoạt động",
    "n_attempts": "Số lượt đã luyện kỹ năng trong cửa sổ phân tích",
    "n_items": "Số câu đã làm",
    "window_days": "Số ngày của cửa sổ phân tích",
    "days_since_last": "Số ngày từ lần luyện gần nhất",
}

LIMITATION = (
    "Kết quả chỉ dựa trên hoạt động trong ứng dụng, không phải đánh giá toàn diện "
    "sự phát triển của bé."
)


def placeholders(template_text: str) -> set[str]:
    names = set()
    for _literal, name, _spec, _conv in string.Formatter().parse(template_text):
        if name is not None:
            names.add(name)
    return names


def validate_template(template_text: str, terms) -> list[str]:
    """Problems of a template; an approved template must have none."""
    problems = []
    try:
        names = placeholders(template_text)
    except ValueError:
        return ["Dấu ngoặc nhọn { } không đúng."]
    unknown = sorted(n for n in names if n not in VARIABLES)
    if unknown:
        problems.append("Biến không hợp lệ: " + ", ".join("{" + n + "}" for n in unknown))
    if any(not n for n in names):
        problems.append("Biến trống {}.")
    problems += [f"Có từ cấm: {t}" for t in safety.banned_terms_in(template_text, terms)]
    if len(template_text) > 600:
        problems.append("Mẫu câu quá dài (tối đa 600 ký tự).")
    return problems


def variables_for(rec: Recommendation, ctx: ChildContext) -> dict:
    skill = ctx.skills.get(rec.skill_id)
    values = {
        "skill_name": skill.name if skill else "",
        "category_name": skill.category_name if skill else "",
        "target_title": rec.target_title,
        "window_days": rec.evidence.get("window_days"),
    }
    from_skill = ctx.skills.get(rec.evidence.get("from_skill_id", ""))
    if from_skill:
        values["from_skill_name"] = from_skill.name
    for key in ("n_attempts", "n_items", "days_since_last"):
        if rec.evidence.get(key) is not None:
            values[key] = rec.evidence[key]
    return {k: v for k, v in values.items() if v not in (None, "")}


def fallback_text(rec: Recommendation) -> str:
    """Neutral sentence used when no approved template fits or a check fails."""
    return f"Gợi ý cho bé: {rec.target_title}."


def render(template_text: str, values: dict) -> str | None:
    try:
        return template_text.format(**values).strip()
    except (KeyError, IndexError, ValueError):
        return None  # the template needs a value this recommendation does not have


def explain(
    rec: Recommendation,
    ctx: ChildContext,
    templates: dict[tuple[str, str], str],
    settings: RuleSettings,
) -> Recommendation:
    """Fill the explanation from the approved template of (reason_code, audience)."""
    values = variables_for(rec, ctx)
    key = (rec.reason_code, rec.audience)
    template_text = templates.get(key)
    if template_text is not None:
        text = render(template_text, values)
        if text:
            allowed = {str(v) for v in values.values() if isinstance(v, int)}
            allowed |= set(safety.NUMBER.findall(template_text))
            allowed |= set(safety.NUMBER.findall(rec.target_title))
            allowed |= set(safety.NUMBER.findall(str(values.get("skill_name", ""))))
            allowed |= set(safety.NUMBER.findall(str(values.get("from_skill_name", ""))))
            allowed |= set(safety.NUMBER.findall(str(values.get("category_name", ""))))
            if not safety.check(text, settings.banned_terms, allowed):
                return replace(
                    rec, explanation=text, explanation_source="template", template_key=key
                )
    text = fallback_text(rec)
    if safety.banned_terms_in(text, settings.banned_terms):
        text = "Gợi ý cho bé một hoạt động mới."
    return replace(rec, explanation=text, explanation_source="fallback", template_key=None)


def explain_all(recs, ctx, templates, settings) -> list[Recommendation]:
    return [explain(r, ctx, templates, settings) for r in recs]
