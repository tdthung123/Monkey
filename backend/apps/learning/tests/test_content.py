import pytest
from django.core.exceptions import ValidationError
from django.core.management import call_command
from django.core.management.base import CommandError

from apps.accounts.models import Role
from apps.emotions.models import Emotion, EmotionActivity
from apps.games.models import Game, GameLevel
from apps.learning import services
from apps.learning.interactions import collect_media_ids, validate_config
from apps.learning.media import sniff_mime, store_media
from apps.learning.models import (
    ContentStatus,
    CurriculumItem,
    HomeActivity,
    LearningCategory,
    Lesson,
    LessonContent,
    MediaAsset,
    Skill,
)

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64
SVG = b'<svg xmlns="http://www.w3.org/2000/svg"><circle r="4"/></svg>'


# --------------------------------------------------------------------------------------
# Interaction configs
# --------------------------------------------------------------------------------------
M1 = "01937b2a-0000-7000-8000-000000000001"
M2 = "01937b2a-0000-7000-8000-000000000002"

VALID = {
    "choose_correct": {
        "options": [{"id": "a", "text": "Mèo"}, {"id": "b", "image_id": M1}],
        "correct": ["a"],
    },
    "listen_choose": {
        "prompt_audio_id": M2,
        "options": [{"id": "a", "text": "A"}, {"id": "b", "text": "B"}],
        "correct": ["b"],
    },
    "drag_match": {
        "pairs": [
            {"id": "1", "left": {"text": "A"}, "right": {"image_id": M1}},
            {"id": "2", "left": {"text": "B"}, "right": {"text": "b"}},
        ]
    },
    "counting": {"object_image_id": M1, "count": 3, "options": [2, 3, 4]},
    "sorting": {
        "groups": [{"id": "fruit", "label": "Quả"}, {"id": "toy", "label": "Đồ chơi"}],
        "items": [
            {"id": "x", "text": "Táo", "group": "fruit"},
            {"id": "y", "text": "Bóng", "group": "toy"},
        ],
    },
    "memory_flip": {"pairs": [{"id": "p1", "image_id": M1}, {"id": "p2", "image_id": M2}]},
    "spot_difference": {
        "image_a_id": M1,
        "image_b_id": M2,
        "differences": [{"id": "d1", "x": 0.2, "y": 0.5, "r": 0.05}],
    },
    "jigsaw": {"image_id": M1, "rows": 2, "cols": 3},
}

INVALID = [
    ("choose_correct", {"options": [{"id": "a", "text": "A"}], "correct": ["a"]}, "too short"),
    (
        "choose_correct",
        {"options": [{"id": "a", "text": "A"}, {"id": "b", "text": "B"}], "correct": ["z"]},
        "không có trong options",
    ),
    (
        "choose_correct",
        {"options": [{"id": "a", "text": "A"}, {"id": "b", "text": "B"}], "correct": ["a", "b"]},
        "lựa chọn sai",
    ),
    (
        "choose_correct",
        {"options": [{"id": "a"}, {"id": "b", "text": "B"}], "correct": ["b"]},
        "valid",
    ),
    (
        "choose_correct",
        {"options": [{"id": "a", "text": "A"}, {"id": "a", "text": "B"}], "correct": ["a"]},
        "trùng",
    ),
    (
        "choose_correct",
        {
            "options": [{"id": "a", "text": "A"}, {"id": "b", "text": "B"}],
            "correct": ["a"],
            "script": "x",
        },
        "Additional",
    ),
    ("counting", {"object_image_id": M1, "count": 3, "options": [1, 2]}, "count"),
    (
        "counting",
        {"object_image_id": "not-a-uuid", "count": 3, "options": [3, 4]},
        "does not match",
    ),
    (
        "sorting",
        {
            "groups": [{"id": "g", "label": "G"}, {"id": "h", "label": "H"}],
            "items": [
                {"id": "x", "text": "X", "group": "zzz"},
                {"id": "y", "text": "Y", "group": "g"},
            ],
        },
        "nhóm không tồn tại",
    ),
    (
        "spot_difference",
        {
            "image_a_id": M1,
            "image_b_id": M1,
            "differences": [{"id": "d", "x": 0.1, "y": 0.1, "r": 0.1}],
        },
        "khác image_a_id",
    ),
    (
        "spot_difference",
        {
            "image_a_id": M1,
            "image_b_id": M2,
            "differences": [{"id": "d", "x": 1.5, "y": 0.1, "r": 0.1}],
        },
        "maximum",
    ),
    ("jigsaw", {"image_id": M1, "rows": 9, "cols": 2}, "maximum"),
    ("unknown", {}, "Kiểu tương tác"),
]


@pytest.mark.parametrize("interaction_type", sorted(VALID))
def test_valid_configs(interaction_type):
    validate_config(interaction_type, VALID[interaction_type])


@pytest.mark.parametrize("interaction_type,config,expected", INVALID)
def test_invalid_configs(interaction_type, config, expected):
    with pytest.raises(ValidationError) as exc:
        validate_config(interaction_type, config)
    assert expected.lower() in " ".join(exc.value.messages).lower()


def test_collect_media_ids():
    assert collect_media_ids(VALID["spot_difference"]) == {M1, M2}
    assert collect_media_ids(VALID["drag_match"]) == {M1}
    assert collect_media_ids(VALID["listen_choose"]) == {M2}
    assert collect_media_ids(VALID["counting"]) == {M1}


# --------------------------------------------------------------------------------------
# Media
# --------------------------------------------------------------------------------------
@pytest.mark.django_db
class TestMedia:
    def test_sniffing(self):
        assert sniff_mime(PNG) == "image/png"
        assert sniff_mime(b"RIFF\x00\x00\x00\x00WEBPVP8 ") == "image/webp"
        assert sniff_mime(b"ID3\x04rest") == "audio/mpeg"
        assert sniff_mime(b"OggS\x00") == "audio/ogg"
        assert sniff_mime(SVG) == "image/svg+xml"
        assert sniff_mime(b"MZ\x90\x00 exe") is None

    def test_store_and_dedupe(self):
        a = store_media(PNG, kind="image", license_note="Tự vẽ", alt_text="ô vuông")
        b = store_media(PNG, kind="image", license_note="Tự vẽ")
        assert a.pk == b.pk and MediaAsset.objects.count() == 1
        assert a.storage_key.startswith("content/image/") and a.storage_key.endswith(".png")

    @pytest.mark.parametrize(
        "data,kind,expected",
        [
            (b"GIF89a....", "image", "Định dạng"),
            (PNG, "audio", "Định dạng"),  # a PNG is not audio
            (b"", "image", "rỗng"),
            (b"<svg><script>alert(1)</script></svg>", "image", "SVG"),
            (b'<svg onload="x()"></svg>', "image", "SVG"),
            (b'<svg><image href="https://evil.example/x.png"/></svg>', "image", "SVG"),
            (b"ID3" + b"\x00" * (2 * 1024 * 1024 + 1), "audio", "vượt quá"),
        ],
    )
    def test_rejects_bad_files(self, data, kind, expected):
        with pytest.raises(ValidationError) as exc:
            store_media(data, kind=kind, license_note="x")
        assert expected in " ".join(exc.value.messages)
        assert not MediaAsset.objects.exists()

    def test_license_required(self):
        with pytest.raises(ValidationError):
            store_media(PNG, kind="image", license_note=" ")

    def test_import_media_command(self, tmp_path):
        path = tmp_path / "sun.svg"
        path.write_bytes(SVG)
        call_command("import_media", str(path), kind="image", license="CC0")
        assert MediaAsset.objects.get().alt_text == "sun"
        bad = tmp_path / "x.svg"
        bad.write_bytes(b"<svg><script/></svg>")
        with pytest.raises(CommandError):
            call_command("import_media", str(bad), kind="image", license="CC0")


# --------------------------------------------------------------------------------------
# Editorial workflow
# --------------------------------------------------------------------------------------
@pytest.fixture
def skill(db):
    skill = Skill.objects.create(
        category=LearningCategory.objects.get(code="math"), code="count_1_5", name="Đếm đến 5"
    )
    skill.curriculum_items.add(CurriculumItem.objects.get(code="gdmn_mg_2b_so_luong_dem"))
    return skill


@pytest.fixture
def image(db):
    return store_media(PNG, kind="image", license_note="Tự vẽ")


@pytest.fixture
def editor(make_user):
    return make_user(Role.ADMIN, email="editor@example.com")


@pytest.fixture
def reviewer(make_user):
    return make_user(Role.ADMIN, email="reviewer@example.com")


def make_lesson(skill, image, editor, **extra):
    data = {"slug": "dem-tao", "title": "Đếm táo", "created_by": editor}
    data.update(extra)
    lesson = Lesson.objects.create(skill=skill, **data)
    LessonContent.objects.create(
        lesson=lesson,
        position=1,
        interaction_type="counting",
        config={"object_image_id": str(image.pk), "count": 3, "options": [2, 3, 4]},
    )
    return lesson


@pytest.mark.django_db
class TestWorkflow:
    def test_full_workflow(self, skill, image, editor, reviewer):
        lesson = make_lesson(skill, image, editor)
        services.submit_for_review(lesson, editor)
        with pytest.raises(ValidationError, match="khác người soạn"):
            services.publish(lesson, editor)
        services.publish(lesson, reviewer)
        lesson.refresh_from_db()
        assert lesson.status == ContentStatus.PUBLISHED and lesson.published_at
        assert lesson.reviewed_by == reviewer
        services.archive(lesson, reviewer)
        assert Lesson.objects.get().status == ContentStatus.ARCHIVED

    def test_cannot_submit_empty_lesson(self, skill, editor):
        lesson = Lesson.objects.create(skill=skill, slug="rong", title="Rỗng")
        with pytest.raises(ValidationError, match="ít nhất một hoạt động"):
            services.submit_for_review(lesson, editor)

    def test_missing_or_wrong_kind_media_blocks_review(self, skill, image, editor):
        lesson = make_lesson(skill, image, editor)
        audio = store_media(b"ID3" + b"\x01" * 50, kind="audio", license_note="x")
        LessonContent.objects.create(
            lesson=lesson,
            position=2,
            interaction_type="jigsaw",
            config={"image_id": str(audio.pk), "rows": 2, "cols": 2},
        )
        LessonContent.objects.create(
            lesson=lesson,
            position=3,
            interaction_type="jigsaw",
            config={"image_id": "01937b2a-0000-7000-8000-00000000ffff", "rows": 2, "cols": 2},
        )
        with pytest.raises(ValidationError) as exc:
            services.submit_for_review(lesson, editor)
        text = " ".join(exc.value.messages)
        assert "phải là image" in text and "không tồn tại" in text

    def test_reject_returns_to_draft(self, skill, image, editor, reviewer):
        lesson = make_lesson(skill, image, editor)
        services.submit_for_review(lesson, editor)
        services.reject(lesson, reviewer)
        assert Lesson.objects.get().status == ContentStatus.DRAFT
        with pytest.raises(ValidationError):
            services.publish(Lesson.objects.get(), reviewer)  # must be in review

    def test_model_clean_validates_config(self, skill):
        lesson = Lesson.objects.create(skill=skill, slug="x", title="X")
        content = LessonContent(
            lesson=lesson, position=1, interaction_type="jigsaw", config={"rows": 2}
        )
        with pytest.raises(ValidationError):
            content.full_clean()

    def test_game_levels_validation(self, skill, image, editor):
        game = Game.objects.create(
            skill=skill, game_type="counting", slug="g", title="G", created_by=editor
        )
        item = {"id": "q1", "object_image_id": str(image.pk), "count": 2, "options": [1, 2]}
        GameLevel.objects.create(game=game, level_number=2, items_count=1, config={"items": [item]})
        with pytest.raises(ValidationError, match="liên tục"):
            services.submit_for_review(game, editor)
        level = GameLevel(game=game, level_number=1, items_count=2, config={"items": [item]})
        with pytest.raises(ValidationError, match="đúng 2"):
            level.full_clean()
        level = GameLevel(game=game, level_number=1, items_count=2, config={"items": [item, item]})
        with pytest.raises(ValidationError, match="trùng"):
            level.full_clean()

    def test_game_item_prompt(self, skill, image, editor):
        game = Game.objects.create(
            skill=skill, game_type="counting", slug="g2", title="G", created_by=editor
        )
        base = {"id": "q1", "object_image_id": str(image.pk), "count": 2, "options": [1, 2]}
        ok = GameLevel(
            game=game,
            level_number=1,
            items_count=1,
            config={"items": [{**base, "prompt_text": "Có mấy quả táo?"}]},
        )
        ok.full_clean()
        for bad, message in [
            ({"prompt_text": ""}, "prompt_text"),
            ({"prompt_text": "x" * 121}, "prompt_text"),
            ({"prompt_audio_id": "abc"}, "prompt_audio_id"),
            ({"prompt_audio_id": str(image.pk)}, "phải là audio"),
            ({"prompt": "x"}, "Additional properties"),
        ]:
            level = GameLevel(
                game=game, level_number=1, items_count=1, config={"items": [{**base, **bad}]}
            )
            with pytest.raises(ValidationError, match=message):
                level.full_clean()

    def test_home_activity_requires_steps(self, skill, editor):
        activity = HomeActivity.objects.create(
            skill=skill, title="Đếm thìa", steps=[], safety_note="Có người lớn bên cạnh."
        )
        with pytest.raises(ValidationError, match="bước"):
            services.submit_for_review(activity, editor)

    def test_emotion_activity_must_be_in_emotions_category(self, skill, image, editor):
        lesson = make_lesson(skill, image, editor)
        activity = EmotionActivity(
            lesson=lesson, emotion=Emotion.objects.get(code="sad"), activity_kind="story"
        )
        with pytest.raises(ValidationError, match="Cảm xúc"):
            activity.full_clean()


@pytest.mark.django_db
def test_seed_demo_blocked_in_production(settings):
    settings.ENVIRONMENT = "production"
    with pytest.raises(CommandError):
        call_command("seed_demo_content")
    assert not Lesson.objects.exists()


@pytest.mark.django_db
def test_seed_demo_content_is_flagged_and_valid():
    call_command("seed_demo_content")
    call_command("seed_demo_content")  # idempotent
    assert Lesson.objects.count() == 4
    kinds = set(LessonContent.objects.values_list("interaction_type", flat=True))
    assert kinds >= {
        "choose_correct",
        "counting",
        "drag_match",
        "sorting",
        "memory_flip",
        "spot_difference",
        "jigsaw",
    }
    assert not Lesson.objects.filter(is_demo=False).exists()
    assert not MediaAsset.objects.filter(is_demo=False).exists()
    for obj in [*Lesson.objects.all(), *Game.objects.all()]:
        assert services._readiness_errors(obj) == []
