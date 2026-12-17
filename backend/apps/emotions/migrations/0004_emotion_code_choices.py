"""Restrict emotion codes to the 5 curriculum emotions (data removed in 0003; kept in
a separate migration because PostgreSQL cannot ALTER a table with pending FK triggers)."""

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("emotions", "0003_remove_worried"),
    ]

    operations = [
        migrations.RemoveConstraint(
            model_name="emotion",
            name="emotion_code_valid",
        ),
        migrations.AlterField(
            model_name="emotion",
            name="code",
            field=models.CharField(
                choices=[
                    ("happy", "Vui vẻ"),
                    ("sad", "Buồn"),
                    ("angry", "Tức giận"),
                    ("scared", "Sợ hãi"),
                    ("surprised", "Ngạc nhiên"),
                ],
                max_length=12,
                unique=True,
            ),
        ),
        migrations.AddConstraint(
            model_name="emotion",
            constraint=models.CheckConstraint(
                condition=models.Q(
                    ("code__in", ["happy", "sad", "angry", "scared", "surprised"])
                ),
                name="emotion_code_valid",
            ),
        ),
    ]
