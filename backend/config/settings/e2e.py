"""Settings for the browser end-to-end suite (frontend/e2e).

Same as dev, except: e-mails are written to files so the tests can open the verification
link, Celery runs tasks inline, and rate limits are raised so one browser can run every
journey in a row. The rate limits themselves are covered by the pytest suite.
"""

from .dev import *  # noqa: F403
from .dev import BASE_DIR, ENVIRONMENT, REST_FRAMEWORK, env

if ENVIRONMENT in {"staging", "production"}:
    raise RuntimeError("config.settings.e2e chỉ dùng cho kiểm thử, không dùng cho staging/production.")

DEBUG = False
EMAIL_BACKEND = "django.core.mail.backends.filebased.EmailBackend"
EMAIL_FILE_PATH = env("EMAIL_FILE_PATH", default=str(BASE_DIR / ".e2e-mail"))
CELERY_TASK_ALWAYS_EAGER = True
CELERY_TASK_EAGER_PROPAGATES = True
REST_FRAMEWORK = {
    **REST_FRAMEWORK,
    "DEFAULT_THROTTLE_RATES": {
        scope: "1000/min" for scope in REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]
    },
}
