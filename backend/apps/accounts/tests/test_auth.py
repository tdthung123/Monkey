import re

import pytest
from django.core import mail
from freezegun import freeze_time

from apps.accounts.models import AuthSession, ConsentType, ParentConsent, Role, User
from apps.accounts.services.sessions import ROTATION_RACE_GRACE
from apps.core.models import AuditLog
from conftest import PASSWORD, PRIVACY, TERMS, login

pytestmark = pytest.mark.django_db

REFRESH_HEADERS = {"HTTP_X_REQUESTED_WITH": "XMLHttpRequest"}


def parent_payload(**overrides):
    data = {
        "email": "Me.Be@Example.com",
        "password": PASSWORD,
        "full_name": "  Trần   Thị B ",
        "accept_terms": True,
        "accept_privacy_policy": True,
        "terms_version": TERMS,
        "privacy_policy_version": PRIVACY,
    }
    data.update(overrides)
    return data


def _link_from_last_email():
    body = mail.outbox[-1].body
    return re.search(r"https?://\S+", body).group(0)


# --------------------------------------------------------------------------------------
# Registration
# --------------------------------------------------------------------------------------
class TestRegisterParent:
    def test_creates_parent_with_consents_and_sends_verification(
        self, api, django_capture_on_commit_callbacks
    ):
        with django_capture_on_commit_callbacks(execute=True):
            response = api.post("/api/v1/auth/register/parent", parent_payload(), format="json")
        assert response.status_code == 201, response.content
        assert response.data["email"] == "me.be@example.com"
        assert response.data["full_name"] == "Trần Thị B"
        assert response.data["role"] == "parent"
        assert response.data["is_email_verified"] is False
        assert "password" not in response.data

        user = User.objects.get(email="me.be@example.com")
        assert user.password.startswith("md5$") or user.password.startswith("argon2")
        assert set(
            ParentConsent.objects.filter(parent=user, status="granted").values_list(
                "consent_type", flat=True
            )
        ) == {ConsentType.TERMS, ConsentType.PRIVACY_POLICY}
        assert len(mail.outbox) == 1
        assert "xac-minh-email?token=" in mail.outbox[0].body
        assert AuditLog.objects.filter(action="auth.register", actor=user).exists()

    def test_email_is_unique_case_insensitive(self, api, parent):
        response = api.post(
            "/api/v1/auth/register/parent",
            parent_payload(email="PARENT@example.com"),
            format="json",
        )
        assert response.status_code == 400
        assert response.data["error"]["code"] == "validation_error"
        assert "email" in response.data["error"]["details"]

    @pytest.mark.parametrize(
        "field,value",
        [
            ("accept_terms", False),
            ("accept_privacy_policy", False),
            ("terms_version", "0.1"),
            ("privacy_policy_version", "0.1"),
            ("password", "12345678"),
            ("password", "password123"),
            ("email", "khong-phai-email"),
            ("full_name", " "),
        ],
    )
    def test_rejects_invalid_input(self, api, field, value):
        response = api.post(
            "/api/v1/auth/register/parent", parent_payload(**{field: value}), format="json"
        )
        assert response.status_code == 400
        assert field in response.data["error"]["details"]
        assert not User.objects.exists()

    def test_role_cannot_be_injected(self, api):
        response = api.post(
            "/api/v1/auth/register/parent",
            parent_payload(role="admin", is_staff=True),
            format="json",
        )
        assert response.status_code == 201
        user = User.objects.get()
        assert user.role == Role.PARENT and not user.is_staff and not user.is_superuser


class TestVerifyEmail:
    def test_verify_with_token_from_email(self, api, django_capture_on_commit_callbacks):
        with django_capture_on_commit_callbacks(execute=True):
            api.post("/api/v1/auth/register/parent", parent_payload(), format="json")
        token = _link_from_last_email().split("token=")[1]
        response = api.post("/api/v1/auth/verify-email", {"token": token}, format="json")
        assert response.status_code == 200
        assert User.objects.get().is_email_verified is True

    def test_invalid_token(self, api):
        response = api.post("/api/v1/auth/verify-email", {"token": "abc"}, format="json")
        assert response.status_code == 400
        assert "token" in response.data["error"]["details"]

    def test_token_expires(self, api, django_capture_on_commit_callbacks):
        with freeze_time("2026-01-01 00:00:00"):
            with django_capture_on_commit_callbacks(execute=True):
                api.post("/api/v1/auth/register/parent", parent_payload(), format="json")
            token = _link_from_last_email().split("token=")[1]
        with freeze_time("2026-01-03 00:00:01"):
            response = api.post("/api/v1/auth/verify-email", {"token": token}, format="json")
        assert response.status_code == 400

    def test_resend_does_not_reveal_accounts(
        self, api, make_user, django_capture_on_commit_callbacks
    ):
        make_user(email="new@example.com", verified=False)
        with django_capture_on_commit_callbacks(execute=True):
            known = api.post("/api/v1/auth/verify-email/resend", {"email": "new@example.com"})
            unknown = api.post("/api/v1/auth/verify-email/resend", {"email": "nobody@example.com"})
        assert known.status_code == unknown.status_code == 202
        assert known.data == unknown.data
        assert len(mail.outbox) == 1


# --------------------------------------------------------------------------------------
# Login, refresh, logout
# --------------------------------------------------------------------------------------
class TestLogin:
    def test_login_returns_access_and_sets_refresh_cookie(self, api, parent):
        response = login(api, "PARENT@example.com")
        assert response.status_code == 200
        assert response.data["access"]
        assert response.data["access_expires_in"] == 15 * 60
        assert response.data["user"]["id"] == str(parent.pk)
        assert "refresh" not in response.data
        cookie = response.cookies["aikids_refresh"]
        assert cookie["httponly"] and cookie["secure"]
        assert cookie["samesite"] == "Strict"
        assert cookie["path"] == "/api/v1/auth/"
        assert AuthSession.objects.filter(user=parent).count() == 1
        assert AuditLog.objects.filter(action="auth.login", actor=parent).exists()

    def test_wrong_password_and_unknown_email_get_same_error(self, api, parent):
        wrong = login(api, parent.email, "sai-mat-khau-123")
        unknown = login(api, "ghost@example.com", "sai-mat-khau-123")
        assert wrong.status_code == unknown.status_code == 401
        assert wrong.data["error"]["message"] == unknown.data["error"]["message"]
        assert AuditLog.objects.filter(action="auth.login_failed").count() == 2

    def test_lockout_after_five_failures(self, api, parent, settings):
        settings.REST_FRAMEWORK = {
            **settings.REST_FRAMEWORK,
            "DEFAULT_THROTTLE_RATES": {
                **settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"],
                "login": "100/min",
            },
        }
        for _ in range(5):
            assert login(api, parent.email, "sai-mat-khau-123").status_code == 401
        locked = login(api, parent.email)  # correct password is still refused
        assert locked.status_code == 429
        assert locked.data["error"]["code"] == "rate_limited"

    def test_inactive_user_cannot_login(self, api, parent):
        parent.is_active = False
        parent.save()
        assert login(api, parent.email).status_code == 401

    def test_login_throttle_per_ip(self, api, parent):
        responses = [login(api, f"x{i}@example.com", "abcdefgh1") for i in range(6)]
        assert responses[-1].status_code == 429
        error = responses[-1].data["error"]
        # Our own Vietnamese message, not DRF's English "Request was throttled".
        assert error["message"] == "Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau."
        assert error["details"]["retry_after_seconds"] > 0


class TestAccessToken:
    def test_protected_endpoint_requires_token(self, api):
        response = api.get("/api/v1/me")
        assert response.status_code == 401
        assert response.data["error"]["code"] == "not_authenticated"

    def test_garbage_token_rejected(self, api):
        api.credentials(HTTP_AUTHORIZATION="Bearer abc.def.ghi")
        assert api.get("/api/v1/me").status_code == 401

    def test_access_token_expires(self, parent, login_as):
        with freeze_time("2026-06-01 08:00:00"):
            client = login_as(parent)
        with freeze_time("2026-06-01 08:16:00"):
            assert client.get("/api/v1/me").status_code == 401


class TestRefresh:
    def _refresh(self, client, **headers):
        return client.post("/api/v1/auth/refresh", **{**REFRESH_HEADERS, **headers})

    def test_rotation_issues_new_tokens(self, api, parent):
        first = login(api, parent.email).cookies["aikids_refresh"].value
        response = self._refresh(api)
        assert response.status_code == 200
        assert response.data["access"]
        second = response.cookies["aikids_refresh"].value
        assert second and second != first
        session = AuthSession.objects.get(user=parent)
        assert session.previous_jti and session.rotated_at

    def test_requires_csrf_header(self, api, parent):
        login(api, parent.email)
        response = api.post("/api/v1/auth/refresh")
        assert response.status_code == 403

    def test_rejects_foreign_origin(self, api, parent):
        login(api, parent.email)
        response = self._refresh(api, HTTP_ORIGIN="https://evil.example.com")
        assert response.status_code == 403

    def test_allows_configured_origin(self, api, parent):
        login(api, parent.email)
        assert self._refresh(api, HTTP_ORIGIN="https://app.example.test").status_code == 200

    def test_missing_cookie(self, api):
        response = self._refresh(api)
        assert response.status_code == 401
        assert response.data["error"]["code"] == "not_authenticated"

    def test_reuse_of_old_refresh_token_revokes_all_sessions(self, api, parent, login_as):
        other_device = login_as(parent)
        with freeze_time("2026-06-01 08:00:00"):
            old = login(api, parent.email).cookies["aikids_refresh"].value
            assert self._refresh(api).status_code == 200
        with freeze_time("2026-06-01 08:01:00"):  # after the race grace window
            api.cookies["aikids_refresh"] = old
            response = self._refresh(api)
        assert response.status_code == 401
        assert response.cookies["aikids_refresh"].value == ""
        assert not AuthSession.objects.filter(user=parent, revoked_at__isnull=True).exists()
        assert other_device.get("/api/v1/me").status_code == 401
        assert AuditLog.objects.filter(action="auth.refresh_reuse_detected").exists()

    def test_concurrent_rotation_race_is_not_treated_as_theft(self, api, parent):
        # A reload right after a refresh: the browser never stored the newer cookie and
        # sends the previous one again. The user must stay signed in (found by the E2E suite).
        with freeze_time("2026-06-01 08:00:00") as clock:
            old = login(api, parent.email).cookies["aikids_refresh"].value
            assert self._refresh(api).status_code == 200
            api.cookies["aikids_refresh"] = old
            clock.tick(2)
            response = self._refresh(api)
            assert response.status_code == 200
            assert response.cookies["aikids_refresh"].value not in ("", old)
            assert AuthSession.objects.filter(user=parent, revoked_at__isnull=True).count() == 1
            assert ROTATION_RACE_GRACE.total_seconds() <= 30
            # Outside the grace window the same old token is treated as theft.
            api.cookies["aikids_refresh"] = old
            clock.tick(ROTATION_RACE_GRACE.total_seconds() + 1)
            assert self._refresh(api).status_code == 401
            assert not AuthSession.objects.filter(user=parent, revoked_at__isnull=True).exists()

    def test_expired_refresh_token(self, api, parent):
        with freeze_time("2026-06-01 08:00:00"):
            login(api, parent.email)
        with freeze_time("2026-06-08 08:01:00"):
            assert self._refresh(api).status_code == 401


class TestLogout:
    def test_logout_revokes_session_and_access_token(self, parent, login_as):
        client = login_as(parent)
        response = client.post("/api/v1/auth/logout")
        assert response.status_code == 204
        assert response.cookies["aikids_refresh"].value == ""
        assert client.get("/api/v1/me").status_code == 401
        assert client.post("/api/v1/auth/refresh", **REFRESH_HEADERS).status_code == 401

    def test_logout_all(self, parent, login_as):
        a, b = login_as(parent), login_as(parent)
        assert a.post("/api/v1/auth/logout-all").status_code == 204
        assert a.get("/api/v1/me").status_code == 401
        assert b.get("/api/v1/me").status_code == 401


# --------------------------------------------------------------------------------------
# Password flows
# --------------------------------------------------------------------------------------
class TestPasswordReset:
    def _forgot(self, api, email, capture):
        with capture(execute=True):
            return api.post("/api/v1/auth/password/forgot", {"email": email}, format="json")

    def test_same_response_for_unknown_email(self, api, parent, django_capture_on_commit_callbacks):
        known = self._forgot(api, parent.email, django_capture_on_commit_callbacks)
        unknown = self._forgot(api, "ghost@example.com", django_capture_on_commit_callbacks)
        assert known.status_code == unknown.status_code == 202
        assert known.data == unknown.data
        assert len(mail.outbox) == 1

    def test_reset_flow_single_use_and_revokes_sessions(
        self, api, parent, login_as, django_capture_on_commit_callbacks
    ):
        existing = login_as(parent)
        self._forgot(api, parent.email, django_capture_on_commit_callbacks)
        link = _link_from_last_email()
        uid = re.search(r"uid=([^&]+)", link).group(1)
        token = re.search(r"token=([^&\s]+)", link).group(1)
        payload = {"uid": uid, "token": token, "new_password": "Mat-khau-moi-2026!"}

        with django_capture_on_commit_callbacks(execute=True):
            assert api.post("/api/v1/auth/password/reset", payload).status_code == 200
        assert existing.get("/api/v1/me").status_code == 401
        assert login(api, parent.email, "Mat-khau-moi-2026!").status_code == 200
        again = api.post("/api/v1/auth/password/reset", payload)
        assert again.status_code == 400  # token is single use
        assert "thay đổi" in mail.outbox[-1].subject or "đổi" in mail.outbox[-1].body

    def test_reset_link_expires_after_one_hour(
        self, api, parent, django_capture_on_commit_callbacks
    ):
        with freeze_time("2026-06-01 08:00:00"):
            self._forgot(api, parent.email, django_capture_on_commit_callbacks)
            link = _link_from_last_email()
        uid = re.search(r"uid=([^&]+)", link).group(1)
        token = re.search(r"token=([^&\s]+)", link).group(1)
        with freeze_time("2026-06-01 09:00:30"):
            response = api.post(
                "/api/v1/auth/password/reset",
                {"uid": uid, "token": token, "new_password": "Mat-khau-moi-2026!"},
            )
        assert response.status_code == 400

    def test_bad_uid(self, api):
        response = api.post(
            "/api/v1/auth/password/reset",
            {"uid": "!!!", "token": "x", "new_password": "Mat-khau-moi-2026!"},
        )
        assert response.status_code == 400

    def test_forgot_throttled_per_email(self, api, parent, django_capture_on_commit_callbacks):
        codes = [
            self._forgot(api, parent.email, django_capture_on_commit_callbacks).status_code
            for _ in range(4)
        ]
        assert codes == [202, 202, 202, 429]


class TestPasswordChange:
    def test_change_keeps_current_session_and_revokes_others(self, parent, login_as):
        current, other = login_as(parent), login_as(parent)
        response = current.post(
            "/api/v1/auth/password/change",
            {"old_password": PASSWORD, "new_password": "Mat-khau-moi-2026!"},
        )
        assert response.status_code == 200
        assert current.get("/api/v1/me").status_code == 200
        assert other.get("/api/v1/me").status_code == 401
        parent.refresh_from_db()
        assert parent.check_password("Mat-khau-moi-2026!")

    @pytest.mark.parametrize(
        "old,new,field",
        [
            ("sai-mat-khau", "Mat-khau-moi-2026!", "old_password"),
            (PASSWORD, PASSWORD, "new_password"),
        ],
    )
    def test_validation(self, parent, login_as, old, new, field):
        response = login_as(parent).post(
            "/api/v1/auth/password/change", {"old_password": old, "new_password": new}
        )
        assert response.status_code == 400
        assert field in response.data["error"]["details"]
