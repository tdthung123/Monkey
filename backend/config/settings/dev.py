"""Local development settings (used by docker compose and `manage.py` by default)."""

from .base import *  # noqa: F403
from .base import env

DEBUG = env.bool("DJANGO_DEBUG", default=True)
# 0.0.0.0 is needed when the dev server runs inside the docker container.
DEV_HOSTS = ["localhost", "127.0.0.1", "0.0.0.0"]  # noqa: S104
ALLOWED_HOSTS = env.list("DJANGO_ALLOWED_HOSTS", default=DEV_HOSTS)
API_DOCS_PUBLIC = env.bool("API_DOCS_PUBLIC", default=True)
# Local development runs over plain HTTP.
REFRESH_COOKIE_SECURE = env.bool("REFRESH_COOKIE_SECURE", default=False)
CORS_ALLOWED_ORIGINS = env.list("CORS_ALLOWED_ORIGINS", default=["http://localhost:5173"])
