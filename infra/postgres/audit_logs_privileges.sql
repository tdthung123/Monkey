-- Superseded by `python manage.py apply_db_privileges --app-role aikids_app`, which the
-- release step runs after every migrate (infra/prod/docker-compose.yml, service `release`).
-- Kept for databases managed by hand. Run as the database owner, after migrations.
-- The application role may only INSERT and SELECT audit logs (doc 08, table 31).
REVOKE UPDATE, DELETE, TRUNCATE ON audit_logs FROM aikids_app;
GRANT SELECT, INSERT ON audit_logs TO aikids_app;
GRANT USAGE, SELECT ON SEQUENCE audit_logs_id_seq TO aikids_app;
