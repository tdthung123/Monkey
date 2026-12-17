import uuid
from datetime import timedelta

import pytest
from django.core.management import call_command
from django.utils import timezone

from apps.games.models import Game, GameLevel
from apps.learning.media import store_media
from apps.learning.models import ContentStatus, LearningCategory, Lesson, LessonContent, Skill
from apps.progress import grading, services
from apps.progress.models import GameSession, LearningResult, SkillLevel, SkillProgress

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64
pytestmark = pytest.mark.django_db


# --------------------------------------------------------------------------------------
# Fixtures: one published lesson (3 activities) and one game with 2 levels
# --------------------------------------------------------------------------------------
@pytest.fixture
def content(db):
    image = store_media(PNG, kind="image", license_note="Tự vẽ")
    img = str(image.pk)
    counting = Skill.objects.get(code="math_counting")
    feelings = Skill.objects.get(code="emotions_recognition")
    now = timezone.now()
    published = {"status": ContentStatus.PUBLISHED, "published_at": now}
    lesson = Lesson.objects.create(skill=counting, slug="dem", title="Đếm", **published)
    c1 = LessonContent.objects.create(
        lesson=lesson,
        position=1,
        interaction_type="counting",
        config={"object_image_id": img, "count": 3, "options": [2, 3, 4]},
    )
    c2 = LessonContent.objects.create(
        lesson=lesson,
        position=2,
        interaction_type="choose_correct",
        config={
            "options": [{"id": "a", "text": "Ba"}, {"id": "b", "text": "Hai"}],
            "correct": ["a"],
        },
    )
    c3 = LessonContent.objects.create(
        lesson=lesson,
        position=3,
        interaction_type="sorting",
        config={
            "groups": [{"id": "g1", "label": "Nhiều"}, {"id": "g2", "label": "Ít"}],
            "items": [
                {"id": "x", "text": "5", "group": "g1"},
                {"id": "y", "text": "1", "group": "g2"},
            ],
        },
    )
    lesson2 = Lesson.objects.create(
        skill=counting, slug="dem-2", title="Đếm tiếp", difficulty=2, **published
    )
    feelings_lesson = Lesson.objects.create(skill=feelings, slug="vui", title="Vui", **published)
    f1 = LessonContent.objects.create(
        lesson=feelings_lesson,
        position=1,
        interaction_type="choose_correct",
        config={
            "options": [{"id": "a", "text": "Vui"}, {"id": "b", "text": "Buồn"}],
            "correct": ["a"],
        },
    )
    game = Game.objects.create(
        skill=counting, game_type="counting", slug="g", title="Đếm táo", **published
    )
    item = {"object_image_id": img, "count": 2, "options": [1, 2, 3]}
    level1 = GameLevel.objects.create(
        game=game,
        level_number=1,
        items_count=2,
        config={"items": [{"id": "q1", **item}, {"id": "q2", **item, "count": 3}]},
    )
    level2 = GameLevel.objects.create(
        game=game, level_number=2, items_count=1, config={"items": [{"id": "q1", **item}]}
    )
    return {
        "lesson": lesson,
        "contents": (c1, c2, c3),
        "lesson2": lesson2,
        "feelings": feelings_lesson,
        "f1": f1,
        "game": game,
        "levels": (level1, level2),
    }


def lesson_payload(content, *, answers=None, status="completed", attempt_id=None, **extra):
    c1, c2, c3 = content["contents"]
    answers = answers or ([3], ["a"], {"x": "g1", "y": "g2"})
    now = timezone.now()
    data = {
        "client_attempt_id": str(attempt_id or uuid.uuid4()),
        "lesson_id": str(content["lesson"].pk),
        "status": status,
        "started_at": (now - timedelta(minutes=3)).isoformat(),
        "completed_at": now.isoformat(),
        "items": [
            {"content_ref": str(c.pk), "answer": a, "tries": 1, "hint_used": False, "ms": 4000}
            for c, a in zip((c1, c2, c3), answers, strict=False)
        ],
    }
    data.update(extra)
    return data


# --------------------------------------------------------------------------------------
# Grading
# --------------------------------------------------------------------------------------
class TestGrading:
    def test_each_interaction_type(self):
        g = grading.grade
        assert g("choose_correct", {"correct": ["a", "b"]}, ["b", "a"])
        assert not g("choose_correct", {"correct": ["a"]}, ["a", "a"])
        assert g("listen_choose", {"correct": ["b"]}, ["b"])
        assert g("counting", {"count": 4}, [4]) and not g("counting", {"count": 4}, [3])
        assert g("drag_match", {"pairs": [{"id": "p"}, {"id": "q"}]}, {"p": "p", "q": "q"})
        assert not g("drag_match", {"pairs": [{"id": "p"}, {"id": "q"}]}, {"p": "q", "q": "p"})
        sorting = {"items": [{"id": "x", "group": "g1"}]}
        assert g("sorting", sorting, {"x": "g1"}) and not g("sorting", sorting, {"x": "g2"})
        assert g("memory_flip", {"pairs": [{"id": "p"}, {"id": "q"}]}, ["q", "p"])
        assert not g("memory_flip", {"pairs": [{"id": "p"}, {"id": "q"}]}, ["p"])
        assert g("spot_difference", {"differences": [{"id": "d1"}]}, ["d1"])
        assert g("jigsaw", {}, {"completed": True}) and not g("jigsaw", {}, {"completed": False})

    @pytest.mark.parametrize(
        ("kind", "answer"),
        [
            ("counting", ["3"]),
            ("counting", [True]),
            ("choose_correct", "a"),
            ("sorting", ["x"]),
            ("jigsaw", {"completed": "yes"}),
        ],
    )
    def test_malformed_answers(self, kind, answer):
        with pytest.raises(grading.AnswerFormatError):
            grading.grade(kind, {"count": 3, "correct": ["a"], "items": []}, answer)


# --------------------------------------------------------------------------------------
# Attempts
# --------------------------------------------------------------------------------------
class TestAttempts:
    def test_lesson_attempt_is_regraded_and_idempotent(self, child_client, content):
        _, client, child = child_client()
        payload = lesson_payload(content, answers=([3], ["b"], {"x": "g1", "y": "g2"}))
        first = client.post("/api/v1/child/attempts", payload, format="json")
        assert first.status_code == 201, first.content
        # The server grades: activity 2 is wrong whatever the client believes.
        assert first.data["correct_items"] == 2 and first.data["total_items"] == 3
        assert first.data["sticker"]["key"] in services.STICKERS
        assert first.data["next"] == {"type": "lesson", "id": str(content["lesson2"].pk)}
        again = client.post("/api/v1/child/attempts", payload, format="json")
        assert again.status_code == 200 and again.data == first.data
        assert LearningResult.objects.count() == 1
        result = LearningResult.objects.get()
        assert result.child == child and result.duration_ms == pytest.approx(180_000, abs=2)

    def test_completed_lesson_needs_every_activity(self, child_client, content):
        _, client, _ = child_client()
        payload = lesson_payload(content)
        payload["items"] = payload["items"][:2]
        response = client.post("/api/v1/child/attempts", payload, format="json")
        assert response.status_code == 400
        payload["status"] = "abandoned"
        response = client.post("/api/v1/child/attempts", payload, format="json")
        assert response.status_code == 201 and response.data["sticker"] is None

    @pytest.mark.parametrize(
        "mutate",
        [
            lambda p: p["items"][0].update(content_ref="nope"),
            lambda p: p["items"][1].update(content_ref=p["items"][0]["content_ref"]),
            lambda p: p["items"][0].update(answer="3"),
            lambda p: p["items"][0].update(tries=0),
            lambda p: p.update(completed_at=(timezone.now() + timedelta(hours=1)).isoformat()),
            lambda p: p.update(started_at=(timezone.now() - timedelta(hours=2)).isoformat()),
            lambda p: p.update(game_session_id=str(uuid.uuid4())),
        ],
    )
    def test_invalid_payloads(self, child_client, content, mutate):
        _, client, _ = child_client()
        payload = lesson_payload(content)
        mutate(payload)
        assert client.post("/api/v1/child/attempts", payload, format="json").status_code == 400
        assert not LearningResult.objects.exists()

    def test_attempt_id_of_another_child_conflicts(
        self, child_client, make_child, ready_parent, content
    ):
        _, client_a, _ = child_client()
        _, client_b, _ = child_client(make_child(ready_parent, display_name="Na"))
        payload = lesson_payload(content)
        assert client_a.post("/api/v1/child/attempts", payload, format="json").status_code == 201
        response = client_b.post("/api/v1/child/attempts", payload, format="json")
        assert response.status_code == 409

    def test_lesson_outside_age_range_is_404(self, child_client, content):
        lesson = content["lesson"]
        lesson.min_age_months, lesson.max_age_months = 72, 84
        lesson.save()
        _, client, _ = child_client()  # child is 4–5
        response = client.post("/api/v1/child/attempts", lesson_payload(content), format="json")
        assert response.status_code == 404

    def test_game_flow(self, child_client, content):
        _, client, child = child_client()
        level1, level2 = content["levels"]
        start = client.post(
            "/api/v1/child/game-sessions",
            {"game_id": str(content["game"].pk), "level_id": str(level1.pk)},
            format="json",
        )
        assert start.status_code == 201 and start.data["status"] == "in_progress"
        now = timezone.now()
        payload = {
            "client_attempt_id": str(uuid.uuid4()),
            "game_id": str(content["game"].pk),
            "game_session_id": start.data["id"],
            "status": "completed",
            "started_at": (now - timedelta(minutes=1)).isoformat(),
            "completed_at": now.isoformat(),
            "items": [
                {"content_ref": "q1", "answer": [2], "tries": 1, "ms": 2000},
                {"content_ref": "q2", "answer": [2], "tries": 2, "hint_used": True, "ms": 5000},
            ],
        }
        response = client.post("/api/v1/child/attempts", payload, format="json")
        assert response.status_code == 201, response.content
        assert response.data["correct_items"] == 1
        assert response.data["next"]["level_id"] == str(level2.pk)
        session = GameSession.objects.get()
        assert session.status == "completed" and session.ended_at
        # A second result for the same session is refused.
        payload["client_attempt_id"] = str(uuid.uuid4())
        assert client.post("/api/v1/child/attempts", payload, format="json").status_code == 409

    def test_level_of_another_game_and_abandon(self, child_client, content):
        _, client, _ = child_client()
        other = Game.objects.create(
            skill=content["game"].skill,
            game_type="counting",
            slug="o",
            title="O",
            status=ContentStatus.PUBLISHED,
            published_at=timezone.now(),
        )
        bad = client.post(
            "/api/v1/child/game-sessions",
            {"game_id": str(other.pk), "level_id": str(content["levels"][0].pk)},
            format="json",
        )
        assert bad.status_code == 404
        start = client.post(
            "/api/v1/child/game-sessions",
            {"game_id": str(content["game"].pk), "level_id": str(content["levels"][0].pk)},
            format="json",
        )
        url = f"/api/v1/child/game-sessions/{start.data['id']}"
        assert (
            client.patch(url, {"status": "abandoned"}, format="json").data["status"] == "abandoned"
        )
        assert client.patch(url, {"status": "abandoned"}, format="json").status_code == 409

    def test_session_of_another_child_is_404(self, child_client, make_child, ready_parent, content):
        _, client_a, child_a = child_client()
        _, client_b, _ = child_client(make_child(ready_parent, display_name="Na"))
        session = GameSession.objects.create(
            child=child_a, game=content["game"], level=content["levels"][0]
        )
        url = f"/api/v1/child/game-sessions/{session.pk}"
        assert client_b.patch(url, {"status": "abandoned"}, format="json").status_code == 404

    def test_stale_sessions_are_abandoned(self, make_child, ready_parent, content):
        child = make_child(ready_parent)
        old = GameSession.objects.create(
            child=child,
            game=content["game"],
            level=content["levels"][0],
            started_at=timezone.now() - timedelta(hours=3),
        )
        fresh = GameSession.objects.create(
            child=child, game=content["game"], level=content["levels"][0]
        )
        assert services.abandon_stale_sessions() == 1
        old.refresh_from_db()
        fresh.refresh_from_db()
        assert old.status == "abandoned" and fresh.status == "in_progress"

    def test_parent_token_cannot_post_attempts(self, child_client, content):
        parent_client, _, _ = child_client()
        response = parent_client.post(
            "/api/v1/child/attempts", lesson_payload(content), format="json"
        )
        assert response.status_code == 401


# --------------------------------------------------------------------------------------
# Skill progress
# --------------------------------------------------------------------------------------
class TestSkillProgress:
    def test_classify_rule(self):
        c = services.classify
        assert c(attempts=2, items=20, accuracy=1.0, first_try_rate=1, days=3) == "insufficient"
        assert c(attempts=3, items=9, accuracy=1.0, first_try_rate=1, days=3) == "insufficient"
        assert c(attempts=3, items=10, accuracy=0.5, first_try_rate=1, days=3) == "exploring"
        assert c(attempts=3, items=10, accuracy=0.7, first_try_rate=1, days=3) == "progressing"
        assert c(attempts=3, items=10, accuracy=0.9, first_try_rate=0.5, days=3) == "progressing"
        assert c(attempts=3, items=10, accuracy=0.9, first_try_rate=0.8, days=1) == "progressing"
        assert c(attempts=3, items=10, accuracy=0.9, first_try_rate=0.8, days=2) == "mastered"

    def test_updates_after_attempts_and_ignores_emotions(self, child_client, content):
        _, client, child = child_client()
        for _ in range(4):
            client.post("/api/v1/child/attempts", lesson_payload(content), format="json")
        row = SkillProgress.objects.get(child=child, skill__code="math_counting")
        assert (row.attempts_count, row.items_total, row.items_correct) == (4, 12, 12)
        assert row.recent_accuracy == 1 and row.days_practiced == 1
        # Perfect but all on one day: not yet "mastered" (needs ≥ 2 days).
        assert row.level == SkillLevel.PROGRESSING
        f1 = content["f1"]
        now = timezone.now()
        response = client.post(
            "/api/v1/child/attempts",
            {
                "client_attempt_id": str(uuid.uuid4()),
                "lesson_id": str(content["feelings"].pk),
                "status": "completed",
                "started_at": (now - timedelta(minutes=1)).isoformat(),
                "completed_at": now.isoformat(),
                "items": [{"content_ref": str(f1.pk), "answer": ["b"], "tries": 1, "ms": 900}],
            },
            format="json",
        )
        # Emotion activities: participation only, never assessed (FR-EMO-03, BR-07).
        assert response.data["participation_only"] is True
        assert response.data["correct_items"] is None
        assert not SkillProgress.objects.filter(skill__code="emotions_recognition").exists()

    def test_recompute_command_rebuilds_from_results(self, child_client, content):
        _, client, child = child_client()
        client.post("/api/v1/child/attempts", lesson_payload(content), format="json")
        SkillProgress.objects.all().delete()
        call_command("recompute_skill_progress", verbosity=0)
        row = SkillProgress.objects.get(child=child)
        assert row.items_total == 3 and row.level == SkillLevel.INSUFFICIENT


# --------------------------------------------------------------------------------------
# Dashboard
# --------------------------------------------------------------------------------------
class TestDashboard:
    def test_parent_reads_progress(self, child_client, content):
        parent_client, client, child = child_client()
        client.post(
            "/api/v1/child/attempts",
            lesson_payload(content, answers=([2], ["a"], {"x": "g1", "y": "g2"})),
            format="json",
        )
        base = f"/api/v1/children/{child.pk}"
        summary = parent_client.get(f"{base}/progress/summary").data
        assert summary["attempts"] == 1 and summary["days_learned"] == 1
        math = next(c for c in summary["by_category"] if c["code"] == "math")
        assert (math["items_total"], math["items_correct"]) == (3, 2)
        emotions = next(c for c in summary["by_category"] if c["code"] == "emotions")
        assert emotions["items_total"] is None
        skills = parent_client.get(f"{base}/progress/skills").data
        assert skills[0]["skill"]["code"] == "math_counting"
        assert skills[0]["level"] == "insufficient" and skills[0]["items_total"] == 3
        series = parent_client.get(f"{base}/progress/timeseries?period=week&skill=math_counting")
        assert series.status_code == 200
        assert sum(p["attempts"] for p in series.data["points"]) == 1
        results = parent_client.get(f"{base}/results?type=lesson&category=math").data
        assert results["count"] == 1
        detail = parent_client.get(f"{base}/results/{results['results'][0]['id']}").data
        assert [i["correct"] for i in detail["items"]] == [False, True, True]
        assert parent_client.get(f"{base}/results?type=game").data["count"] == 0

    def test_achievements(self, child_client, content):
        _, client, _ = child_client()
        for _ in range(2):
            client.post("/api/v1/child/attempts", lesson_payload(content), format="json")
        data = client.get("/api/v1/child/achievements").data
        assert data["total_stickers"] == 2 and data["days_learned"] == 1
        assert len(data["recent"]) == 2

    def test_bad_ranges(self, child_client):
        parent_client, _, child = child_client()
        base = f"/api/v1/children/{child.pk}/progress"
        assert parent_client.get(f"{base}/summary?from=2026-12-10&to=2026-12-01").status_code == 400
        assert parent_client.get(f"{base}/summary?from=2024-01-01&to=2026-01-01").status_code == 400
        assert parent_client.get(f"{base}/timeseries?period=year").status_code == 400

    def test_idor_and_roles(self, child_client, make_user, login_as, teacher, content):
        _, _, child = child_client()
        other = login_as(make_user(email="other@example.com"))
        teacher_client = login_as(teacher)
        for path in ("progress/summary", "progress/skills", "progress/timeseries", "results"):
            assert other.get(f"/api/v1/children/{child.pk}/{path}").status_code == 404
            # Teachers see nothing without a permission granted by the parent.
            assert teacher_client.get(f"/api/v1/children/{child.pk}/{path}").status_code == 404

    def test_data_export_includes_learning(self, child_client, content, ready_parent):
        from apps.progress.exporters import export_learning

        _, client, child = child_client()
        client.post("/api/v1/child/attempts", lesson_payload(content), format="json")
        [row] = export_learning(ready_parent)
        assert row["child_id"] == str(child.pk) and len(row["results"]) == 1
        assert row["skill_progress"][0]["skill__code"] == "math_counting"

    def test_category_lookup_exists(self):
        assert LearningCategory.objects.filter(code="math").exists()


class TestChildAreaProgress:
    """Stars on cards (S-43), finished levels (S-45) and today's minutes (S-49)."""

    def test_completed_flags_and_minutes_today(self, child_client, content):
        _, client, _ = child_client()
        me = client.get("/api/v1/child/me")
        assert me.data["minutes_today"] == 0
        items = client.get("/api/v1/child/categories/math/items").data
        assert all(not x["completed"] for x in [*items["lessons"], *items["games"]])

        assert (
            client.post(
                "/api/v1/child/attempts", lesson_payload(content), format="json"
            ).status_code
            == 201
        )
        level1, level2 = content["levels"]
        start = client.post(
            "/api/v1/child/game-sessions",
            {"game_id": str(content["game"].pk), "level_id": str(level1.pk)},
            format="json",
        )
        now = timezone.now()
        done = client.post(
            "/api/v1/child/attempts",
            {
                "client_attempt_id": str(uuid.uuid4()),
                "game_id": str(content["game"].pk),
                "game_session_id": start.data["id"],
                "status": "completed",
                "started_at": (now - timedelta(minutes=2)).isoformat(),
                "completed_at": now.isoformat(),
                "items": [
                    {"content_ref": "q1", "answer": [2], "tries": 1, "ms": 2000},
                    {"content_ref": "q2", "answer": [3], "tries": 1, "ms": 2000},
                ],
            },
            format="json",
        )
        assert done.status_code == 201, done.content

        items = client.get("/api/v1/child/categories/math/items").data
        lessons = {x["id"]: x["completed"] for x in items["lessons"]}
        assert lessons[str(content["lesson"].pk)] is True
        assert lessons[str(content["lesson2"].pk)] is False
        assert items["games"][0]["completed"] is True

        game = client.get(f"/api/v1/child/games/{content['game'].pk}").data
        levels = {x["id"]: x["completed"] for x in game["levels"]}
        assert levels == {str(level1.pk): True, str(level2.pk): False}

        assert client.get("/api/v1/child/me").data["minutes_today"] == 5
