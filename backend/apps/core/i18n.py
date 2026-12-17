"""Content translations stored as {"en": {"title": "..."}} next to the Vietnamese fields."""

from django.conf import settings
from django.utils import translation


def current_language() -> str:
    lang = (translation.get_language() or settings.LANGUAGE_CODE).split("-")[0]
    return lang


def localized(obj, field: str, lang: str | None = None) -> str:
    lang = lang or current_language()
    value = getattr(obj, field)
    if lang == settings.LANGUAGE_CODE:
        return value
    translations = getattr(obj, "translations", None) or {}
    return (translations.get(lang) or {}).get(field) or value
