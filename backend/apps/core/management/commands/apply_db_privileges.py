"""Restrict what the application database role may do (doc 08, table 31).

Production uses two roles (infra/prod/postgres/10-roles.sh):
  - the owner role runs migrations and owns every table;
  - the application role, which gunicorn and Celery connect as, gets SELECT/INSERT/UPDATE/
    DELETE through default privileges, and this command then takes UPDATE/DELETE/TRUNCATE on
    the audit log away from it, so the running application cannot rewrite its own history.

Run it after every `migrate`, connected as the owner role:
    python manage.py apply_db_privileges --app-role aikids_app
"""

from django.core.management.base import BaseCommand, CommandError
from django.db import connection
from psycopg import sql

from apps.core.models import AuditLog


class Command(BaseCommand):
    help = "Grant the application role DML on app tables and make the audit log append-only."

    def add_arguments(self, parser):
        parser.add_argument("--app-role", required=True, help="Role the backend connects as.")

    def handle(self, *args, app_role, **options):
        if connection.vendor != "postgresql":
            raise CommandError("Only PostgreSQL is supported.")
        with connection.cursor() as cursor:
            cursor.execute("SELECT current_user, 1 FROM pg_roles WHERE rolname = %s", [app_role])
            row = cursor.fetchone()
            if row is None:
                raise CommandError(f"Role {app_role!r} does not exist.")
            if row[0] == app_role:
                raise CommandError("Connect as the owner role, not as the application role.")
            role = sql.Identifier(app_role)
            audit = sql.Identifier(AuditLog._meta.db_table)
            audit_seq = sql.Identifier(f"{AuditLog._meta.db_table}_id_seq")
            statements = [
                # Tables created before the default privileges existed (or by another role).
                sql.SQL("GRANT USAGE ON SCHEMA public TO {}").format(role),
                sql.SQL(
                    "GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO {}"
                ).format(role),
                sql.SQL("GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO {}").format(role),
                sql.SQL("REVOKE UPDATE, DELETE, TRUNCATE ON {} FROM {}").format(audit, role),
                sql.SQL("GRANT SELECT, INSERT ON {} TO {}").format(audit, role),
                sql.SQL("GRANT USAGE, SELECT ON SEQUENCE {} TO {}").format(audit_seq, role),
            ]
            for statement in statements:
                cursor.execute(statement)
        self.stdout.write(self.style.SUCCESS(f"Privileges applied for role {app_role}."))
