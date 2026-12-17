-- Run once in staging/production as the database owner, after migrations.
-- The application role may only INSERT and SELECT audit logs (doc 08, table 31).
-- Replace aikids_app with the role the backend connects as.
REVOKE UPDATE, DELETE, TRUNCATE ON audit_logs FROM aikids_app;
GRANT SELECT, INSERT ON audit_logs TO aikids_app;
GRANT USAGE, SELECT ON SEQUENCE audit_logs_id_seq TO aikids_app;
