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
            if self._seed_runner_samples():
                self.stdout.write(self.style.SUCCESS("Đã bổ sung bài demo cho 8 kiểu tương tác."))
            else:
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
                    "prompt_text": f"{SHAPE_NAMES[target].capitalize()} ở đâu?",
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
        self._seed_runner_samples()
        self.stdout.write(self.style.SUCCESS("Đã nạp dữ liệu demo (is_demo=true)."))

    def _seed_runner_samples(self) -> bool:
        """One demo lesson using the remaining runners (drag_match, sorting, memory_flip,
        spot_difference, jigsaw) and a memory game, so every child-mode runner can be tried.
        Returns False when they already exist."""
        if Lesson.objects.filter(slug="demo-hinh-va-mau").exists():
            return False

        def image(svg_body: str, alt: str):
            data = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">{svg_body}</svg>'
            return str(
                store_media(
                    data.encode(), kind="image", license_note=LICENSE, alt_text=alt, is_demo=True
                ).pk
            )

        shape = {
            (name, color): image(SHAPES[name].format(c=hex_), f"{SHAPE_NAMES[name]} màu {vi}")
            for name in SHAPES
            for color, (hex_, vi) in COLORS.items()
        }
        # Two scenes for spot-the-difference: 3 changes at known places (0..1 coordinates).
        scene = (
            '<rect width="100" height="100" fill="#E0F2FE"/>'
            '<rect y="70" width="100" height="30" fill="#BBF7D0"/>'
            '<circle cx="20" cy="20" r="10" fill="{sun}"/>'
            "{square}"
            '<polygon points="30,62 40,80 20,80" fill="#A78BFA"/>'
            "{tree}"
        )
        scene_a = image(
            scene.format(
                sun="#FACC15",
                square='<rect x="62" y="52" width="16" height="16" fill="#F87171"/>',
                tree='<circle cx="85" cy="25" r="8" fill="#22C55E"/>',
            ),
            "Bức tranh A: mặt trời vàng, hình vuông đỏ, cây xanh",
        )
        scene_b = image(
            scene.format(
                sun="#F97316",
                square='<circle cx="70" cy="60" r="8" fill="#F87171"/>',
                tree="",
            ),
            "Bức tranh B: mặt trời cam, hình tròn đỏ, không có cây",
        )
        picture = image(
            '<rect width="100" height="100" fill="#FEF3C7"/>'
            '<circle cx="30" cy="30" r="18" fill="#F87171"/>'
            '<rect x="55" y="15" width="30" height="30" rx="4" fill="#60A5FA"/>'
            '<polygon points="25,90 45,55 65,90" fill="#34D399"/>'
            '<circle cx="78" cy="75" r="12" fill="#FACC15"/>',
            "Bức tranh có hình tròn, hình vuông, hình tam giác",
        )

        skill = Skill.objects.get(code="demo_shapes")
        published = {
            "status": ContentStatus.PUBLISHED,
            "published_at": timezone.now(),
            "is_demo": True,
        }
        lesson = Lesson.objects.create(
            skill=skill,
            slug="demo-hinh-va-mau",
            title="[Demo] Hình và màu",
            instruction_text="Cùng chơi với các hình nhé!",
            cover_image_id=shape[("square", "blue")],
            **published,
        )
        activities = [
            (
                InteractionType.DRAG_MATCH,
                "Kéo mỗi hình tới hình giống nó.",
                {
                    "pairs": [
                        {
                            "id": name,
                            "left": {"image_id": shape[(name, "red")]},
                            "right": {"image_id": shape[(name, "blue")]},
                        }
                        for name in SHAPES
                    ]
                },
            ),
            (
                InteractionType.SORTING,
                "Xếp hình vào đúng nhóm.",
                {
                    "groups": [
                        {"id": "round", "label": "Hình tròn"},
                        {"id": "corner", "label": "Có góc"},
                    ],
                    "items": [
                        {"id": "c1", "image_id": shape[("circle", "red")], "group": "round"},
                        {"id": "c2", "image_id": shape[("circle", "yellow")], "group": "round"},
                        {"id": "s1", "image_id": shape[("square", "blue")], "group": "corner"},
                        {"id": "t1", "image_id": shape[("triangle", "red")], "group": "corner"},
                    ],
                },
            ),
            (
                InteractionType.MEMORY_FLIP,
                "Lật thẻ, tìm hai thẻ giống nhau.",
                {
                    "pairs": [
                        {"id": "p1", "image_id": shape[("circle", "red")]},
                        {"id": "p2", "image_id": shape[("square", "blue")]},
                        {"id": "p3", "image_id": shape[("triangle", "yellow")]},
                    ]
                },
            ),
            (
                InteractionType.SPOT_DIFFERENCE,
                "Tìm 3 chỗ khác nhau.",
                {
                    "image_a_id": scene_a,
                    "image_b_id": scene_b,
                    "differences": [
                        {"id": "sun", "x": 0.2, "y": 0.2, "r": 0.13},
                        {"id": "shape", "x": 0.7, "y": 0.6, "r": 0.13},
                        {"id": "tree", "x": 0.85, "y": 0.25, "r": 0.12},
                    ],
                },
            ),
            (
                InteractionType.JIGSAW,
                "Ghép các mảnh thành bức tranh.",
                {"image_id": picture, "rows": 2, "cols": 2},
            ),
        ]
        for position, (kind, prompt, config) in enumerate(activities, start=1):
            LessonContent.objects.create(
                lesson=lesson,
                position=position,
                interaction_type=kind,
                prompt_text=prompt,
                config=config,
            )

        game = Game.objects.create(
            skill=skill,
            game_type=GameType.MEMORY,
            slug="demo-lat-the",
            title="[Demo] Lật thẻ ghi nhớ",
            instruction_text="Lật thẻ và tìm hai thẻ giống nhau nhé!",
            cover_image_id=shape[("circle", "yellow")],
            **published,
        )
        for level, names in enumerate([["circle", "square"], list(SHAPES)], start=1):
            GameLevel.objects.create(
                game=game,
                level_number=level,
                difficulty=level,
                items_count=1,
                config={
                    "items": [
                        {
                            "id": f"l{level}",
                            "prompt_text": "Tìm hai thẻ giống nhau.",
                            "pairs": [{"id": n, "image_id": shape[(n, "blue")]} for n in names],
                        }
                    ]
                },
            )
        return True
