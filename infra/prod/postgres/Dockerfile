# PostgreSQL 17 + pgBackRest for continuous WAL archiving and point-in-time recovery
# (doc 09: "PostgreSQL WAL + base backup to separate backup storage").
# The official image already trusts the PGDG apt repository, which ships pgBackRest.
FROM postgres:17
RUN apt-get update \
    && apt-get install -y --no-install-recommends pgbackrest ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && install -d -o postgres -g postgres -m 0750 /var/log/pgbackrest /var/lib/pgbackrest /var/spool/pgbackrest
COPY --chown=postgres:postgres pgbackrest.conf /etc/pgbackrest/pgbackrest.conf
COPY 10-roles.sh /docker-entrypoint-initdb.d/10-roles.sh
