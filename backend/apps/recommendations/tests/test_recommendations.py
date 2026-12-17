import uuid
from datetime import timedelta

import pytest
from django.contrib.auth.models import Group
from django.core.cache import cache
from django.utils import timezone

from apps.accounts.services.consents import grant_consent, withdraw_consent
from apps.learning.models import ContentStatus, HomeActivity, Lesson, Skill
from apps.notifications.models import Notification
from apps.progress.models import LearningResult
from apps.progress.services import classify
from apps.recommendations import services, tasks
from apps.recommendations.models import (
    AIExplanationTemplate,
    AIRecommendation,
    AIRuleSetting,
    RecStatus,
)
from conftest import PRIVACY

pytestmark = pytest.mark.django_db
B = "/api/v1/admin-api/ai"


@pytest.fixture
def catalog(db):
    """Published content in 2 areas, plus one lesson only for 5–6 year olds."""
    now = timezone.now()
    pub = {"status": ContentStatus.PUBLISHED, "published_at": now}
    counting = Skill.objects.get(code="math_counting")
    matching = Skill.objects.get(code="math_matching")
    letters = Skill.objects.filter(category__code="letters").order_by("sort_order").first()
    return {
        "count_easy": Lesson.objects.create(skill=counting, slug="d1", title="Đếm 1", **pub),
        "count_hard": Lesson.objects.create(
            skill=counting, slug="d2", title="Đếm 2", difficulty=2, **pub
        ),
        "matching": Lesson.objects.create(skill=matching, slug="g1", title="Ghép đôi", **pub),
        "letters": Lesson.objects.create(skill=letters, slug="c1", title="Chữ A", **pub),
        "too_old": Lesson.objects.create(
            skill=letters, slug="c2", title="Ghép vần", min_age_months=60, **pub
        ),
        "home": HomeActivity.objects.create(
            skill=counting,
            title="Đếm đồ chơi",
            steps=["Đếm"],
            safety_note="Người lớn ở cạnh bé.",
            **pub,
        ),
    }


def add_result(child, lesson, correct, total, days_ago=1):
    at = timezone.now() - timedelta(days=days_ago)
    items = [
        {
            "skill_id": str(lesson.skill_id),
            "correct": i < correct,
            "tries": 1 if i < correct else 2,
            "hint_used": False,
            "assessable": True,
        }
        for i in range(total)
    ]
    return LearningResult.objects.create(
        client_attempt_id=uuid.uuid4(),
        child=child,
        lesson=lesson,
        status="completed",
        total_items=total,
        correct_items=correct,
        total_tries=correct + 2 * (total - correct),
        hints_used=0,
        duration_ms=60000,
        item_details=items,
        started_at=at - timedelta(minutes=2),
        completed_at=at,
    )


def struggle(child, catalog):
    for days in (2, 3, 5, 8):
        add_result(child, catalog["count_easy"], 2, 5, days)


def url(child, suffix=""):
    return f"/api/v1/children/{child.pk}/recommendations{suffix}"


@pytest.fixture
def make_admin(make_user, login_as):
    def _make(*groups, email=None):
        user = make_user("admin", email=email or f"{'-'.join(groups) or 'none'}@aikids.vn")
        user.groups.set(Group.objects.filter(name__in=groups))
        return user, login_as(user)

    return _make


class TestParentApi:
    def test_without_consent_age_path_only(self, ready_parent, make_child, login_as, catalog):
        child = make_child(ready_parent)
        struggle(child, catalog)
        body = login_as(ready_parent).get(url(child)).data
        assert body["ai_enabled"] is False
        assert body["limitations"].startswith("Kết quả chỉ dựa trên")
        assert body["results"]
        for rec in body["results"]:
            assert rec["reason_code"] == "AGE_PATH"
            assert "n_items" not in rec["evidence"]
            assert rec["target"]["id"] != str(catalog["too_old"].pk)
        stored = AIRecommendation.objects.filter(child=child)
        assert all("n_items" not in r.evidence for r in stored)

    def test_with_consent_practice_more_first(self, ready_parent, make_child, login_as, catalog):
        child = make_child(ready_parent)
        grant_consent(ready_parent, "ai_analysis", PRIVACY, child=child)
        struggle(child, catalog)
        body = login_as(ready_parent).get(url(child)).data
        assert body["ai_enabled"] is True and body["data_window_days"] == 30
        first = body["results"][0]
        assert first["reason_code"] == "PRACTICE_MORE"
        assert first["evidence"]["n_attempts"] == 4 and first["evidence"]["n_items"] == 20
        assert "4 lượt (20 câu)" in first["explanation"]
        assert first["data_sufficiency"] == "medium"
        types = {r["rec_type"] for r in body["results"]}
        assert "home_activity" in types
        row = AIRecommendation.objects.get(pk=first["id"])
        assert row.rules_version == "rules-1"
        assert row.explanation_source == "template" and row.template_id
        assert row.evidence["settings_versions"]["min_items"] == 1
        assert row.evidence["level"] == "exploring"

    def test_consent_for_another_child_does_not_count(self, ready_parent, make_child, catalog):
        first, second = make_child(ready_parent), make_child(ready_parent, display_name="Na")
        grant_consent(ready_parent, "ai_analysis", PRIVACY, child=first)
        assert services.ai_enabled(first) and not services.ai_enabled(second)

    def test_dismiss_done_and_access(self, ready_parent, make_child, login_as, catalog, make_user):
        child = make_child(ready_parent)
        client = login_as(ready_parent)
        recs = client.get(url(child)).data["results"]
        hidden = recs[0]
        response = client.patch(url(child, f"/{hidden['id']}"), {"status": "dismissed"})
        assert response.status_code == 200 and response.data["status"] == "dismissed"
        assert (
            client.patch(url(child, f"/{recs[1]['id']}"), {"status": "done"}).data["status"]
            == "done"
        )
        assert (
            client.patch(url(child, f"/{recs[1]['id']}"), {"status": "active"}).status_code == 400
        )
        again = client.post(url(child, "/refresh")).data["results"]
        assert hidden["target"]["id"] not in [r["target"]["id"] for r in again]
        stranger = login_as(make_user(email="other@example.com"))
        assert stranger.get(url(child)).status_code == 404
        teacher = login_as(make_user("teacher", email="t@example.com"))
        assert teacher.get(url(child)).status_code == 403

    def test_refresh_is_rate_limited(self, ready_parent, make_child, login_as, catalog):
        child = make_child(ready_parent)
        client = login_as(ready_parent)
        assert client.post(url(child, "/refresh")).status_code == 200
        response = client.post(url(child, "/refresh"))
        assert response.status_code == 429
        assert response.data["error"]["code"] == "rate_limited"

    def test_withdrawing_consent_deletes_analysis(
        self, ready_parent, make_child, login_as, catalog
    ):
        child = make_child(ready_parent)
        consent, _ = grant_consent(ready_parent, "ai_analysis", PRIVACY, child=child)
        struggle(child, catalog)
        client = login_as(ready_parent)
        assert client.get(url(child)).data["results"][0]["reason_code"] == "PRACTICE_MORE"
        withdraw_consent(ready_parent, consent)
        assert not AIRecommendation.objects.filter(child=child).exists()
        body = client.get(url(child)).data
        assert body["ai_enabled"] is False
        assert {r["reason_code"] for r in body["results"]} == {"AGE_PATH"}

    def test_new_top_suggestion_notifies_once_a_day(self, ready_parent, make_child, catalog):
        child = make_child(ready_parent)
        grant_consent(ready_parent, "ai_analysis", PRIVACY, child=child)
        services.analyze_child(child)
        notes = Notification.objects.filter(recipient=ready_parent, kind="recommendation_new")
        assert notes.count() == 1
        assert notes.first().payload == {"child_id": str(child.pk)}
        struggle(child, catalog)
        services.analyze_child(child)  # top changes, but one notification a day is enough
        assert notes.count() == 1

    def test_removed_content_is_hidden(self, ready_parent, make_child, login_as, catalog):
        child = make_child(ready_parent)
        client = login_as(ready_parent)
        recs = client.get(url(child)).data["results"]
        lesson = Lesson.objects.get(pk=recs[0]["target"]["id"])
        AIRecommendation.objects.filter(lesson=lesson).update(lesson=None)
        ids = [r["id"] for r in client.get(url(child)).data["results"]]
        assert recs[0]["id"] not in ids

    def test_export_includes_recommendations(self, ready_parent, make_child, catalog):
        from apps.accounts.services.data_requests import build_export

        child = make_child(ready_parent)
        services.analyze_child(child)
        export = build_export(ready_parent)
        section = export["sections"]["ai_recommendations"]
        assert section and section[0]["child"] == child.display_name


class TestChildHome:
    def test_today_has_age_appropriate_play_only(self, child_client, catalog):
        _parent, client, child = child_client()
        body = client.get("/api/v1/child/home").data
        assert 1 <= len(body["today"]) <= 3
        for card in body["today"]:
            assert card["type"] in ("lesson", "game")
            assert card["id"] != str(catalog["too_old"].pk)
            assert card["recommendation_id"]
            assert card["completed"] is False

    def test_requires_child_token(self, login_as, ready_parent):
        assert login_as(ready_parent).get("/api/v1/child/home").status_code in (401, 403)

    def test_attempt_triggers_analysis(
        self, child_client, catalog, django_capture_on_commit_callbacks
    ):
        _parent, client, child = child_client()
        lesson = catalog["count_easy"]
        from apps.learning.models import LessonContent

        content = LessonContent.objects.create(
            lesson=lesson,
            position=1,
            interaction_type="choose_correct",
            config={
                "options": [{"id": "a", "text": "Ba"}, {"id": "b", "text": "Hai"}],
                "correct": ["a"],
            },
        )
        now = timezone.now()
        payload = {
            "client_attempt_id": str(uuid.uuid4()),
            "lesson_id": str(lesson.pk),
            "status": "completed",
            "started_at": (now - timedelta(minutes=1)).isoformat(),
            "completed_at": now.isoformat(),
            "items": [
                {
                    "content_ref": str(content.pk),
                    "answer": ["a"],
                    "tries": 1,
                    "hint_used": False,
                    "ms": 3000,
                }
            ],
        }
        with django_capture_on_commit_callbacks(execute=True):
            response = client.post("/api/v1/child/attempts", payload, format="json")
        assert response.status_code == 201, response.content
        recs = AIRecommendation.objects.filter(child=child, status=RecStatus.ACTIVE)
        assert recs.exists()
        # Just played: not suggested again within 24 hours.
        assert not recs.filter(lesson=lesson).exists()


class TestTasks:
    def test_nightly_run_and_purge(self, ready_parent, make_child, catalog):
        child = make_child(ready_parent)
        paused = make_child(ready_parent, display_name="Na", status="paused")
        assert tasks.analyze_all() == 1
        assert not AIRecommendation.objects.filter(child=paused).exists()
        old = AIRecommendation.objects.filter(child=child).first()
        AIRecommendation.objects.filter(pk=old.pk).update(
            status=RecStatus.SUPERSEDED, created_at=timezone.now() - timedelta(days=91)
        )
        AIRecommendation.objects.filter(child=child, status=RecStatus.ACTIVE).update(
            expires_at=timezone.now() - timedelta(minutes=1)
        )
        expired, purged = services.expire_and_purge()
        assert expired >= 1 and purged == 1
        assert tasks.analyze_child(str(child.pk)) > 0
        assert tasks.analyze_child(str(uuid.uuid4())) == 0
        assert tasks.analyze_children_of(str(ready_parent.pk)) == 2


class TestAdminTemplates:
    def test_list_and_permissions(self, make_admin):
        _, editor = make_admin("content_editor")
        body = editor.get(f"{B}/templates").data
        assert len(body["reasons"]) == 8 and body["variables"]
        assert sum(1 for t in body["results"] if t["status"] == "approved") == 16
        _, support = make_admin("support")
        assert support.get(f"{B}/templates").status_code == 403

    def test_draft_approve_replaces_current(self, make_admin):
        editor_user, editor = make_admin("content_editor")
        _, reviewer = make_admin("content_reviewer")
        bad = editor.post(
            f"{B}/templates",
            {"reason_code": "KEEP_GOING", "audience": "parent", "template_text": "Bé kém {ten}"},
        )
        assert bad.status_code == 400
        assert len(bad.data["error"]["details"]["template_text"]) == 2
        draft = editor.post(
            f"{B}/templates",
            {
                "reason_code": "KEEP_GOING",
                "audience": "parent",
                "template_text": "Bé luyện {skill_name} đều đặn. Thử tiếp {target_title} nhé.",
            },
        )
        assert draft.status_code == 201 and draft.data["version"] == 2
        assert draft.data["status"] == "draft"
        edited = editor.patch(
            f"{B}/templates/{draft.data['id']}",
            {"template_text": "Bé luyện {skill_name} đều. Tiếp theo: {target_title}."},
        )
        assert edited.status_code == 200
        assert editor.post(f"{B}/templates/{draft.data['id']}/approve").status_code == 403
        approved = reviewer.post(f"{B}/templates/{draft.data['id']}/approve")
        assert approved.status_code == 200 and approved.data["status"] == "approved"
        old = AIExplanationTemplate.objects.get(
            reason_code="KEEP_GOING", audience="parent", version=1
        )
        assert old.status == "retired"
        assert (
            editor.patch(f"{B}/templates/{draft.data['id']}", {"template_text": "x"}).status_code
            == 409
        )
        assert reviewer.post(f"{B}/templates/{draft.data['id']}/approve").status_code == 409
        assert reviewer.post(f"{B}/templates/{draft.data['id']}/nope").status_code == 400
        assert reviewer.post(f"{B}/templates/{draft.data['id']}/retire").status_code == 200

    def test_delete_draft_only(self, make_admin):
        _, editor = make_admin("content_editor")
        draft = editor.post(
            f"{B}/templates",
            {"reason_code": "REFRESH", "audience": "child", "template_text": "Ôn {target_title}"},
        ).data
        approved = AIExplanationTemplate.objects.filter(status="approved").first()
        assert editor.delete(f"{B}/templates/{approved.pk}").status_code == 409
        assert editor.delete(f"{B}/templates/{draft['id']}").status_code == 204

    def test_approved_template_is_used(self, make_admin, ready_parent, make_child, catalog):
        _, editor = make_admin("content_editor")
        _, reviewer = make_admin("content_reviewer")
        draft = editor.post(
            f"{B}/templates",
            {
                "reason_code": "AGE_PATH",
                "audience": "parent",
                "template_text": "Thử {target_title}!",
            },
        ).data
        reviewer.post(f"{B}/templates/{draft['id']}/approve")
        child = make_child(ready_parent)
        services.analyze_child(child)
        rec = AIRecommendation.objects.filter(child=child, audience="parent").first()
        assert rec.explanation.startswith("Thử ") and str(rec.template_id) == draft["id"]


class TestAdminSettings:
    def test_super_only_and_versioned(self, make_admin, ready_parent, make_child, catalog):
        _, reviewer = make_admin("content_reviewer")
        assert reviewer.get(f"{B}/settings").status_code == 403
        admin, boss = make_admin(email="boss@aikids.vn")
        admin.is_superuser = True
        admin.save()
        rows = {r["key"]: r for r in boss.get(f"{B}/settings").data["results"]}
        assert rows["min_items"]["value"] == 10 and rows["min_items"]["version"] == 1
        bad = boss.post(f"{B}/settings", {"key": "min_items", "value": 0}, format="json")
        assert bad.status_code == 400
        bad = boss.post(f"{B}/settings", {"key": "exploring_below", "value": 0.9}, format="json")
        assert bad.status_code == 400
        bad = boss.post(f"{B}/settings", {"key": "banned_terms", "value": ["kém"]}, format="json")
        assert bad.status_code == 400
        ok = boss.post(f"{B}/settings", {"key": "min_items", "value": 4}, format="json")
        assert ok.status_code == 200
        rows = {r["key"]: r for r in ok.data["results"]}
        assert rows["min_items"]["value"] == 4 and rows["min_items"]["version"] == 2
        assert AIRuleSetting.objects.filter(key="min_items").count() == 2
        # The progress dashboard follows the same thresholds.
        level = classify(attempts=3, items=5, accuracy=0.7, first_try_rate=0.5, days=1)
        assert level == "progressing"
        from apps.core.models import AuditLog

        assert AuditLog.objects.filter(action="ai_settings.update").exists()

    def test_preview(self, make_admin):
        admin, boss = make_admin(email="boss@aikids.vn")
        admin.is_superuser = True
        admin.save()
        body = boss.post(f"{B}/preview", {}, format="json").data
        assert body["passed"] is True and len(body["scenarios"]) == 8
        strict = boss.post(f"{B}/preview", {"settings": {"parent_count": 1}}, format="json").data
        assert all(len(s["parent"]) <= 1 for s in strict["scenarios"])
        bad = boss.post(f"{B}/preview", {"settings": {"min_items": -1}}, format="json")
        assert bad.status_code == 400
        template = AIExplanationTemplate.objects.create(
            reason_code="EXPLORE_NEW",
            audience="parent",
            version=9,
            template_text="Mới: {target_title}",
        )
        body = boss.post(f"{B}/preview", {"template_id": str(template.pk)}, format="json").data
        assert body["template"]["id"] == str(template.pk)
        explore = next(s for s in body["scenarios"] if s["key"] == "new_child")
        assert explore["parent"][0]["explanation"].startswith("Mới: ")
        cache.clear()
