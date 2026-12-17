from django.core.exceptions import ValidationError

from apps.learning.services import check_media_references, validate_activity

from .models import GAME_INTERACTION

_ITEM_ID_PATTERN = r"^[A-Za-z0-9_-]{1,40}$"
# Per-question prompt shown/read to the child ("Hình tròn ở đâu?"). Not part of the
# interaction config, so grading ignores it.
PROMPT_KEYS = ("prompt_text", "prompt_audio_id")
MAX_PROMPT_TEXT = 120
_UUID_PATTERN = r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"


def validate_level_config(game_type: str, config, items_count: int) -> None:
    import re

    if not isinstance(config, dict) or not isinstance(config.get("items"), list):
        raise ValidationError({"config": ['Cấu hình cấp độ phải có dạng {"items": [...]}.']})
    if set(config) != {"items"}:
        raise ValidationError({"config": ['Chỉ cho phép khóa "items".']})
    items = config["items"]
    if len(items) != items_count:
        raise ValidationError({"config": [f"Cần đúng {items_count} câu (items_count)."]})
    interaction = GAME_INTERACTION[game_type]
    seen = set()
    for index, item in enumerate(items, start=1):
        if not isinstance(item, dict) or not re.match(_ITEM_ID_PATTERN, str(item.get("id", ""))):
            raise ValidationError({"config": [f"Câu {index}: cần trường id hợp lệ."]})
        if item["id"] in seen:
            raise ValidationError({"config": [f"Câu {index}: id bị trùng."]})
        seen.add(item["id"])
        prompt = item.get("prompt_text")
        if prompt is not None and (
            not isinstance(prompt, str) or not prompt.strip() or len(prompt) > MAX_PROMPT_TEXT
        ):
            raise ValidationError(
                {"config": [f"Câu {index}: prompt_text phải là chuỗi 1–{MAX_PROMPT_TEXT} ký tự."]}
            )
        body = {k: v for k, v in item.items() if k not in ("id", *PROMPT_KEYS)}
        try:
            validate_activity(interaction, body)
            audio = item.get("prompt_audio_id")
            if audio is not None:
                if not isinstance(audio, str) or not re.match(_UUID_PATTERN, audio):
                    raise ValidationError({"config": ["prompt_audio_id không hợp lệ."]})
                check_media_references({"prompt_audio_id": item["prompt_audio_id"]}, where="config")
        except ValidationError as exc:
            raise ValidationError({"config": [f"Câu {index}: {m}" for m in exc.messages]}) from exc


def game_readiness_errors(game) -> list[str]:
    levels = list(game.levels.all())
    if not levels:
        return ["Trò chơi cần ít nhất một cấp độ."]
    errors = []
    numbers = sorted(level.level_number for level in levels)
    if numbers != list(range(1, len(numbers) + 1)):
        errors.append("Các cấp độ phải đánh số liên tục từ 1.")
    for level in levels:
        try:
            validate_level_config(game.game_type, level.config, level.items_count)
        except ValidationError as exc:
            errors += [f"Cấp {level.level_number}: {m}" for m in exc.messages]
    return errors
