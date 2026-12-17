#!/bin/sh
# Run before switching traffic to a new release (see infra/README in docs).
set -e
python manage.py migrate --noinput
python manage.py collectstatic --noinput
