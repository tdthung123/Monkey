#!/bin/bash
# Runs once, when the data directory is first created (docker-entrypoint-initdb.d).
# Two roles, so the running application cannot alter its own audit log (doc 08, table 31):
#   aikids_owner  owns the schema, used only by the release step (migrate);
#   aikids_app    used by gunicorn and Celery, gets DML through default privileges.
set -euo pipefail
: "${DB_OWNER_PASSWORD:?DB_OWNER_PASSWORD is required}"
: "${DB_APP_PASSWORD:?DB_APP_PASSWORD is required}"

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres \
  -v owner_pw="$DB_OWNER_PASSWORD" -v app_pw="$DB_APP_PASSWORD" <<'SQL'
CREATE ROLE aikids_owner LOGIN PASSWORD :'owner_pw';
CREATE ROLE aikids_app LOGIN PASSWORD :'app_pw' CONNECTION LIMIT 100;
CREATE DATABASE aikids OWNER aikids_owner ENCODING 'UTF8' TEMPLATE template0;
REVOKE ALL ON DATABASE aikids FROM PUBLIC;
GRANT CONNECT ON DATABASE aikids TO aikids_app;
SQL

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname aikids <<'SQL'
ALTER SCHEMA public OWNER TO aikids_owner;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO aikids_app;
ALTER DEFAULT PRIVILEGES FOR ROLE aikids_owner IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO aikids_app;
ALTER DEFAULT PRIVILEGES FOR ROLE aikids_owner IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO aikids_app;
SQL
