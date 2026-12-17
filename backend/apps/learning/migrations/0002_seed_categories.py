"""The 6 learning areas approved in the SRS (FR-LEARN-02). Catalogue data, not demo data."""

from django.db import migrations

CATEGORIES = [
    ("letters", "Chữ cái", "Làm quen bảng chữ cái tiếng Việt, nghe phát âm, ghép chữ với hình.", "letters", "sky", 1, "Letters"),
    ("math", "Toán học cơ bản", "Nhận biết số, đếm số lượng, so sánh nhiều và ít.", "math", "mint", 2, "Basic maths"),
    ("colors_shapes", "Màu sắc và hình dạng", "Nhận biết màu sắc, hình tròn, vuông, tam giác.", "shapes", "sun", 3, "Colours and shapes"),
    ("world", "Thế giới xung quanh", "Động vật, thực vật, phương tiện, đồ vật, nghề nghiệp, thiên nhiên, cơ thể.", "world", "peach", 4, "The world around us"),
    ("thinking", "Phát triển tư duy", "Quan sát, ghi nhớ, phân loại, ghép hình, tìm điểm khác biệt.", "thinking", "lavender", 5, "Thinking skills"),
    ("emotions", "Cảm xúc", "Nhận biết và gọi tên cảm xúc, gợi ý cách ứng xử tích cực.", "emotions", "rose", 6, "Emotions"),
]


def seed(apps, schema_editor):
    Category = apps.get_model("learning", "LearningCategory")
    for code, name, description, icon, color, order, en in CATEGORIES:
        Category.objects.update_or_create(
            code=code,
            defaults={
                "name": name,
                "description": description,
                "icon_key": icon,
                "color_token": color,
                "sort_order": order,
                "translations": {"en": {"name": en}},
            },
        )


def unseed(apps, schema_editor):
    apps.get_model("learning", "LearningCategory").objects.filter(
        code__in=[c[0] for c in CATEGORIES]
    ).delete()


class Migration(migrations.Migration):
    dependencies = [("learning", "0001_initial")]
    operations = [migrations.RunPython(seed, unseed)]
