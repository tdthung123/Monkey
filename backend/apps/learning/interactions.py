"""JSON Schemas and semantic checks for the 8 shared interaction types (doc 08, 11).

Each activity `config` is validated in two steps:
1. structure, with JSON Schema (draft 2020-12);
2. cross-field rules JSON Schema cannot express (answers reference existing options...).

Media are referenced by id under keys like `image_id`, `object_image_id`, `image_a_id`,
`prompt_audio_id` (see MEDIA_KEY), so the API can resolve every referenced file.
"""

import re
from collections.abc import Iterable

from django.core.exceptions import ValidationError
from jsonschema import Draft202012Validator

from .models import InteractionType

_ID = {"type": "string", "pattern": "^[A-Za-z0-9_-]{1,40}$"}
_MEDIA_ID = {
    "type": "string",
    "pattern": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
}
_TEXT = {"type": "string", "minLength": 1, "maxLength": 120}

# A visual "card": an image and/or a short text, optionally with audio.
_CARD = {
    "type": "object",
    "properties": {"image_id": _MEDIA_ID, "text": _TEXT, "audio_id": _MEDIA_ID},
    "anyOf": [{"required": ["image_id"]}, {"required": ["text"]}],
    "additionalProperties": False,
}
_OPTION = {
    "type": "object",
    "properties": {"id": _ID, "image_id": _MEDIA_ID, "text": _TEXT, "audio_id": _MEDIA_ID},
    "required": ["id"],
    "anyOf": [{"required": ["image_id"]}, {"required": ["text"]}],
    "additionalProperties": False,
}

SCHEMAS: dict[str, dict] = {
    InteractionType.CHOOSE_CORRECT: {
        "type": "object",
        "properties": {
            "question_image_id": _MEDIA_ID,
            "options": {"type": "array", "items": _OPTION, "minItems": 2, "maxItems": 6},
            "correct": {"type": "array", "items": _ID, "minItems": 1, "maxItems": 5},
        },
        "required": ["options", "correct"],
        "additionalProperties": False,
    },
    InteractionType.LISTEN_CHOOSE: {
        "type": "object",
        "properties": {
            "prompt_audio_id": _MEDIA_ID,
            "options": {"type": "array", "items": _OPTION, "minItems": 2, "maxItems": 6},
            "correct": {"type": "array", "items": _ID, "minItems": 1, "maxItems": 1},
        },
        "required": ["prompt_audio_id", "options", "correct"],
        "additionalProperties": False,
    },
    InteractionType.DRAG_MATCH: {
        "type": "object",
        "properties": {
            "pairs": {
                "type": "array",
                "minItems": 2,
                "maxItems": 6,
                "items": {
                    "type": "object",
                    "properties": {"id": _ID, "left": _CARD, "right": _CARD},
                    "required": ["id", "left", "right"],
                    "additionalProperties": False,
                },
            }
        },
        "required": ["pairs"],
        "additionalProperties": False,
    },
    InteractionType.COUNTING: {
        "type": "object",
        "properties": {
            "object_image_id": _MEDIA_ID,
            "count": {"type": "integer", "minimum": 1, "maximum": 20},
            "options": {
                "type": "array",
                "items": {"type": "integer", "minimum": 0, "maximum": 20},
                "minItems": 2,
                "maxItems": 5,
                "uniqueItems": True,
            },
        },
        "required": ["object_image_id", "count", "options"],
        "additionalProperties": False,
    },
    InteractionType.SORTING: {
        "type": "object",
        "properties": {
            "groups": {
                "type": "array",
                "minItems": 2,
                "maxItems": 4,
                "items": {
                    "type": "object",
                    "properties": {"id": _ID, "label": _TEXT, "image_id": _MEDIA_ID},
                    "required": ["id"],
                    "anyOf": [{"required": ["label"]}, {"required": ["image_id"]}],
                    "additionalProperties": False,
                },
            },
            "items": {
                "type": "array",
                "minItems": 2,
                "maxItems": 12,
                "items": {
                    "type": "object",
                    "properties": {
                        "id": _ID,
                        "image_id": _MEDIA_ID,
                        "text": _TEXT,
                        "group": _ID,
                    },
                    "required": ["id", "group"],
                    "anyOf": [{"required": ["image_id"]}, {"required": ["text"]}],
                    "additionalProperties": False,
                },
            },
        },
        "required": ["groups", "items"],
        "additionalProperties": False,
    },
    InteractionType.MEMORY_FLIP: {
        "type": "object",
        "properties": {
            "pairs": {
                "type": "array",
                "minItems": 2,
                "maxItems": 10,
                "items": {
                    "type": "object",
                    "properties": {"id": _ID, "image_id": _MEDIA_ID},
                    "required": ["id", "image_id"],
                    "additionalProperties": False,
                },
            }
        },
        "required": ["pairs"],
        "additionalProperties": False,
    },
    InteractionType.SPOT_DIFFERENCE: {
        "type": "object",
        "properties": {
            "image_a_id": _MEDIA_ID,
            "image_b_id": _MEDIA_ID,
            "differences": {
                "type": "array",
                "minItems": 1,
                "maxItems": 10,
                "items": {
                    "type": "object",
                    "properties": {
                        "id": _ID,
                        # Normalised coordinates (0..1) so any screen size works.
                        "x": {"type": "number", "minimum": 0, "maximum": 1},
                        "y": {"type": "number", "minimum": 0, "maximum": 1},
                        "r": {"type": "number", "exclusiveMinimum": 0, "maximum": 0.5},
                    },
                    "required": ["id", "x", "y", "r"],
                    "additionalProperties": False,
                },
            },
        },
        "required": ["image_a_id", "image_b_id", "differences"],
        "additionalProperties": False,
    },
    InteractionType.JIGSAW: {
        "type": "object",
        "properties": {
            "image_id": _MEDIA_ID,
            "rows": {"type": "integer", "minimum": 2, "maximum": 4},
            "cols": {"type": "integer", "minimum": 2, "maximum": 4},
        },
        "required": ["image_id", "rows", "cols"],
        "additionalProperties": False,
    },
}

_VALIDATORS = {key: Draft202012Validator(schema) for key, schema in SCHEMAS.items()}


def _duplicates(values: Iterable) -> set:
    seen, dupes = set(), set()
    for value in values:
        (dupes if value in seen else seen).add(value)
    return dupes


def _semantic_errors(interaction_type: str, config: dict) -> list[str]:
    errors: list[str] = []
    if interaction_type in (InteractionType.CHOOSE_CORRECT, InteractionType.LISTEN_CHOOSE):
        ids = [o["id"] for o in config["options"]]
        if _duplicates(ids):
            errors.append("options: id bị trùng.")
        missing = set(config["correct"]) - set(ids)
        if missing:
            errors.append(f"correct: đáp án không có trong options ({', '.join(sorted(missing))}).")
        if len(set(config["correct"])) >= len(ids):
            errors.append("correct: phải còn ít nhất một lựa chọn sai.")
    elif interaction_type == InteractionType.COUNTING:
        if config["count"] not in config["options"]:
            errors.append("options: phải chứa đáp án đúng (count).")
    elif interaction_type == InteractionType.SORTING:
        group_ids = [g["id"] for g in config["groups"]]
        if _duplicates(group_ids):
            errors.append("groups: id bị trùng.")
        if _duplicates(i["id"] for i in config["items"]):
            errors.append("items: id bị trùng.")
        unknown = {i["group"] for i in config["items"]} - set(group_ids)
        if unknown:
            errors.append(f"items: nhóm không tồn tại ({', '.join(sorted(unknown))}).")
    elif interaction_type in (InteractionType.DRAG_MATCH, InteractionType.MEMORY_FLIP):
        if _duplicates(p["id"] for p in config["pairs"]):
            errors.append("pairs: id bị trùng.")
    elif interaction_type == InteractionType.SPOT_DIFFERENCE:
        if config["image_a_id"] == config["image_b_id"]:
            errors.append("image_b_id: phải khác image_a_id.")
        if _duplicates(d["id"] for d in config["differences"]):
            errors.append("differences: id bị trùng.")
    return errors


def validate_config(interaction_type: str, config) -> None:
    """Raise django ValidationError({'config': [...]}) when the config is invalid."""
    validator = _VALIDATORS.get(interaction_type)
    if validator is None:
        raise ValidationError({"interaction_type": ["Kiểu tương tác không hợp lệ."]})
    if not isinstance(config, dict):
        raise ValidationError({"config": ["Cấu hình phải là một object JSON."]})
    structural = sorted(validator.iter_errors(config), key=lambda e: list(e.absolute_path))
    if structural:
        messages = [
            f"{'/'.join(str(p) for p in err.absolute_path) or '(gốc)'}: {err.message}"
            for err in structural[:10]
        ]
        raise ValidationError({"config": messages})
    semantic = _semantic_errors(interaction_type, config)
    if semantic:
        raise ValidationError({"config": semantic})


MEDIA_KEY = re.compile(r"(?:^|_)(image|audio)(?:_[a-z])?_id$")


def media_kind_of_key(key: str) -> str | None:
    """'image' / 'audio' when `key` references a media file, else None."""
    match = MEDIA_KEY.search(key)
    return match.group(1) if match else None


def iter_media_refs(value):
    """Yield (media_id, kind) for every media reference anywhere in a config."""
    if isinstance(value, dict):
        for key, inner in value.items():
            kind = media_kind_of_key(key)
            if kind and isinstance(inner, str):
                yield inner, kind
            else:
                yield from iter_media_refs(inner)
    elif isinstance(value, list):
        for inner in value:
            yield from iter_media_refs(inner)


def collect_media_ids(value) -> set[str]:
    return {media_id for media_id, _ in iter_media_refs(value)}


def schema_for(interaction_type: str) -> dict:
    return SCHEMAS[interaction_type]
