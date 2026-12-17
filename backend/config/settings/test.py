"""Settings for the automated test-suite. Secrets are generated per run, never stored."""

import os
import secrets

os.environ.setdefault("DJANGO_SECRET_KEY", secrets.token_urlsafe(50))
os.environ.setdefault("JWT_SIGNING_KEY", secrets.token_urlsafe(50))
os.environ.setdefault("IP_HASH_SALT", secrets.token_urlsafe(16))
os.environ.setdefault("DATABASE_URL", "postgres://aikids:aikids@localhost:5432/aikids")
os.environ["ENVIRONMENT"] = "test"

from .base import *  # noqa: E402,F403
from .base import BASE_DIR  # noqa: E402

DEBUG = False
ALLOWED_HOSTS = ["testserver", "localhost"]
API_DOCS_PUBLIC = True
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]  # fast tests only
CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
CELERY_TASK_ALWAYS_EAGER = True
CELERY_TASK_EAGER_PROPAGATES = True
REFRESH_COOKIE_SECURE = True
CORS_ALLOWED_ORIGINS = ["https://app.example.test"]
STORAGES = {
    "default": {
        "BACKEND": "django.core.files.storage.FileSystemStorage",
        "OPTIONS": {"location": str(BASE_DIR / ".test-media")},
    },
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
}
LOGGING["root"]["level"] = "WARNING"  # noqa: F405
LOGGING["loggers"]["aikids"]["level"] = "WARNING"  # noqa: F405
