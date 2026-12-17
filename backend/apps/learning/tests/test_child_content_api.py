import pytest
from django.core.management import call_command
from django.utils import timezone

from apps.emotions.content import NON_DIAGNOSTIC_NOTICE
from apps.games.models import Game
from apps.learning.models import ContentStatus, HomeActivity, Lesson

pytestmark = pytest.mark.django_db


@pytest.fixture
def demo(db):
    call_command("seed_demo_content")


def test_categories(child_client, demo):
    _, kid, _ = child_client()
    codes = [c["code"] for c in kid.get("/api/v1/child/categories").data]
    assert codes == ["letters", "math", "colors_shapes", "world", "thinking", "emotions"]


def test_category_items_only_published_and_age_appropriate(
    child_client, demo, make_child, ready_parent
):
    lesson = Lesson.objects.get(slug="demo-mau-sac")
    Lesson.objects.filter(slug__in=["demo-dem-hinh", "demo-hinh-va-mau"]).update(
        status=ContentStatus.DRAFT
    )
    Game.objects.filter(slug="demo-lat-the").update(status=ContentStatus.DRAFT)
    _, kid, _ = child_client(make_child(ready_parent, age_group="3-4"))
    data = kid.get("/api/v1/child/categories/colors_shapes/items").data
    assert [x["id"] for x in data["lessons"]] == [str(lesson.pk)]
    assert data["games"][0]["game_type"] == "shape_recognition"
    assert set(data["media"]) == {
        str(lesson.cover_image_id),
        str(Game.objects.get(slug="demo-tim-hinh").cover_image_id),
    }
    math = kid.get("/api/v1/child/categories/math/items").data
    assert math["lessons"] == []  # draft hidden

    # Content restricted to 5–6 year olds is hidden from a 3–4 year old ...
    Lesson.objects.filter(pk=lesson.pk).update(min_age_months=60, max_age_months=84)
    assert kid.get("/api/v1/child/categories/colors_shapes/items").data["lessons"] == []
    assert kid.get(f"/api/v1/child/lessons/{lesson.pk}").status_code == 404


def test_adjacent_age_setting(child_client, demo, make_child, ready_parent):
    lesson = Lesson.objects.get(slug="demo-mau-sac")
    Lesson.objects.filter(pk=lesson.pk).update(min_age_months=48, max_age_months=59)
    child = make_child(ready_parent, age_group="3-4", allow_adjacent_age=True)
    _, kid, _ = child_client(child)
    assert kid.get(f"/api/v1/child/lessons/{lesson.pk}").status_code == 200


def test_lesson_detail_has_activities_and_media(child_client, demo):
    _, kid, _ = child_client()
    lesson = Lesson.objects.get(slug="demo-mau-sac")
    data = kid.get(f"/api/v1/child/lessons/{lesson.pk}").data
    assert len(data["activities"]) == 3
    first = data["activities"][0]
    assert first["interaction_type"] == "choose_correct" and first["config"]["correct"]
    for option in first["config"]["options"]:
        assert data["media"][option["image_id"]]["url"]


def test_unknown_or_draft_lesson_is_404(child_client, demo):
    _, kid, _ = child_client()
    lesson = Lesson.objects.get(slug="demo-mau-sac")
    Lesson.objects.filter(pk=lesson.pk).update(status=ContentStatus.ARCHIVED)
    assert kid.get(f"/api/v1/child/lessons/{lesson.pk}").status_code == 404
    assert kid.get("/api/v1/child/categories/khong-co/items").status_code == 404


def test_game_detail(child_client, demo):
    _, kid, _ = child_client()
    game = Game.objects.get(slug="demo-tim-hinh")
    data = kid.get(f"/api/v1/child/games/{game.pk}").data
    assert data["interaction_type"] == "choose_correct"
    assert [lvl["level_number"] for lvl in data["levels"]] == [1, 2]
    assert len(data["media"]) >= 3


def test_emotions(child_client, demo):
    _, kid, _ = child_client()
    data = kid.get("/api/v1/child/emotions").data
    assert data["notice"] == NON_DIAGNOSTIC_NOTICE
    assert [e["code"] for e in data["emotions"]] == [
        "happy",
        "sad",
        "angry",
        "scared",
        "surprised",
    ]
    happy = data["emotions"][0]
    assert happy["activities"][0]["activity_kind"] == "story"


def test_parent_cannot_call_child_content(ready_parent, login_as, demo):
    assert login_as(ready_parent).get("/api/v1/child/categories").status_code == 401


def test_english_translation(child_client, demo):
    _, kid, _ = child_client()
    data = kid.get("/api/v1/child/categories", HTTP_ACCEPT_LANGUAGE="en").data
    assert data[1]["name"] == "Basic maths"


class TestHomeActivities:
    def test_list_filters_and_detail(self, ready_parent, login_as, demo):
        client = login_as(ready_parent)
        data = client.get("/api/v1/home-activities").data
        assert data["count"] == 1
        assert client.get("/api/v1/home-activities?category=letters").data["count"] == 0
        assert client.get("/api/v1/home-activities?search=đồ chơi").data["count"] == 1
        assert client.get("/api/v1/home-activities?age_group=5-6").data["count"] == 1
        activity_id = data["results"][0]["id"]
        detail = client.get(f"/api/v1/home-activities/{activity_id}").data
        assert detail["steps"] and detail["safety_note"]
        assert "steps" not in data["results"][0]

    def test_draft_hidden_and_teacher_allowed(self, teacher, login_as, demo):
        HomeActivity.objects.update(status=ContentStatus.DRAFT)
        client = login_as(teacher)
        assert client.get("/api/v1/home-activities").data["count"] == 0
        activity = HomeActivity.objects.get()
        assert client.get(f"/api/v1/home-activities/{activity.pk}").status_code == 404

    def test_anonymous_rejected(self, api, demo):
        assert api.get("/api/v1/home-activities").status_code == 401


def test_public_endpoints(api, demo):
    assert len(api.get("/api/v1/public/categories").data) == 6
    stats = api.get("/api/v1/public/stats").data
    # Demo content is never counted in public statistics.
    assert stats == {"categories": 6, "lessons": 0, "games": 0, "home_activities": 0}
    Lesson.objects.update(is_demo=False, published_at=timezone.now())
    assert api.get("/api/v1/public/stats").data["lessons"] == 4
