"""JSON shapes of recommendations (doc 10, GET /children/{id}/recommendations)."""

from ai_engine.explanation import LIMITATION
from apps.core.i18n import localized
from apps.learning import presenters as content

from .models import RecType

# Only these figures are shown to parents; the full evidence stays for audits.
PUBLIC_EVIDENCE = ("n_attempts", "n_items", "window_days", "days_practiced", "days_since_last")


def target_data(rec) -> dict | None:
    if rec.rec_type == RecType.LESSON and rec.lesson:
        return content.lesson_card(rec.lesson)
    if rec.rec_type == RecType.GAME and rec.game:
        return content.game_card(rec.game)
    if rec.rec_type == RecType.HOME_ACTIVITY and rec.home_activity:
        return {
            "type": "home_activity",
            **content.home_activity_data(rec.home_activity, full=False),
        }
    return None  # the content was removed after the analysis


def recommendation_data(rec) -> dict | None:
    target = target_data(rec)
    if target is None:
        return None
    skill = rec.skill
    return {
        "id": str(rec.pk),
        "rec_type": rec.rec_type,
        "target": target,
        "skill": {
            "code": skill.code,
            "name": localized(skill, "name"),
            "category_code": skill.category.code,
        }
        if skill
        else None,
        "reason_code": rec.reason_code,
        "explanation": rec.explanation,
        "data_sufficiency": rec.data_sufficiency,
        "evidence": {k: rec.evidence[k] for k in PUBLIC_EVIDENCE if k in rec.evidence},
        "status": rec.status,
        "created_at": rec.created_at,
    }


def recommendations_payload(recs, *, ai_enabled: bool, window_days: int) -> dict:
    results = [d for d in (recommendation_data(r) for r in recs) if d is not None]
    cover_ids = [r["target"].get("cover_image_id") for r in results]
    return {
        "generated_at": max((r.created_at for r in recs), default=None),
        "data_window_days": window_days,
        "ai_enabled": ai_enabled,
        "limitations": LIMITATION,
        "results": results,
        "media": content.media_map([c for c in cover_ids if c]),
    }
