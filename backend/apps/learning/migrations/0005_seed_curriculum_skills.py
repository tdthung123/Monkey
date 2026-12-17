"""Skill catalogue grounded in the national preschool curriculum (catalogue data, not
demo data). Every skill cites at least one curriculum item seeded in 0004; the mapping
and its rationale are documented in docs/13-curriculum-mapping.md.

The platform serves 36–84 months while the preschool curriculum covers 36–72 months.
Skills keep max_age_months=84 so 6–7 year-olds can revise; the curriculum itself sets
no content for that age.
"""

from django.db import migrations

# (category, code, name, english, min_age, assessable, [curriculum item codes])
SKILLS = [
    ("letters", "letters_symbols_books", "Làm quen với ký hiệu, chữ viết và sách",
     "Signs, print and books", 36, True, ["gdmn_mg_3c_doc_viet"]),
    ("letters", "letters_alphabet", "Nhận dạng chữ cái tiếng Việt",
     "Recognising Vietnamese letters", 48, True, ["gdmn_mg_3c_doc_viet"]),
    ("letters", "letters_listen_speak", "Nghe hiểu và nói",
     "Listening and speaking", 36, True, ["gdmn_mg_3a_nghe", "gdmn_mg_3b_noi"]),
    ("math", "math_counting", "Đếm và nhận biết số lượng",
     "Counting and quantity", 36, True, ["gdmn_mg_2b_so_luong_dem"]),
    ("math", "math_matching", "Xếp tương ứng",
     "One-to-one matching", 36, True, ["gdmn_mg_2b_xep_tuong_ung"]),
    ("math", "math_compare_order", "So sánh và sắp xếp theo quy tắc",
     "Comparing and ordering", 36, True, ["gdmn_mg_2b_so_sanh_quy_tac"]),
    ("math", "math_measurement", "Đo lường",
     "Measuring", 48, True, ["gdmn_mg_2b_do_luong"]),
    ("math", "math_orientation", "Định hướng không gian và thời gian",
     "Space and time", 36, True, ["gdmn_mg_2b_dinh_huong"]),
    ("colors_shapes", "shapes_recognition", "Nhận biết hình dạng",
     "Shapes", 36, True, ["gdmn_mg_2b_hinh_dang"]),
    ("colors_shapes", "colors_recognition", "Nhận biết và sử dụng màu sắc",
     "Colours", 36, True, ["gdmn_mg_2a_do_vat", "gdmn_mg_5b_am_nhac_tao_hinh"]),
    ("world", "world_body", "Cơ thể của bé",
     "My body", 36, True, ["gdmn_mg_2a_co_the"]),
    ("world", "world_objects", "Đồ vật quanh bé",
     "Everyday objects", 36, True, ["gdmn_mg_2a_do_vat"]),
    ("world", "world_animals_plants", "Động vật và thực vật",
     "Animals and plants", 36, True, ["gdmn_mg_2a_dong_thuc_vat"]),
    ("world", "world_nature", "Hiện tượng tự nhiên",
     "Nature and weather", 36, True, ["gdmn_mg_2a_hien_tuong_tu_nhien"]),
    ("world", "world_family_school", "Gia đình, trường mầm non và cộng đồng",
     "Family, school and community", 36, True,
     ["gdmn_mg_2c_ban_than_gia_dinh", "gdmn_mg_2c_truong_mam_non"]),
    ("world", "world_jobs", "Một số nghề phổ biến",
     "Common jobs", 36, True, ["gdmn_mg_2c_nghe_nghiep"]),
    ("thinking", "thinking_classify", "Phân loại, tìm điểm giống và khác",
     "Sorting and comparing", 36, True, ["gdmn_mg_2a_do_vat", "gdmn_mg_2b_so_sanh_quy_tac"]),
    ("thinking", "thinking_patterns", "Nhận ra và tiếp tục quy tắc sắp xếp",
     "Patterns", 36, True, ["gdmn_mg_2b_so_sanh_quy_tac"]),
    ("emotions", "emotions_recognition", "Nhận biết và thể hiện cảm xúc",
     "Recognising feelings", 36, False, ["gdmn_mg_4a_cam_xuc"]),
    ("emotions", "emotions_self_awareness", "Ý thức về bản thân",
     "About me", 36, False, ["gdmn_mg_4a_y_thuc_ban_than"]),
    ("emotions", "emotions_social_behaviour", "Hành vi và quy tắc ứng xử",
     "Getting along with others", 36, False, ["gdmn_mg_4b_ung_xu"]),
]


def seed(apps, schema_editor):
    Category = apps.get_model("learning", "LearningCategory")
    Skill = apps.get_model("learning", "Skill")
    Item = apps.get_model("learning", "CurriculumItem")
    categories = {c.code: c for c in Category.objects.all()}
    per_category: dict[str, int] = {}
    for category, code, name, en, min_age, assessable, refs in SKILLS:
        per_category[category] = per_category.get(category, 0) + 1
        skill, _ = Skill.objects.update_or_create(
            code=code,
            defaults={
                "category": categories[category],
                "name": name,
                "min_age_months": min_age,
                "max_age_months": 84,
                "is_assessable": assessable,
                "sort_order": per_category[category],
                "is_demo": False,
                "translations": {"en": {"name": en}},
            },
        )
        skill.curriculum_items.set(Item.objects.filter(code__in=refs))


def unseed(apps, schema_editor):
    apps.get_model("learning", "Skill").objects.filter(code__in=[s[1] for s in SKILLS]).delete()


class Migration(migrations.Migration):
    dependencies = [("learning", "0004_seed_curriculum")]
    operations = [migrations.RunPython(seed, unseed)]
