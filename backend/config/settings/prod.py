"""Production / staging settings. Every secret must be supplied by the environment."""

from django.core.exceptions import ImproperlyConfigured

from .base import *  # noqa: F403
from .base import ENVIRONMENT, SECRET_KEY, SIMPLE_JWT, env

DEBUG = False
if not ALLOWED_HOSTS:  # noqa: F405
    raise ImproperlyConfigured("DJANGO_ALLOWED_HOSTS must be set in production.")
if len(SECRET_KEY) < 50 or len(SIMPLE_JWT["SIGNING_KEY"]) < 50:
    raise ImproperlyConfigured("DJANGO_SECRET_KEY and JWT_SIGNING_KEY must be >= 50 characters.")
if SECRET_KEY == SIMPLE_JWT["SIGNING_KEY"]:
    raise ImproperlyConfigured("JWT_SIGNING_KEY must differ from DJANGO_SECRET_KEY.")

# Admin two-factor authentication is mandatory once the site is public (FR-AUTH-13).
ADMIN_MFA_REQUIRED = env.bool("ADMIN_MFA_REQUIRED", default=True)
if not MFA_ENCRYPTION_KEY:  # noqa: F405
    raise ImproperlyConfigured(
        "MFA_ENCRYPTION_KEY must be set in production. Generate one with: python -c "
        '"from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"'
    )

# HTTPS everywhere (TLS terminates at the reverse proxy).
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = env.bool("SECURE_SSL_REDIRECT", default=True)
SECURE_HSTS_SECONDS = env.int("SECURE_HSTS_SECONDS", default=31536000)
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = env.bool("SECURE_HSTS_PRELOAD", default=False)
if not SECURE_HSTS_PRELOAD:
    # Preloading is a one-way decision for the whole domain; leave it to the owner.
    SILENCED_SYSTEM_CHECKS = [*SILENCED_SYSTEM_CHECKS, "security.W021"]  # noqa: F405
SECURE_REDIRECT_EXEMPT = [r"^health/"]
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
REFRESH_COOKIE_SECURE = True

# Swagger UI is admin-only in production unless explicitly enabled (e.g. staging).
API_DOCS_PUBLIC = env.bool("API_DOCS_PUBLIC", default=ENVIRONMENT != "production")

# Error reporting (Sentry or GlitchTip); off when SENTRY_DSN is empty. See config/sentry.py.
from config.sentry import init_sentry  # noqa: E402

SENTRY_ENABLED = init_sentry(
    dsn=env("SENTRY_DSN", default=""),
    environment=ENVIRONMENT,
    release=env("APP_RELEASE", default="unknown"),
    traces_sample_rate=env.float("SENTRY_TRACES_SAMPLE_RATE", default=0.0),
)
