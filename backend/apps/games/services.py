from django.core.exceptions import ValidationError

from apps.learning.services import validate_activity

from .models import GAME_INTERACTION

_ITEM_ID_PATTERN = r"^[A-Za-z0-9_-]{1,40}$"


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
        body = {k: v for k, v in item.items() if k != "id"}
        try:
            validate_activity(interaction, body)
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
