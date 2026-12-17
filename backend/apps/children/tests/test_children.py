from datetime import date, timedelta

import pytest
from django.utils import timezone
from freezegun import freeze_time

from apps.accounts.services.consents import grant_consent
from apps.children.models import ChildLearningGoal, ChildProfile, ChildStatus
from apps.children.services import purge_deleted_children
from apps.core.models import AuditLog
from conftest import PRIVACY

pytestmark = pytest.mark.django_db


def months_ago(n: int) -> str:
    today = date.today()
    y, m = divmod(today.year * 12 + today.month - 1 - n, 12)
    return date(y, m + 1, 15).isoformat()


class TestCreate:
    def test_create_with_birth_month(self, ready_parent, login_as):
        response = login_as(ready_parent).post(
            "/api/v1/children",
            {
                "display_name": "  Bé  Na ",
                "birth_month": months_ago(50),
                "avatar_key": "panda",
                "goal_category_codes": ["math", "letters"],
            },
        )
        assert response.status_code == 201, response.content
        data = response.data
        assert data["display_name"] == "Bé Na"
        assert data["birth_month"].endswith("-01")  # only month + year kept
        assert data["age_group"] == "4-5" and data["age_group_overridden"] is False
        assert data["goals"] == ["math", "letters"]
        assert AuditLog.objects.filter(action="child.create").exists()

    def test_create_with_age_group_only(self, ready_parent, login_as):
        response = login_as(ready_parent).post(
            "/api/v1/children", {"display_name": "Bo", "age_group": "3-4", "avatar_key": "cat"}
        )
        assert response.status_code == 201
        assert response.data["birth_month"] is None

    def test_parent_override_of_age_group(self, ready_parent, login_as):
        response = login_as(ready_parent).post(
            "/api/v1/children",
            {
                "display_name": "Bo",
                "birth_month": months_ago(50),
                "age_group": "5-6",
                "avatar_key": "cat",
            },
        )
        assert response.data["age_group"] == "5-6" and response.data["age_group_overridden"]

    @pytest.mark.parametrize(
        "payload,field",
        [
            ({"display_name": "Bo", "avatar_key": "cat"}, "age_group"),
            ({"display_name": " ", "age_group": "3-4", "avatar_key": "cat"}, "display_name"),
            ({"display_name": "Bo", "age_group": "3-4", "avatar_key": "photo.jpg"}, "avatar_key"),
            (
                {"display_name": "Bo", "birth_month": months_ago(20), "avatar_key": "cat"},
                "birth_month",
            ),
            (
                {"display_name": "Bo", "birth_month": months_ago(100), "avatar_key": "cat"},
                "birth_month",
            ),
            ({"display_name": "x" * 31, "age_group": "3-4", "avatar_key": "cat"}, "display_name"),
            (
                {
                    "display_name": "Bo",
                    "age_group": "3-4",
                    "avatar_key": "cat",
                    "goal_category_codes": ["xyz"],
                },
                "category_codes",
            ),
            (
                {
                    "display_name": "Bo",
                    "age_group": "3-4",
                    "avatar_key": "cat",
                    "daily_minutes_limit": 2,
                },
                "daily_minutes_limit",
            ),
        ],
    )
    def test_validation(self, ready_parent, login_as, payload, field):
        response = login_as(ready_parent).post("/api/v1/children", payload)
        assert response.status_code == 400, response.content
        assert field in response.data["error"]["details"]
        assert not ChildProfile.objects.exists()

    def test_requires_consent(self, make_user, login_as):
        parent = make_user()
        response = login_as(parent).post(
            "/api/v1/children", {"display_name": "Bo", "age_group": "3-4", "avatar_key": "cat"}
        )
        assert response.status_code == 409
        assert response.data["error"]["details"]["reason"] == "consent_required"

    def test_requires_verified_email(self, make_user, login_as):
        parent = make_user(verified=False)
        grant_consent(parent, "child_data_processing", PRIVACY)
        response = login_as(parent).post(
            "/api/v1/children", {"display_name": "Bo", "age_group": "3-4", "avatar_key": "cat"}
        )
        assert response.status_code == 409

    def test_limit_of_six_profiles(self, ready_parent, login_as, make_child):
        for _ in range(6):
            make_child(ready_parent)
        response = login_as(ready_parent).post(
            "/api/v1/children", {"display_name": "Bo", "age_group": "3-4", "avatar_key": "cat"}
        )
        assert response.status_code == 409

    def test_teacher_cannot_create(self, teacher, login_as):
        response = login_as(teacher).post(
            "/api/v1/children", {"display_name": "Bo", "age_group": "3-4", "avatar_key": "cat"}
        )
        assert response.status_code == 403


class TestReadUpdate:
    def test_list_only_own_children(self, ready_parent, make_user, make_child, login_as):
        mine = make_child(ready_parent)
        make_child(make_user(email="other@example.com"))
        data = login_as(ready_parent).get("/api/v1/children").data
        assert [c["id"] for c in data] == [str(mine.pk)]

    def test_update_and_pause(self, ready_parent, make_child, login_as):
        child = make_child(ready_parent)
        client = login_as(ready_parent)
        response = client.patch(
            f"/api/v1/children/{child.pk}",
            {"display_name": "Bông", "status": "paused", "allow_adjacent_age": True},
        )
        assert response.status_code == 200
        assert response.data["status"] == "paused" and response.data["display_name"] == "Bông"
        assert (
            client.patch(f"/api/v1/children/{child.pk}", {"status": "deleted"}).status_code == 400
        )

    def test_birth_month_update_recomputes_group(self, ready_parent, make_child, login_as):
        child = make_child(ready_parent, age_group="3-4")
        response = login_as(ready_parent).patch(
            f"/api/v1/children/{child.pk}", {"birth_month": months_ago(65)}
        )
        assert response.data["age_group"] == "5-6"

    def test_effective_age_group_grows_with_child(self, ready_parent, make_child):
        with freeze_time("2026-01-10"):
            child = make_child(ready_parent, birth_month=date(2022, 3, 1), age_group="3-4")
            assert child.effective_age_group == "3-4"
        with freeze_time("2026-04-10"):
            assert child.effective_age_group == "4-5"

    def test_goals(self, ready_parent, make_child, login_as):
        child = make_child(ready_parent)
        client = login_as(ready_parent)
        response = client.put(
            f"/api/v1/children/{child.pk}/goals",
            {"category_codes": ["world", "math"]},
            format="json",
        )
        assert response.data["goals"] == ["world", "math"]
        assert ChildLearningGoal.objects.get(child=child, category__code="world").priority == 1
        dup = client.put(
            f"/api/v1/children/{child.pk}/goals",
            {"category_codes": ["math", "math"]},
            format="json",
        )
        assert dup.status_code == 400

    def test_avatars(self, ready_parent, login_as):
        keys = [a["key"] for a in login_as(ready_parent).get("/api/v1/avatars").data]
        assert "bear" in keys and len(keys) == 12


class TestIDOR:
    @pytest.mark.parametrize(
        "method,suffix,body",
        [
            ("get", "", None),
            ("patch", "", {"display_name": "Hacked"}),
            ("delete", "", None),
            ("post", "/restore", None),
            ("put", "/goals", {"category_codes": ["math"]}),
        ],
    )
    def test_other_parents_child_is_404(
        self, ready_parent, make_user, make_child, login_as, method, suffix, body
    ):
        victim = make_child(make_user(email="victim@example.com"), display_name="Victim")
        client = login_as(ready_parent)
        response = getattr(client, method)(
            f"/api/v1/children/{victim.pk}{suffix}", body, format="json"
        )
        assert response.status_code == 404
        victim.refresh_from_db()
        assert victim.display_name == "Victim" and victim.deleted_at is None

    def test_cannot_open_child_mode_for_other_child(
        self, ready_parent, make_user, make_child, login_as
    ):
        victim = make_child(make_user(email="victim@example.com"))
        response = login_as(ready_parent).post(
            "/api/v1/child-sessions", {"child_id": str(victim.pk)}
        )
        assert response.status_code == 404

    def test_cannot_attach_consent_to_other_child(
        self, ready_parent, make_user, make_child, login_as
    ):
        victim = make_child(make_user(email="victim@example.com"))
        response = login_as(ready_parent).post(
            "/api/v1/me/consents",
            {"consent_type": "ai_analysis", "policy_version": PRIVACY, "child_id": str(victim.pk)},
        )
        assert response.status_code == 404


class TestDelete:
    def test_soft_delete_restore(self, ready_parent, make_child, login_as):
        child = make_child(ready_parent)
        client = login_as(ready_parent)
        assert client.delete(f"/api/v1/children/{child.pk}").status_code == 204
        assert client.get(f"/api/v1/children/{child.pk}").status_code == 404
        assert client.get("/api/v1/children").data == []
        assert len(client.get("/api/v1/children?include_deleted=true").data) == 1
        restored = client.post(f"/api/v1/children/{child.pk}/restore")
        assert restored.status_code == 200 and restored.data["status"] == "active"

    def test_restore_after_grace_period_fails_and_purge(self, ready_parent, make_child, login_as):
        child = make_child(ready_parent)
        with freeze_time(timezone.now() - timedelta(days=31)):
            login_as(ready_parent).delete(f"/api/v1/children/{child.pk}")
        response = login_as(ready_parent).post(f"/api/v1/children/{child.pk}/restore")
        assert response.status_code == 409
        assert purge_deleted_children() == 1
        assert not ChildProfile.objects.filter(pk=child.pk).exists()
        assert AuditLog.objects.filter(action="child.purge", child_id=child.pk).exists()

    def test_permanent_delete(self, ready_parent, make_child, login_as):
        child = make_child(ready_parent)
        assert (
            login_as(ready_parent).delete(f"/api/v1/children/{child.pk}?permanent=true").status_code
            == 204
        )
        assert not ChildProfile.objects.filter(pk=child.pk).exists()
        assert AuditLog.objects.get(action="child.delete").child_id == child.pk

    def test_child_deleted_signal(self, ready_parent, make_child, login_as):
        from apps.children.signals import child_deleted

        seen = []
        handler = lambda sender, child, **kw: seen.append(child.pk)  # noqa: E731
        child_deleted.connect(handler)
        try:
            child = make_child(ready_parent)
            login_as(ready_parent).delete(f"/api/v1/children/{child.pk}")
        finally:
            child_deleted.disconnect(handler)
        assert seen == [child.pk]


class TestConsentAndExport:
    def test_withdrawing_child_consent_pauses_children_and_ends_child_mode(
        self, child_client, ready_parent
    ):
        parent_client, kid, child = child_client()
        assert kid.get("/api/v1/child/me").status_code == 200
        consent = ready_parent.consents.get(consent_type="child_data_processing")
        assert parent_client.post(f"/api/v1/me/consents/{consent.pk}/withdraw").status_code == 200
        child.refresh_from_db()
        assert child.status == ChildStatus.PAUSED
        assert kid.get("/api/v1/child/me").status_code == 401
        reactivate = parent_client.patch(f"/api/v1/children/{child.pk}", {"status": "active"})
        assert reactivate.status_code == 409

    def test_per_child_ai_consent(self, ready_parent, make_child, login_as):
        child = make_child(ready_parent)
        client = login_as(ready_parent)
        response = client.post(
            "/api/v1/me/consents",
            {"consent_type": "ai_analysis", "policy_version": PRIVACY, "child_id": str(child.pk)},
        )
        assert response.status_code == 201 and response.data["child_id"] == child.pk
        account_wide = client.post(
            "/api/v1/me/consents", {"consent_type": "ai_analysis", "policy_version": PRIVACY}
        )
        assert account_wide.status_code == 201  # separate scope
        wrong = client.post(
            "/api/v1/me/consents",
            {
                "consent_type": "marketing_email",
                "policy_version": PRIVACY,
                "child_id": str(child.pk),
            },
        )
        assert wrong.status_code == 400

    def test_export_contains_children(self, ready_parent, make_child):
        from apps.accounts.services.data_requests import build_export

        make_child(ready_parent, display_name="Na")
        export = build_export(ready_parent)
        assert export["sections"]["children"][0]["display_name"] == "Na"

    def test_account_deletion_removes_children(self, ready_parent, make_child):
        make_child(ready_parent)
        ready_parent.delete()
        assert not ChildProfile.objects.exists()
