import pytest
from django.core.management import CommandError, call_command
from django.db import connection, transaction
from django.db.utils import ProgrammingError

from apps.core.models import AuditLog

ROLE = "aikids_privileges_test_app"


@pytest.fixture
def app_role(db):
    # CREATE ROLE is transactional in PostgreSQL, so the test transaction removes it again.
    with connection.cursor() as cursor:
        cursor.execute(f"CREATE ROLE {ROLE} NOLOGIN")
    return ROLE


def test_audit_log_is_append_only_for_the_application_role(app_role):
    AuditLog.objects.create(action="test.before")
    call_command("apply_db_privileges", app_role=app_role)

    with connection.cursor() as cursor:
        cursor.execute(f"SET ROLE {app_role}")
        try:
            AuditLog.objects.create(action="test.insert")  # INSERT allowed
            assert AuditLog.objects.filter(action__startswith="test.").count() == 2
            for statement in (
                "UPDATE audit_logs SET action = 'tampered'",
                "DELETE FROM audit_logs",
                "TRUNCATE audit_logs",
            ):
                with pytest.raises(ProgrammingError, match="permission denied"):
                    with transaction.atomic():
                        cursor.execute(statement)
            # Ordinary tables stay fully writable.
            with transaction.atomic():
                cursor.execute("DELETE FROM user_mfa_recovery_codes")
        finally:
            cursor.execute("RESET ROLE")


def test_rejects_unknown_role(db):
    with pytest.raises(CommandError, match="does not exist"):
        call_command("apply_db_privileges", app_role="no_such_role_here")
