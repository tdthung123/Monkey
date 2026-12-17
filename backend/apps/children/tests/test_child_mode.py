import pytest
from freezegun import freeze_time

from apps.core.models import AuditLog

pytestmark = pytest.mark.django_db
GATE = {"HTTP_X_REQUESTED_WITH": "XMLHttpRequest"}


def test_open_child_mode_and_use_child_api(child_client):
    _, kid, child = child_client()
    me = kid.get("/api/v1/child/me")
    assert me.status_code == 200
    assert me.data["display_name"] == child.display_name
    assert "parent" not in me.data and "email" not in str(me.data)
    assert AuditLog.objects.filter(action="child_session.start", child_id=child.pk).exists()


def test_child_token_cannot_use_parent_api(child_client):
    _, kid, _ = child_client()
    for path in ("/api/v1/me", "/api/v1/children", "/api/v1/me/consents"):
        response = kid.get(path)
        assert response.status_code == 403, path


def test_parent_token_cannot_use_child_api(ready_parent, login_as):
    assert login_as(ready_parent).get("/api/v1/child/me").status_code == 401


def test_requires_pin(make_user, make_child, login_as):
    from apps.accounts.services.consents import grant_consent
    from conftest import PRIVACY

    parent = make_user()
    grant_consent(parent, "child_data_processing", PRIVACY)
    child = make_child(parent)
    response = login_as(parent).post("/api/v1/child-sessions", {"child_id": str(child.pk)})
    assert response.status_code == 409
    assert response.data["error"]["details"]["reason"] == "pin_required"


def test_paused_child_cannot_open_and_token_stops(child_client):
    parent_client, kid, child = child_client()
    parent_client.patch(f"/api/v1/children/{child.pk}", {"status": "paused"})
    assert kid.get("/api/v1/child/me").status_code == 401
    again = parent_client.post("/api/v1/child-sessions", {"child_id": str(child.pk)})
    assert again.status_code == 409


def test_child_token_expires_after_4_hours(child_client):
    with freeze_time("2026-06-01 08:00:00"):
        _, kid, _ = child_client()
    with freeze_time("2026-06-01 11:59:00"):
        # Parent session (7 days) is still alive: only the child token lifetime matters.
        assert kid.get("/api/v1/child/me").status_code == 200
    with freeze_time("2026-06-01 12:00:30"):
        assert kid.get("/api/v1/child/me").status_code == 401


def test_parent_logout_ends_child_mode(child_client):
    parent_client, kid, _ = child_client()
    parent_client.post("/api/v1/auth/logout")
    assert kid.get("/api/v1/child/me").status_code == 401


class TestParentGate:
    def test_correct_pin_returns_parent_tokens_and_closes_child_mode(self, child_client):
        with freeze_time("2026-06-01 08:00:00"):
            parent_client, kid, _ = child_client()
        with freeze_time("2026-06-01 08:10:00"):
            response = parent_client.post("/api/v1/auth/parent-gate", {"pin": "2580"}, **GATE)
            assert response.status_code == 200
            assert response.data["access"] and response.cookies["aikids_refresh"].value
            assert kid.get("/api/v1/child/me").status_code == 401
            assert AuditLog.objects.filter(action="child_session.end").exists()

    def test_wrong_pin_and_lockout(self, child_client, ready_parent):
        parent_client, _, _ = child_client()
        for _ in range(5):
            response = parent_client.post("/api/v1/auth/parent-gate", {"pin": "1111"}, **GATE)
            assert response.status_code == 400
        locked = parent_client.post("/api/v1/auth/parent-gate", {"pin": "2580"}, **GATE)
        assert locked.status_code == 429
        ready_parent.refresh_from_db()
        assert ready_parent.pin_locked_until is not None

    def test_lock_expires_after_5_minutes(self, child_client):
        with freeze_time("2026-06-01 08:00:00"):
            parent_client, _, _ = child_client()
            for _ in range(5):
                parent_client.post("/api/v1/auth/parent-gate", {"pin": "1111"}, **GATE)
        with freeze_time("2026-06-01 08:05:30"):
            ok = parent_client.post("/api/v1/auth/parent-gate", {"pin": "2580"}, **GATE)
            assert ok.status_code == 200

    def test_requires_csrf_header_and_cookie(self, child_client, api):
        parent_client, _, _ = child_client()
        assert parent_client.post("/api/v1/auth/parent-gate", {"pin": "2580"}).status_code == 403
        assert api.post("/api/v1/auth/parent-gate", {"pin": "2580"}, **GATE).status_code == 401

    def test_pin_format(self, child_client):
        parent_client, _, _ = child_client()
        response = parent_client.post("/api/v1/auth/parent-gate", {"pin": "ab"}, **GATE)
        assert response.status_code == 400


class TestRefreshWhileChildModeOpen:
    """A reload in child mode must not get parent tokens back without the PIN."""

    def test_refresh_refused_until_pin_gate(self, child_client):
        parent_client, _, _ = child_client()
        refused = parent_client.post("/api/v1/auth/refresh", **GATE)
        assert refused.status_code == 409
        assert refused.data["error"]["details"]["reason"] == "child_mode_active"
        # The cookie is kept: the PIN gate still works with it.
        assert "aikids_refresh" not in refused.cookies
        assert (
            parent_client.post("/api/v1/auth/parent-gate", {"pin": "2580"}, **GATE).status_code
            == 200
        )
        assert parent_client.post("/api/v1/auth/refresh", **GATE).status_code == 200

    def test_marker_expires_with_child_token(self, child_client):
        with freeze_time("2026-06-01 08:00:00"):
            parent_client, _, _ = child_client()
        with freeze_time("2026-06-01 12:00:30"):
            assert parent_client.post("/api/v1/auth/refresh", **GATE).status_code == 200
