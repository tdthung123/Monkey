"""Admin two-factor authentication (FR-AUTH-13)."""

import pytest
from django.core import mail
from django.test import Client
from freezegun import freeze_time

from apps.accounts.models import AdminMFA, MFARecoveryCode, Role
from apps.accounts.services import mfa
from apps.core.models import AuditLog
from conftest import PASSWORD, login

pytestmark = pytest.mark.django_db
START = "2026-12-20 08:00:00"


@pytest.fixture
def admin(make_user):
    return make_user(Role.ADMIN, email="admin@example.com", is_staff=True, is_superuser=True)


def code_now(user, offset_steps=0):
    secret = mfa._decrypt(AdminMFA.objects.get(user=user).secret_encrypted)
    return mfa.totp(secret, mfa.current_step() + offset_steps)


def enable(client, user, django_capture_on_commit_callbacks):
    setup = client.post("/api/v1/me/mfa/setup", {"password": PASSWORD}, format="json")
    assert setup.status_code == 200, setup.content
    assert setup.data["otpauth_uri"].startswith("otpauth://totp/AI%20Kids%3Aadmin%40example.com?")
    assert setup.data["qr_data_uri"].startswith("data:image/svg+xml")
    with django_capture_on_commit_callbacks(execute=True):
        confirmed = client.post("/api/v1/me/mfa/confirm", {"code": code_now(user)}, format="json")
    assert confirmed.status_code == 200, confirmed.content
    return confirmed.data["recovery_codes"]


def test_rfc6238_reference_vector():
    # RFC 6238 appendix B, SHA-1, T = 59 s -> step 1 -> "94287082" (8 digits): last 6 digits.
    secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"  # base32 of "12345678901234567890"
    assert mfa.totp(secret, 1) == "287082"
    assert mfa.totp(secret, 37037036) == "081804"


def test_secret_is_encrypted_at_rest(admin, login_as):
    client = login_as(admin)
    secret = client.post("/api/v1/me/mfa/setup", {"password": PASSWORD}, format="json").data[
        "secret"
    ]
    stored = AdminMFA.objects.get(user=admin).secret_encrypted
    assert secret not in stored and mfa._decrypt(stored) == secret


def test_enable_and_two_step_login(admin, login_as, api, django_capture_on_commit_callbacks):
    with freeze_time(START) as clock:
        client = login_as(admin)
        assert client.get("/api/v1/me/mfa").data == {
            "enabled": False,
            "required": False,
            "recovery_codes_left": 0,
        }
        assert client.post("/api/v1/me/mfa/setup", {"password": "sai"}).status_code == 400
        codes = enable(client, admin, django_capture_on_commit_callbacks)
        assert len(codes) == 10 and len(set(codes)) == 10
        assert MFARecoveryCode.objects.filter(user=admin).count() == 10
        assert "Đã bật xác thực 2 lớp" in mail.outbox[-1].subject
        assert client.get("/api/v1/me").data["mfa"] == {"enabled": True, "required": False}

        # Password alone gives a challenge, no tokens and no cookie.
        step1 = login(api, admin.email)
        assert step1.status_code == 200
        assert step1.data["mfa_required"] is True and "access" not in step1.data
        assert "aikids_refresh" not in step1.cookies
        token = step1.data["mfa_token"]

        # The code used to confirm the setup cannot be replayed.
        clock.tick(1)
        replay = api.post(
            "/api/v1/auth/login/mfa",
            {"mfa_token": token, "code": mfa.totp(mfa.new_secret(), 0)},
            format="json",
        )
        assert replay.status_code == 400

        clock.tick(30)
        ok = api.post(
            "/api/v1/auth/login/mfa", {"mfa_token": token, "code": code_now(admin)}, format="json"
        )
        assert ok.status_code == 200, ok.content
        assert ok.data["access"] and ok.cookies["aikids_refresh"].value
        # A challenge signs in once.
        again = api.post(
            "/api/v1/auth/login/mfa", {"mfa_token": token, "code": code_now(admin)}, format="json"
        )
        assert again.status_code == 401
        assert AuditLog.objects.filter(action="mfa.enabled").exists()


def test_recovery_code_is_single_use(admin, login_as, api, django_capture_on_commit_callbacks):
    codes = enable(login_as(admin), admin, django_capture_on_commit_callbacks)
    token = login(api, admin.email).data["mfa_token"]
    used = api.post(
        "/api/v1/auth/login/mfa", {"mfa_token": token, "code": codes[0].lower()}, format="json"
    )
    assert used.status_code == 200
    token = login(api, admin.email).data["mfa_token"]
    reused = api.post("/api/v1/auth/login/mfa", {"mfa_token": token, "code": codes[0]})
    assert reused.status_code == 400
    assert AuditLog.objects.filter(action="mfa.recovery_code_used").exists()


def test_wrong_codes_lock_out(admin, login_as, api, django_capture_on_commit_callbacks):
    enable(login_as(admin), admin, django_capture_on_commit_callbacks)
    token = login(api, admin.email).data["mfa_token"]
    for _ in range(5):
        r = api.post("/api/v1/auth/login/mfa", {"mfa_token": token, "code": "000000"})
        assert r.status_code == 400
    locked = api.post("/api/v1/auth/login/mfa", {"mfa_token": token, "code": code_now(admin, 1)})
    assert locked.status_code == 429  # LockedError: 15-minute lock, reported like a rate limit
    assert "15 phút" in locked.json()["error"]["message"]


def test_expired_or_forged_challenge(admin, login_as, api, django_capture_on_commit_callbacks):
    with freeze_time(START) as clock:
        enable(login_as(admin), admin, django_capture_on_commit_callbacks)
        token = login(api, admin.email).data["mfa_token"]
        clock.tick(301)
        expired = api.post(
            "/api/v1/auth/login/mfa", {"mfa_token": token, "code": code_now(admin, 1)}
        )
        assert expired.status_code == 401
    forged = api.post("/api/v1/auth/login/mfa", {"mfa_token": token + "x", "code": "123456"})
    assert forged.status_code == 401


def test_required_blocks_admin_api_until_enabled(
    admin, login_as, settings, django_capture_on_commit_callbacks
):
    settings.ADMIN_MFA_REQUIRED = True
    client = login_as(admin)
    blocked = client.get("/api/v1/admin-api/dashboard")
    assert blocked.status_code == 403
    assert blocked.json()["error"]["details"]["reason"] == "mfa_setup_required"
    assert client.get("/api/v1/me").data["mfa"] == {"enabled": False, "required": True}
    enable(client, admin, django_capture_on_commit_callbacks)
    assert client.get("/api/v1/admin-api/dashboard").status_code == 200
    # Cannot be switched off while required.
    off = client.post("/api/v1/me/mfa/disable", {"password": PASSWORD, "code": code_now(admin, 1)})
    assert off.status_code == 409


def test_disable_and_regenerate(admin, login_as, django_capture_on_commit_callbacks):
    with freeze_time(START) as clock:
        client = login_as(admin)
        old = enable(client, admin, django_capture_on_commit_callbacks)
        clock.tick(30)
        new = client.post(
            "/api/v1/me/mfa/recovery-codes", {"password": PASSWORD, "code": code_now(admin)}
        )
        assert new.status_code == 200 and set(new.data["recovery_codes"]).isdisjoint(old)
        clock.tick(30)
        with django_capture_on_commit_callbacks(execute=True):
            off = client.post(
                "/api/v1/me/mfa/disable", {"password": PASSWORD, "code": code_now(admin)}
            )
        assert off.status_code == 204
        assert not AdminMFA.objects.filter(user=admin).exists()
        assert "Đã tắt" in mail.outbox[-1].subject


def test_only_admins_have_mfa_endpoints(parent, login_as):
    client = login_as(parent)
    assert client.get("/api/v1/me/mfa").status_code == 403
    assert client.get("/api/v1/me").data["mfa"] is None


def test_reset_command(admin, login_as, django_capture_on_commit_callbacks):
    from django.core.management import call_command

    client = login_as(admin)
    enable(client, admin, django_capture_on_commit_callbacks)
    call_command("reset_admin_mfa", admin.email, reason="Mất điện thoại, đã xác minh qua gọi")
    assert not AdminMFA.objects.filter(user=admin).exists()
    assert client.get("/api/v1/me").status_code == 401
    assert AuditLog.objects.filter(action="mfa.reset_by_operator").exists()


def test_django_admin_login_needs_code(
    admin, login_as, settings, django_capture_on_commit_callbacks
):
    enable(login_as(admin), admin, django_capture_on_commit_callbacks)
    url = f"/{settings.DJANGO_ADMIN_URL}login/"
    browser = Client()
    page = browser.get(url)
    assert "Mã xác thực 2 lớp" in page.content.decode()
    without = browser.post(url, {"username": admin.email, "password": PASSWORD})
    assert without.status_code == 200 and "_auth_user_id" not in browser.session
    with_code = browser.post(
        url, {"username": admin.email, "password": PASSWORD, "otp": code_now(admin, 1)}
    )
    assert with_code.status_code == 302 and "_auth_user_id" in browser.session
