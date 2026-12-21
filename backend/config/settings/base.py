"""
Base settings shared by every environment.

All secrets and environment-specific values come from environment variables
(see `.env.example`). Nothing sensitive is hard-coded here.
"""

from datetime import timedelta
from pathlib import Path

import environ
from celery.schedules import crontab

BASE_DIR = Path(__file__).resolve().parent.parent.parent

env = environ.Env()
# A local `.env` file is optional; real deployments inject variables directly.
env_file = BASE_DIR / ".env"
if env_file.exists():
    environ.Env.read_env(str(env_file))

# --------------------------------------------------------------------------------------
# Core
# --------------------------------------------------------------------------------------
ENVIRONMENT = env("ENVIRONMENT", default="local")  # local | test | staging | production
SECRET_KEY = env("DJANGO_SECRET_KEY")
DEBUG = env.bool("DJANGO_DEBUG", default=False)
ALLOWED_HOSTS = env.list("DJANGO_ALLOWED_HOSTS", default=[])

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "django.contrib.postgres",
    # Third party
    "rest_framework",
    "django_filters",
    "drf_spectacular",
    "corsheaders",
    # Local apps
    "apps.core",
    "apps.accounts",
    "apps.teachers",
    "apps.learning",
    "apps.games",
    "apps.emotions",
    "apps.children",
    "apps.progress",
    "apps.notifications",
    "apps.classrooms",
    "apps.admin_api",
    "apps.recommendations",
]

MIDDLEWARE = [
    "apps.core.middleware.RequestIDMiddleware",
    "apps.core.middleware.ApiSecurityHeadersMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.locale.LocaleMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"

# --------------------------------------------------------------------------------------
# Database (PostgreSQL only)
# --------------------------------------------------------------------------------------
DATABASES = {"default": env.db("DATABASE_URL")}
DATABASES["default"]["ATOMIC_REQUESTS"] = False
DATABASES["default"]["CONN_MAX_AGE"] = env.int("DB_CONN_MAX_AGE", default=60)
DATABASES["default"]["CONN_HEALTH_CHECKS"] = True
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# --------------------------------------------------------------------------------------
# Cache / Redis (rate limiting, login lockout counters, Celery broker)
# --------------------------------------------------------------------------------------
REDIS_URL = env("REDIS_URL", default="redis://localhost:6379/0")
CACHES = {
    "default": {
        "BACKEND": "django_redis.cache.RedisCache",
        "LOCATION": REDIS_URL,
        "KEY_PREFIX": "aikids",
        "OPTIONS": {"CLIENT_CLASS": "django_redis.client.DefaultClient"},
    }
}

# --------------------------------------------------------------------------------------
# Authentication
# --------------------------------------------------------------------------------------
AUTH_USER_MODEL = "accounts.User"
# Email uniqueness is enforced case-insensitively by the UNIQUE index on LOWER(email)
# (users_email_ci_uniq), which Django's check cannot see.
SILENCED_SYSTEM_CHECKS = ["auth.W004"]
AUTHENTICATION_BACKENDS = ["apps.accounts.backends.EmailBackend"]

PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.Argon2PasswordHasher",
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",
]
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
        "OPTIONS": {"min_length": 8},  # approved design; ASVS 2.1.1 asks 12 (owner kept 8)
    },
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]
# Password reset links are single use (token depends on the password hash) and expire in 1h.
PASSWORD_RESET_TIMEOUT = 60 * 60
EMAIL_VERIFICATION_MAX_AGE = env.int("EMAIL_VERIFICATION_MAX_AGE", default=60 * 60 * 48)

# Login lockout (FR-AUTH-11): 5 failures within 15 minutes per account + IP.
LOGIN_MAX_FAILURES = env.int("LOGIN_MAX_FAILURES", default=5)
# Admin two-factor authentication (FR-AUTH-13). Required in production (prod.py).
ADMIN_MFA_REQUIRED = env.bool("ADMIN_MFA_REQUIRED", default=False)
# Fernet key that encrypts TOTP secrets. Production must set its own (prod.py checks);
# elsewhere a key derived from DJANGO_SECRET_KEY is used when it is not set.
MFA_ENCRYPTION_KEY = env("MFA_ENCRYPTION_KEY", default="")
MFA_ISSUER = env("MFA_ISSUER", default="AI Kids")
LOGIN_LOCKOUT_SECONDS = env.int("LOGIN_LOCKOUT_SECONDS", default=15 * 60)

# Salt for hashing IP addresses before storing them (never store raw IPs).
IP_HASH_SALT = env("IP_HASH_SALT")
# Number of trusted reverse proxies in front of Django (used to read X-Forwarded-For).
NUM_PROXIES = env.int("NUM_PROXIES", default=0)

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=env.int("JWT_ACCESS_MINUTES", default=15)),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=env.int("JWT_REFRESH_DAYS", default=7)),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": False,  # rotation is enforced through auth_sessions.refresh_jti
    "UPDATE_LAST_LOGIN": False,
    "ALGORITHM": "HS256",
    "SIGNING_KEY": env("JWT_SIGNING_KEY"),
    "AUTH_HEADER_TYPES": ("Bearer",),
    "USER_ID_FIELD": "id",
    "USER_ID_CLAIM": "user_id",
    "TOKEN_TYPE_CLAIM": "token_type",
    "JTI_CLAIM": "jti",
    "LEEWAY": 5,
}

# Refresh token cookie (FR-AUTH-04). Path restricted to the auth endpoints.
REFRESH_COOKIE_NAME = "aikids_refresh"
REFRESH_COOKIE_PATH = "/api/v1/auth/"
REFRESH_COOKIE_SECURE = env.bool("REFRESH_COOKIE_SECURE", default=True)
REFRESH_COOKIE_SAMESITE = env("REFRESH_COOKIE_SAMESITE", default="Strict")
REFRESH_COOKIE_DOMAIN = env("REFRESH_COOKIE_DOMAIN", default=None)

# --------------------------------------------------------------------------------------
# Django REST Framework
# --------------------------------------------------------------------------------------
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["apps.accounts.authentication.SessionJWTAuthentication"],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PARSER_CLASSES": ["rest_framework.parsers.JSONParser"],
    "DEFAULT_PAGINATION_CLASS": "apps.core.pagination.StandardPagination",
    "PAGE_SIZE": 20,
    "DEFAULT_FILTER_BACKENDS": [
        "django_filters.rest_framework.DjangoFilterBackend",
        "rest_framework.filters.SearchFilter",
        "rest_framework.filters.OrderingFilter",
    ],
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "EXCEPTION_HANDLER": "apps.core.exceptions.api_exception_handler",
    "DEFAULT_THROTTLE_CLASSES": [
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {
        "anon": env("THROTTLE_ANON", default="60/min"),
        "user": env("THROTTLE_USER", default="120/min"),
        "login": env("THROTTLE_LOGIN", default="5/min"),
        "mfa": env("THROTTLE_MFA", default="10/min"),
        "register": env("THROTTLE_REGISTER", default="10/hour"),
        "password_forgot": env("THROTTLE_PASSWORD_FORGOT", default="3/hour"),
        "verify_resend": env("THROTTLE_VERIFY_RESEND", default="3/hour"),
        "refresh": env("THROTTLE_REFRESH", default="30/min"),
        "data_request": env("THROTTLE_DATA_REQUEST", default="5/day"),
        "sensitive": env("THROTTLE_SENSITIVE", default="10/hour"),
        "join_code": env("THROTTLE_JOIN_CODE", default="10/hour"),
    },
    "NUM_PROXIES": NUM_PROXIES,
    "TEST_REQUEST_DEFAULT_FORMAT": "json",
}

SPECTACULAR_SETTINGS = {
    "TITLE": "AI Kids API",
    "DESCRIPTION": (
        "API của nền tảng AI Kids. Lỗi luôn theo định dạng "
        '`{"error": {"code", "message", "details", "request_id"}}`.'
    ),
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
    "SCHEMA_PATH_PREFIX": r"/api/v1",
    "COMPONENT_SPLIT_REQUEST": True,
    "ENUM_NAME_OVERRIDES": {
        "ContentStatusEnum": "apps.learning.models.ContentStatus.choices",
        "EmotionCodeEnum": "apps.emotions.models.EmotionCode.choices",
    },
}
# Swagger UI / schema are public only when this flag is on (dev/staging).
API_DOCS_PUBLIC = env.bool("API_DOCS_PUBLIC", default=False)

# --------------------------------------------------------------------------------------
# CORS / CSRF (frontend SPA on another sub-domain of the same site)
# --------------------------------------------------------------------------------------
CORS_ALLOWED_ORIGINS = env.list("CORS_ALLOWED_ORIGINS", default=[])
CORS_ALLOW_CREDENTIALS = True
CORS_URLS_REGEX = r"^/api/.*$"
CSRF_TRUSTED_ORIGINS = env.list("CSRF_TRUSTED_ORIGINS", default=[])
FRONTEND_URL = env("FRONTEND_URL", default="http://localhost:5173").rstrip("/")

# --------------------------------------------------------------------------------------
# Legal documents (versions users accept at sign-up; changing a version = new consent)
# --------------------------------------------------------------------------------------
LEGAL_DOCUMENTS = {
    "terms": {
        "version": env("LEGAL_TERMS_VERSION", default="1.0"),
        "url": env("LEGAL_TERMS_URL", default=f"{FRONTEND_URL}/dieu-khoan"),
    },
    "privacy_policy": {
        "version": env("LEGAL_PRIVACY_VERSION", default="1.0"),
        "url": env("LEGAL_PRIVACY_URL", default=f"{FRONTEND_URL}/chinh-sach-quyen-rieng-tu"),
    },
}

# Who is responsible for the data, shown on the privacy policy page (Law 91/2025/QH15).
# Filled in per deployment once the operating organisation is decided; golive_check fails
# while name, contact e-mail or data protection contact are empty.
DATA_CONTROLLER = {
    "name": env("DATA_CONTROLLER_NAME", default=""),
    "address": env("DATA_CONTROLLER_ADDRESS", default=""),
    "email": env("DATA_CONTROLLER_EMAIL", default=""),
    "dpo_name": env("DPO_NAME", default=""),
    "dpo_email": env("DPO_EMAIL", default=""),
    "hosting_location": env("DATA_HOSTING_LOCATION", default="Việt Nam"),
    # Service providers that process personal data for us, ";"-separated,
    # e.g. "Máy chủ: <nhà cung cấp> (Việt Nam); Email: <nhà cung cấp> (Việt Nam)".
    "processors": [
        item.strip() for item in env("DATA_PROCESSORS", default="").split(";") if item.strip()
    ],
}

# --------------------------------------------------------------------------------------
# Privacy: data requests (FR-PAR-07)
# --------------------------------------------------------------------------------------
DATA_EXPORT_DUE_HOURS = 72
DATA_DELETE_GRACE_DAYS = env.int("DATA_DELETE_GRACE_DAYS", default=30)
DATA_EXPORT_AVAILABLE_DAYS = 7
DATA_EXPORT_STORAGE_PREFIX = "private/exports"
AUTH_SESSION_RETENTION_DAYS = 30

# --------------------------------------------------------------------------------------
# Internationalisation
# --------------------------------------------------------------------------------------
LANGUAGE_CODE = "vi"
LANGUAGES = [("vi", "Tiếng Việt"), ("en", "English")]
TIME_ZONE = "Asia/Ho_Chi_Minh"
USE_I18N = True
USE_TZ = True

# --------------------------------------------------------------------------------------
# Static & media storage
# --------------------------------------------------------------------------------------
STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_URL = "/media/"
MEDIA_ROOT = Path(env("MEDIA_ROOT", default=str(BASE_DIR / "media")))

USE_S3 = env.bool("USE_S3", default=False)
if USE_S3:
    STORAGES = {
        "default": {
            "BACKEND": "storages.backends.s3.S3Storage",
            "OPTIONS": {
                "bucket_name": env("S3_BUCKET"),
                "endpoint_url": env("S3_ENDPOINT_URL", default=None),
                "region_name": env("S3_REGION", default=None),
                "access_key": env("S3_ACCESS_KEY"),
                "secret_key": env("S3_SECRET_KEY"),
                "default_acl": "private",
                "querystring_auth": True,
                "file_overwrite": False,
                "object_parameters": {"ServerSideEncryption": "AES256"}
                if env.bool("S3_SSE", default=False)
                else {},
            },
        },
        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
    }
else:
    STORAGES = {
        "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
    }

# --------------------------------------------------------------------------------------
# Email
# --------------------------------------------------------------------------------------
EMAIL_BACKEND = env("EMAIL_BACKEND", default="django.core.mail.backends.smtp.EmailBackend")
EMAIL_HOST = env("EMAIL_HOST", default="localhost")
EMAIL_PORT = env.int("EMAIL_PORT", default=1025)
EMAIL_HOST_USER = env("EMAIL_HOST_USER", default="")
EMAIL_HOST_PASSWORD = env("EMAIL_HOST_PASSWORD", default="")
EMAIL_USE_TLS = env.bool("EMAIL_USE_TLS", default=False)
DEFAULT_FROM_EMAIL = env("DEFAULT_FROM_EMAIL", default="AI Kids <no-reply@localhost>")

# --------------------------------------------------------------------------------------
# Celery
# --------------------------------------------------------------------------------------
CELERY_BROKER_URL = env("CELERY_BROKER_URL", default=REDIS_URL)
CELERY_RESULT_BACKEND = None
CELERY_TASK_ALWAYS_EAGER = env.bool("CELERY_TASK_ALWAYS_EAGER", default=False)
CELERY_TASK_ACKS_LATE = True
CELERY_TASK_TIME_LIMIT = 300
CELERY_TIMEZONE = TIME_ZONE
CELERY_BEAT_SCHEDULE = {
    "process-due-data-requests": {
        "task": "accounts.process_due_data_requests",
        "schedule": crontab(minute="*/15"),
    },
    "purge-deleted-children": {
        "task": "children.purge_deleted_children",
        "schedule": crontab(hour=2, minute=30),
    },
    "abandon-stale-game-sessions": {
        "task": "progress.abandon_stale_sessions",
        "schedule": crontab(minute="*/15"),
    },
    "recompute-skill-progress": {
        "task": "progress.recompute_skill_progress",
        "schedule": crontab(hour=1, minute=30),
    },
    "expire-classroom-invitations": {
        "task": "classrooms.expire_invitations",
        "schedule": crontab(hour=0, minute=15),
    },
    "analyze-recommendations": {
        "task": "recommendations.analyze_all",
        "schedule": crontab(hour=2, minute=0),
    },
    "purge-read-notifications": {
        "task": "notifications.purge_read",
        "schedule": crontab(hour=3, minute=30),
    },
    "cleanup-auth-sessions": {
        "task": "accounts.cleanup_auth_sessions",
        "schedule": crontab(hour=3, minute=0),
    },
}

# --------------------------------------------------------------------------------------
# Logging: JSON lines, request_id, sensitive-data redaction
# --------------------------------------------------------------------------------------
LOG_LEVEL = env("LOG_LEVEL", default="INFO")
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "filters": {
        "request_id": {"()": "apps.core.logging.RequestIDFilter"},
        "redact": {"()": "apps.core.logging.RedactSensitiveFilter"},
    },
    "formatters": {"json": {"()": "apps.core.logging.JSONFormatter"}},
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
            "formatter": "json",
            "filters": ["request_id", "redact"],
        }
    },
    "root": {"handlers": ["console"], "level": LOG_LEVEL},
    "loggers": {
        "django.request": {"handlers": ["console"], "level": "ERROR", "propagate": False},
        "django.security": {"handlers": ["console"], "level": "WARNING", "propagate": False},
        "aikids": {"handlers": ["console"], "level": LOG_LEVEL, "propagate": False},
    },
}

# --------------------------------------------------------------------------------------
# Security headers common to all environments (prod hardens further)
# --------------------------------------------------------------------------------------
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"
SECURE_REFERRER_POLICY = "same-origin"
DATA_UPLOAD_MAX_MEMORY_SIZE = 2 * 1024 * 1024

# Django admin lives on a non-default path (configurable) and is for staff only.
DJANGO_ADMIN_URL = env("DJANGO_ADMIN_URL", default="django-admin/")

# Content media (children's images / audio). When a CDN serves the bucket, set its URL.
MEDIA_CONTENT_PREFIX = "content"
MEDIA_PUBLIC_BASE_URL = env("MEDIA_PUBLIC_BASE_URL", default="")

# Children
CHILD_TOKEN_HOURS = 4

# Progress (doc 09, 9.6).
GAME_SESSION_STALE_HOURS = 2
# Skill-level thresholds and AI rule settings live in the database (ai_rule_settings,
# admin screen "Cấu hình AI"); defaults are in ai_engine/settings.py.
MAX_CHILDREN_PER_PARENT = env.int("MAX_CHILDREN_PER_PARENT", default=6)
CHILD_DELETE_GRACE_DAYS = 30
PARENT_PIN_MAX_FAILURES = 5
PARENT_PIN_LOCK_MINUTES = 5
