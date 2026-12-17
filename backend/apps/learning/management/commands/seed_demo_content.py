"""Demo content for local development and staging only (all rows have is_demo=true).

Refuses to run when ENVIRONMENT=production (NFR-15). Images are simple generated SVG
shapes, so there is no licensing question.
"""

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from apps.emotions.models import ActivityKind, Emotion, EmotionActivity
from apps.games.models import Game, GameLevel, GameType
from apps.learning.media import store_media
from apps.learning.models import (
    ContentStatus,
    CurriculumItem,
    HomeActivity,
    InteractionType,
    LearningCategory,
    Lesson,
    LessonContent,
    Skill,
)

COLORS = {
    "red": ("#F87171", "đỏ"),
    "blue": ("#60A5FA", "xanh dương"),
    "yellow": ("#FACC15", "vàng"),
}
SHAPES = {
    "circle": '<circle cx="50" cy="50" r="40" fill="{c}"/>',
    "square": '<rect x="12" y="12" width="76" height="76" rx="6" fill="{c}"/>',
    "triangle": '<polygon points="50,8 92,88 8,88" fill="{c}"/>',
}
SHAPE_NAMES = {"circle": "hình tròn", "square": "hình vuông", "triangle": "hình tam giác"}
LICENSE = "Hình minh họa tự tạo cho dữ liệu demo (không bản quyền bên thứ ba)"


def svg(shape: str, color: str) -> bytes:
    body = SHAPES[shape].format(c=color)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">{body}</svg>'.encode()


class Command(BaseCommand):
    help = "Nạp dữ liệu DEMO (is_demo=true). Bị chặn ở production."

    def add_arguments(self, parser):
        parser.add_argument("--reviewer-email", help="Tài khoản ghi nhận là người duyệt demo")

    @transaction.atomic
    def handle(self, *args, **options):
        if settings.ENVIRONMENT == "production":
            raise CommandError("Không được nạp dữ liệu demo ở môi trường production.")
        if Skill.objects.filter(code="demo_colors").exists():
            self.stdout.write("Dữ liệu demo đã tồn tại, bỏ qua.")
            return

        images = {
            (shape, color): store_media(
                svg(shape, hex_),
                kind="image",
                license_note=LICENSE,
                alt_text=f"{SHAPE_NAMES[shape]} màu {name}",
                is_demo=True,
            )
            for shape in SHAPES
            for color, (hex_, name) in COLORS.items()
        }
        cat = {c.code: c for c in LearningCategory.objects.all()}
        now = timezone.now()
        published = {"status": ContentStatus.PUBLISHED, "published_at": now, "is_demo": True}

        colors = Skill.objects.create(
            category=cat["colors_shapes"],
            code="demo_colors",
            name="[Demo] Nhận biết màu sắc",
            min_age_months=36,
            max_age_months=84,
            is_demo=True,
        )
        shapes = Skill.objects.create(
            category=cat["colors_shapes"],
            code="demo_shapes",
            name="[Demo] Nhận biết hình dạng",
            min_age_months=36,
            max_age_months=84,
            is_demo=True,
        )
        counting = Skill.objects.create(
            category=cat["math"],
            code="demo_count_1_5",
            name="[Demo] Đếm đến 5",
            min_age_months=36,
            max_age_months=84,
            is_demo=True,
        )
        feelings = Skill.objects.create(
            category=cat["emotions"],
            code="demo_feelings",
            name="[Demo] Nhận biết cảm xúc",
            min_age_months=36,
            max_age_months=84,
            is_assessable=False,
            is_demo=True,
        )

        # Demo skills cite the same curriculum items as their catalogue counterparts.
        refs = {
            colors: ["gdmn_mg_2a_do_vat", "gdmn_mg_5b_am_nhac_tao_hinh"],
            shapes: ["gdmn_mg_2b_hinh_dang"],
            counting: ["gdmn_mg_2b_so_luong_dem"],
            feelings: ["gdmn_mg_4a_cam_xuc"],
        }
        for demo_skill, codes in refs.items():
            demo_skill.curriculum_items.set(CurriculumItem.objects.filter(code__in=codes))

        def img(shape, color):
            return str(images[(shape, color)].pk)

        lesson = Lesson.objects.create(
            skill=colors,
            slug="demo-mau-sac",
            title="[Demo] Màu gì đây?",
            instruction_text="Bé hãy chạm vào hình có màu được gọi tên nhé!",
            cover_image=images[("circle", "red")],
            **published,
        )
        for pos, color in enumerate(COLORS, start=1):
            others = [c for c in COLORS if c != color][:2]
            LessonContent.objects.create(
                lesson=lesson,
                position=pos,
                interaction_type=InteractionType.CHOOSE_CORRECT,
                prompt_text=f"Hình nào màu {COLORS[color][1]}?",
                config={
                    "options": [{"id": c, "image_id": img("circle", c)} for c in [color, *others]],
                    "correct": [color],
                },
            )

        count_lesson = Lesson.objects.create(
            skill=counting,
            slug="demo-dem-hinh",
            title="[Demo] Đếm hình tròn",
            cover_image=images[("circle", "blue")],
            **published,
        )
        for pos, n in enumerate([2, 3, 5], start=1):
            LessonContent.objects.create(
                lesson=count_lesson,
                position=pos,
                interaction_type=InteractionType.COUNTING,
                prompt_text="Có bao nhiêu hình tròn?",
                config={
                    "object_image_id": img("circle", "blue"),
                    "count": n,
                    "options": [n - 1, n, n + 1],
                },
            )

        game = Game.objects.create(
            skill=shapes,
            game_type=GameType.SHAPE_RECOGNITION,
            slug="demo-tim-hinh",
            title="[Demo] Tìm hình đúng",
            instruction_text="Tìm hình được gọi tên nhé!",
            cover_image=images[("triangle", "yellow")],
            **published,
        )
        for level, shape_list in enumerate(
            [["circle", "square"], ["circle", "square", "triangle"]], 1
        ):
            items = [
                {
                    "id": f"l{level}-{target}",
                    "options": [{"id": s, "image_id": img(s, "yellow")} for s in shape_list],
                    "correct": [target],
                }
                for target in shape_list
            ]
            GameLevel.objects.create(
                game=game,
                level_number=level,
                difficulty=level,
                items_count=len(items),
                config={"items": items},
            )

        feelings_lesson = Lesson.objects.create(
            skill=feelings,
            slug="demo-cam-xuc-vui",
            title="[Demo] Khi bé vui",
            instruction_text="Cùng nghe chuyện bạn Thỏ được tặng quà nhé.",
            **published,
        )
        LessonContent.objects.create(
            lesson=feelings_lesson,
            position=1,
            interaction_type=InteractionType.CHOOSE_CORRECT,
            prompt_text="Bạn Thỏ đang cảm thấy thế nào?",
            config={
                "options": [{"id": "happy", "text": "Vui vẻ"}, {"id": "sad", "text": "Buồn"}],
                "correct": ["happy"],
            },
        )
        EmotionActivity.objects.create(
            lesson=feelings_lesson,
            emotion=Emotion.objects.get(code="happy"),
            activity_kind=ActivityKind.STORY,
            positive_behavior_tip="Khi vui, bé có thể ôm người thân và nói cảm ơn.",
        )

        HomeActivity.objects.create(
            skill=counting,
            title="[Demo] Đếm đồ chơi trước khi cất",
            description="Cùng bé đếm đồ chơi khi dọn dẹp.",
            steps=["Bày 3–5 món đồ chơi lớn.", "Đếm to từng món cùng bé.", "Cất từng món vào hộp."],
            materials=["Đồ chơi kích thước lớn"],
            safety_note="Không dùng đồ vật nhỏ có thể nuốt được; luôn có người lớn bên cạnh.",
            duration_minutes=10,
            **published,
        )
        self.stdout.write(self.style.SUCCESS("Đã nạp dữ liệu demo (is_demo=true)."))
