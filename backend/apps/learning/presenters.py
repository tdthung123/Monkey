"""Build child-facing JSON for content: localized text + resolved media URLs.

Configs reference media by id; every referenced file is returned once in a `media`
map ({id: {kind, url, alt_text, mime_type}}) so the client can preload it.
"""

from apps.core.i18n import localized

from .interactions import collect_media_ids
from .media import media_url
from .models import MediaAsset


def asset_data(asset) -> dict | None:
    if asset is None:
        return None
    return {
        "kind": asset.kind,
        "url": media_url(asset),
        "mime_type": asset.mime_type,
        "alt_text": asset.alt_text,
        "duration_ms": asset.duration_ms,
    }


def media_map(ids) -> dict:
    ids = {str(i) for i in ids if i}
    if not ids:
        return {}
    return {str(asset.pk): asset_data(asset) for asset in MediaAsset.objects.filter(pk__in=ids)}


def _id(value):
    return str(value) if value else None


def category_card(category) -> dict:
    return {
        "code": category.code,
        "name": localized(category, "name"),
        "description": localized(category, "description"),
        "icon_key": category.icon_key,
        "color_token": category.color_token,
    }


def skill_ref(skill) -> dict:
    return {"code": skill.code, "name": localized(skill, "name")}


def curriculum_source(source) -> dict:
    return {
        "code": source.code,
        "title": source.title,
        "document_number": source.document_number,
        "issuer": source.issuer,
        "issued_on": source.issued_on.isoformat(),
        "status": source.status,
        "url": source.url,
        "accessed_on": source.accessed_on.isoformat(),
        "notes": source.notes,
        "items": [
            {
                "code": item.code,
                "domain": item.domain,
                "domain_name": item.get_domain_display(),
                "section_ref": item.section_ref,
                "title": item.title,
                # Our paraphrase, not the document's wording.
                "summary": item.summary,
                "min_age_months": item.min_age_months,
                "max_age_months": item.max_age_months,
                "skills": [
                    {**skill_ref(skill), "category": skill.category.code}
                    for skill in item.skills.all()
                ],
            }
            for item in source.items.all()
        ],
    }


def _content_card(obj, kind: str) -> dict:
    return {
        "type": kind,
        "id": str(obj.pk),
        "title": localized(obj, "title"),
        "description": localized(obj, "description"),
        "skill": skill_ref(obj.skill),
        "cover_image_id": _id(obj.cover_image_id),
        "min_age_months": obj.min_age_months,
        "max_age_months": obj.max_age_months,
    }


def lesson_card(lesson) -> dict:
    return {**_content_card(lesson, "lesson"), "difficulty": lesson.difficulty}


def game_card(game) -> dict:
    return {**_content_card(game, "game"), "game_type": game.game_type}


def lesson_detail(lesson) -> dict:
    activities = []
    referenced = {lesson.cover_image_id, lesson.instruction_audio_id}
    for content in lesson.contents.all():
        activities.append(
            {
                "id": str(content.pk),
                "position": content.position,
                "interaction_type": content.interaction_type,
                "skill_code": content.skill.code if content.skill_id else lesson.skill.code,
                "prompt_text": localized(content, "prompt_text"),
                "prompt_audio_id": _id(content.prompt_audio_id),
                # Answers are included on purpose (doc 10 note #38): instant feedback
                # offline; the server re-grades every submitted attempt.
                "config": content.config,
            }
        )
        referenced.add(content.prompt_audio_id)
        referenced |= collect_media_ids(content.config)
    return {
        **lesson_card(lesson),
        "instruction_text": localized(lesson, "instruction_text"),
        "instruction_audio_id": _id(lesson.instruction_audio_id),
        "activities": activities,
        "media": media_map(referenced),
    }


def game_detail(game) -> dict:
    referenced = {game.cover_image_id, game.instruction_audio_id}
    levels = []
    for level in game.levels.all():
        levels.append(
            {
                "id": str(level.pk),
                "level_number": level.level_number,
                "difficulty": level.difficulty,
                "items_count": level.items_count,
                "config": level.config,
            }
        )
        referenced |= collect_media_ids(level.config)
    return {
        **game_card(game),
        "interaction_type": game.interaction_type,
        "instruction_text": localized(game, "instruction_text"),
        "instruction_audio_id": _id(game.instruction_audio_id),
        "levels": levels,
        "media": media_map(referenced),
    }


def home_activity_data(activity, *, full: bool) -> dict:
    data = {
        "id": str(activity.pk),
        "title": localized(activity, "title"),
        "description": localized(activity, "description"),
        "skill": skill_ref(activity.skill),
        "category_code": activity.skill.category.code,
        "duration_minutes": activity.duration_minutes,
        "min_age_months": activity.min_age_months,
        "max_age_months": activity.max_age_months,
        "image": asset_data(activity.image),  # select_related("image") by the selector
    }
    if full:
        translations = (activity.translations or {}).get(_lang(), {})
        data.update(
            {
                "steps": translations.get("steps") or activity.steps,
                "materials": translations.get("materials") or activity.materials,
                "safety_note": localized(activity, "safety_note"),
            }
        )
    return data


def _lang():
    from apps.core.i18n import current_language

    return current_language()
