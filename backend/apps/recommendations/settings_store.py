"""Active rule settings and approved templates, cached between admin changes."""

from django.core.cache import cache

from ai_engine.settings import RuleSettings, from_values

from .models import AIExplanationTemplate, AIRuleSetting, TemplateStatus

_SETTINGS_KEY = "ai:settings:v1"
_TEMPLATES_KEY = "ai:templates:v1:{locale}"
_TTL = 300


def active_settings() -> tuple[RuleSettings, dict[str, int]]:
    """(settings, {key: version}) from the active rows; defaults for missing keys."""
    cached = cache.get(_SETTINGS_KEY)
    if cached is None:
        rows = list(AIRuleSetting.objects.filter(is_active=True).values("key", "value", "version"))
        cached = ({r["key"]: r["value"] for r in rows}, {r["key"]: r["version"] for r in rows})
        cache.set(_SETTINGS_KEY, cached, _TTL)
    values, versions = cached
    return from_values(values), versions


def approved_templates(locale: str = "vi") -> dict[tuple[str, str], tuple[str, str]]:
    """{(reason_code, audience): (template_text, template_id)} of approved templates."""
    key = _TEMPLATES_KEY.format(locale=locale)
    cached = cache.get(key)
    if cached is None:
        cached = {
            (t.reason_code, t.audience): (t.template_text, str(t.pk))
            for t in AIExplanationTemplate.objects.filter(
                status=TemplateStatus.APPROVED, locale=locale
            )
        }
        cache.set(key, cached, _TTL)
    return cached


def clear() -> None:
    cache.delete_many(
        [_SETTINGS_KEY, _TEMPLATES_KEY.format(locale="vi"), _TEMPLATES_KEY.format(locale="en")]
    )


def progress_rules() -> RuleSettings:
    """Thresholds the progress dashboard uses, so parents see the same levels as the AI."""
    return active_settings()[0]
