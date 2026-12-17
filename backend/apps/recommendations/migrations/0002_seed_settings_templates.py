"""Seed version 1 of the AI rule settings (defaults of doc 09, 9.6) and of the
explanation templates (approved, vi). Values are copied here on purpose so that this
migration keeps producing the same rows when the defaults in ai_engine change later.
Templates must still be reviewed by an early-childhood educator before launch (doc 12.4).
"""

from django.db import migrations

TEMPLATES = {'parent': {'PRACTICE_MORE': 'Trong {window_days} ngày qua, bé đã luyện {skill_name} qua '
                             '{n_attempts} lượt ({n_items} câu) và đang làm quen với kỹ năng '
                             'này. Gợi ý: cùng bé thử {target_title}.',
            'KEEP_GOING': 'Bé đang tiến bộ ở {skill_name} ({n_attempts} lượt, {n_items} câu '
                          'trong {window_days} ngày qua). Gợi ý tiếp theo: {target_title}.',
            'LEVEL_UP': 'Bé đã làm tốt {from_skill_name} trong {window_days} ngày qua. Có thể '
                        'chuyển sang kỹ năng tiếp theo: {skill_name}, bắt đầu với '
                        '{target_title}.',
            'REFRESH': 'Đã {days_since_last} ngày bé chưa luyện {skill_name}. Ôn lại nhẹ nhàng '
                       'với {target_title} nhé.',
            'GOAL_FOCUS': '{category_name} là lĩnh vực bạn ưu tiên cho bé, và bé mới luyện ít '
                          'ở đây. Gợi ý bắt đầu với {target_title}.',
            'EXPLORE_NEW': 'Bé chưa thử lĩnh vực {category_name}. Gợi ý khám phá với '
                           '{target_title}.',
            'INSUFFICIENT_DATA': 'Chưa đủ dữ liệu để nhận xét về {skill_name}. Cứ để bé tiếp '
                                 'tục khám phá, ví dụ với {target_title}.',
            'AGE_PATH': 'Gợi ý theo độ tuổi của bé trong lĩnh vực {category_name}: '
                        '{target_title}.'},
 'child': {'PRACTICE_MORE': 'Mình cùng chơi {target_title} nhé!',
           'KEEP_GOING': 'Mình cùng chơi {target_title} nhé!',
           'LEVEL_UP': 'Mình cùng chơi {target_title} nhé!',
           'REFRESH': 'Mình cùng chơi {target_title} nhé!',
           'GOAL_FOCUS': 'Mình cùng chơi {target_title} nhé!',
           'EXPLORE_NEW': 'Mình cùng chơi {target_title} nhé!',
           'INSUFFICIENT_DATA': 'Mình cùng chơi {target_title} nhé!',
           'AGE_PATH': 'Mình cùng chơi {target_title} nhé!'}}

SETTINGS = {'window_days': 30,
 'half_life_days': 14,
 'min_attempts': 3,
 'min_items': 10,
 'exploring_below': 0.6,
 'mastery_threshold': 0.85,
 'mastery_first_try_rate': 0.75,
 'mastery_min_days': 2,
 'refresh_after_days': 14,
 'recent_exclude_hours': 24,
 'max_per_category': 2,
 'child_count': 3,
 'parent_count': 5,
 'weights': {'need': 0.4, 'goal': 0.2, 'staleness': 0.2, 'novelty': 0.2},
 'banned_terms': ['chậm phát triển',
                  'chậm hiểu',
                  'kém',
                  'yếu kém',
                  'dốt',
                  'ngu',
                  'rối loạn',
                  'bất thường',
                  'khuyết tật',
                  'tự kỷ',
                  'tăng động',
                  'thiểu năng',
                  'có vấn đề',
                  'tụt hậu',
                  'thua kém',
                  'không bình thường',
                  'chẩn đoán']}


def seed(apps, schema_editor):
    Template = apps.get_model("recommendations", "AIExplanationTemplate")
    Setting = apps.get_model("recommendations", "AIRuleSetting")
    from django.utils import timezone

    from apps.core.uuid7 import uuid7

    now = timezone.now()
    for audience, texts in TEMPLATES.items():
        for reason_code, text in texts.items():
            Template.objects.get_or_create(
                reason_code=reason_code,
                audience=audience,
                locale="vi",
                version=1,
                defaults={
                    "id": uuid7(),
                    "template_text": text,
                    "status": "approved",
                    "approved_at": now,
                },
            )
    for key, value in SETTINGS.items():
        Setting.objects.get_or_create(
            key=key, version=1, defaults={"id": uuid7(), "value": value, "is_active": True}
        )


def unseed(apps, schema_editor):
    apps.get_model("recommendations", "AIExplanationTemplate").objects.filter(version=1).delete()
    apps.get_model("recommendations", "AIRuleSetting").objects.filter(version=1).delete()


class Migration(migrations.Migration):
    dependencies = [("recommendations", "0001_initial")]

    operations = [migrations.RunPython(seed, unseed)]
