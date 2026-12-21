import io
from datetime import timedelta

import pytest
from django.core.management import CommandError, call_command
from django.utils import timezone

from apps.accounts.models import AuthSession, Role
from apps.core.models import AuditLog


def _session(user, last_used):
    return AuthSession.objects.create(
        user=user,
        refresh_jti=f"jti-{user.pk}-{last_used.timestamp()}",
        last_used_at=last_used,
        expires_at=last_used + timedelta(days=7),
    )


def test_revoke_all_sessions_logs_everyone_out(login_as, parent, make_user):
    client = login_as(parent)
    me = client.get("/api/v1/me")
    assert me.status_code == 200
    teacher = make_user(role=Role.TEACHER)
    _session(teacher, timezone.now())

    with pytest.raises(CommandError):
        call_command("revoke_all_sessions", reason="ngắn")
    call_command(
        "revoke_all_sessions", reason="Nghi lộ khoá ký, sự cố thử nghiệm", stdout=io.StringIO()
    )

    assert not AuthSession.objects.filter(revoked_at__isnull=True).exists()
    # The access token issued before is rejected at once, not when it expires.
    assert client.get("/api/v1/me").status_code == 401
    log = AuditLog.objects.get(action="security.sessions_revoked_all")
    assert log.metadata["count"] >= 2


def test_incident_contacts_lists_accounts_active_in_the_window(parent, make_user, make_child):
    make_child(parent)
    other = make_user()
    now = timezone.now()
    _session(parent, now - timedelta(hours=1))
    _session(other, now - timedelta(days=3))

    out = io.StringIO()
    call_command(
        "incident_contacts",
        scope="active",
        since=(now - timedelta(hours=2)).isoformat(),
        until=now.isoformat(),
        stdout=out,
        stderr=io.StringIO(),
    )
    lines = [line for line in out.getvalue().splitlines() if line]
    assert lines[0] == "email,full_name,role,child_profiles"
    assert len(lines) == 2
    assert lines[1].startswith(f"{parent.email},") and lines[1].endswith(",parent,1")
    assert AuditLog.objects.filter(action="security.incident_contacts_exported").exists()

    everyone = io.StringIO()
    call_command("incident_contacts", scope="all", stdout=everyone, stderr=io.StringIO())
    assert other.email in everyone.getvalue()


def test_incident_contacts_requires_a_timezone_aware_window(db):
    with pytest.raises(CommandError, match="múi giờ"):
        call_command("incident_contacts", scope="active", since="2027-01-05T08:00", until="")
