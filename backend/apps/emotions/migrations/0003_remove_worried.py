"""Remove "worried" (Lo lắng): the national preschool curriculum (01/VBHN-BGDĐT, part
three, 4.a) lists happy, sad, scared, angry, surprised (and ashamed for 5–6 year-olds),
not worried. Decision by the product owner on 17/12/2026: keep the 5 emotions."""

from django.db import migrations


def remove_worried(apps, schema_editor):
    Emotion = apps.get_model("emotions", "Emotion")
    EmotionActivity = apps.get_model("emotions", "EmotionActivity")
    if EmotionActivity.objects.filter(emotion__code="worried").exists():
        raise RuntimeError(
            "Emotion 'worried' still has activities; archive and reassign them first."
        )
    Emotion.objects.filter(code="worried").delete()


def restore_worried(apps, schema_editor):
    apps.get_model("emotions", "Emotion").objects.update_or_create(
        code="worried",
        defaults={"name": "Lo lắng", "sort_order": 6, "translations": {"en": {"name": "Worried"}}},
    )


class Migration(migrations.Migration):
    dependencies = [
        ("emotions", "0002_seed_emotions"),
        ("learning", "0005_seed_curriculum_skills"),
    ]
    operations = [migrations.RunPython(remove_worried, restore_worried)]
