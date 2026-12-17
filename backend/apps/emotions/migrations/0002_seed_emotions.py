"""The basic emotions of Module 5 (FR-EMO-01). Catalogue data, not demo data.

"worried" was removed in 0003 (not in the national preschool curriculum)."""

from django.db import migrations

EMOTIONS = [
    ("happy", "Vui vẻ", "Happy"),
    ("sad", "Buồn", "Sad"),
    ("angry", "Tức giận", "Angry"),
    ("scared", "Sợ hãi", "Scared"),
    ("surprised", "Ngạc nhiên", "Surprised"),
    ("worried", "Lo lắng", "Worried"),
]


def seed(apps, schema_editor):
    Emotion = apps.get_model("emotions", "Emotion")
    for order, (code, name, en) in enumerate(EMOTIONS, start=1):
        Emotion.objects.update_or_create(
            code=code,
            defaults={"name": name, "sort_order": order, "translations": {"en": {"name": en}}},
        )


def unseed(apps, schema_editor):
    apps.get_model("emotions", "Emotion").objects.filter(code__in=[e[0] for e in EMOTIONS]).delete()


class Migration(migrations.Migration):
    dependencies = [("emotions", "0001_initial")]
    operations = [migrations.RunPython(seed, unseed)]
