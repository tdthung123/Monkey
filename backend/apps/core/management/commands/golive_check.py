"""Pre-launch checks (Sprint 9). Exit code 1 when any check fails.

    python manage.py golive_check                 # everything: settings, database, data
    python manage.py golive_check --deploy-only   # settings + database privileges only

The release step runs `--deploy-only` on every deployment, so a misconfigured server never
goes live. The full check, which also refuses demo data and admins without two-factor
authentication, must pass on production before the site opens to the public
(docs/16-van-hanh-production.md, "Trước ngày ra mắt").
"""

from __future__ import annotations

from dataclasses import dataclass
from urllib.parse import urlsplit

from cryptography.fernet import Fernet
from django.apps import apps
from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError, SystemCheckError
from django.db import connection

from apps.accounts.models import Role, User

MIN_SECRET = 50


@dataclass
class Result:
    name: str
    ok: bool
    detail: str = ""
    warning: bool = False  # reported, but does not fail the run


def _https(url: str) -> bool:
    return urlsplit(url).scheme == "https"


def settings_checks() -> list[Result]:
    s = settings
    production = s.ENVIRONMENT == "production"
    results = [
        Result(
            "ENVIRONMENT là staging/production",
            s.ENVIRONMENT in {"staging", "production"},
            s.ENVIRONMENT,
        ),
        Result("DEBUG tắt", s.DEBUG is False),
        Result(
            "ALLOWED_HOSTS cụ thể",
            bool(s.ALLOWED_HOSTS) and "*" not in s.ALLOWED_HOSTS,
            ",".join(s.ALLOWED_HOSTS),
        ),
        Result("SECRET_KEY >= 50 ký tự", len(s.SECRET_KEY) >= MIN_SECRET),
        Result(
            "JWT_SIGNING_KEY >= 50 ký tự và khác SECRET_KEY",
            len(s.SIMPLE_JWT["SIGNING_KEY"]) >= MIN_SECRET
            and s.SIMPLE_JWT["SIGNING_KEY"] != s.SECRET_KEY,
        ),
        Result("IP_HASH_SALT >= 32 ký tự", len(s.IP_HASH_SALT) >= 32),
        Result("Chuyển hướng HTTPS", s.SECURE_SSL_REDIRECT is True),
        Result("HSTS >= 1 năm", s.SECURE_HSTS_SECONDS >= 31536000, str(s.SECURE_HSTS_SECONDS)),
        Result(
            "Cookie chỉ gửi qua HTTPS",
            s.SESSION_COOKIE_SECURE and s.CSRF_COOKIE_SECURE and s.REFRESH_COOKIE_SECURE,
        ),
        Result("FRONTEND_URL dùng https", _https(s.FRONTEND_URL), s.FRONTEND_URL),
        Result(
            "CORS chỉ cho origin https",
            bool(s.CORS_ALLOWED_ORIGINS) and all(map(_https, s.CORS_ALLOWED_ORIGINS)),
            ",".join(s.CORS_ALLOWED_ORIGINS),
        ),
        Result(
            "FRONTEND_URL nằm trong CORS_ALLOWED_ORIGINS", s.FRONTEND_URL in s.CORS_ALLOWED_ORIGINS
        ),
        Result(
            "Đường dẫn Django admin không mặc định",
            s.DJANGO_ADMIN_URL not in {"admin/", "django-admin/"},
            s.DJANGO_ADMIN_URL,
        ),
        Result(
            "Gửi email qua SMTP có mã hoá",
            s.EMAIL_BACKEND == "django.core.mail.backends.smtp.EmailBackend"
            and (s.EMAIL_USE_TLS or getattr(s, "EMAIL_USE_SSL", False)),
            s.EMAIL_BACKEND.rsplit(".", 1)[-1],
        ),
        Result(
            "DEFAULT_FROM_EMAIL là tên miền thật",
            "localhost" not in s.DEFAULT_FROM_EMAIL and "example" not in s.DEFAULT_FROM_EMAIL,
            s.DEFAULT_FROM_EMAIL,
        ),
        Result("Celery không chạy eager", s.CELERY_TASK_ALWAYS_EAGER is False),
        Result("Media trên object storage (USE_S3)", s.USE_S3 is True, warning=not production),
        Result(
            "MEDIA_PUBLIC_BASE_URL dùng https (CDN)",
            not s.MEDIA_PUBLIC_BASE_URL or _https(s.MEDIA_PUBLIC_BASE_URL),
            s.MEDIA_PUBLIC_BASE_URL or "(trống: URL ký tạm từ S3)",
        ),
        Result(
            "Bắt buộc 2FA cho quản trị viên", s.ADMIN_MFA_REQUIRED is True, warning=not production
        ),
        Result("Theo dõi lỗi (SENTRY_DSN)", getattr(s, "SENTRY_ENABLED", False), warning=True),
    ]
    controller = s.DATA_CONTROLLER
    results.append(
        Result(
            "Chính sách quyền riêng tư có đơn vị chịu trách nhiệm và đầu mối bảo vệ dữ liệu",
            all(controller[k] for k in ("name", "email", "dpo_email")),
            "DATA_CONTROLLER_NAME, DATA_CONTROLLER_EMAIL, DPO_EMAIL",
        )
    )
    try:
        Fernet(s.MFA_ENCRYPTION_KEY.encode())
        results.append(Result("MFA_ENCRYPTION_KEY là khoá Fernet hợp lệ", True))
    except (ValueError, TypeError):
        results.append(Result("MFA_ENCRYPTION_KEY là khoá Fernet hợp lệ", False))
    return results


def database_checks(app_role: str) -> list[Result]:
    with connection.cursor() as cursor:
        cursor.execute("SELECT rolsuper FROM pg_roles WHERE rolname = current_user")
        superuser = cursor.fetchone()[0]
        cursor.execute("SELECT 1 FROM pg_roles WHERE rolname = %s", [app_role])
        role_exists = cursor.fetchone() is not None
        audit_writable = None
        if role_exists:
            cursor.execute(
                "SELECT has_table_privilege(%s, 'audit_logs', 'UPDATE')"
                " OR has_table_privilege(%s, 'audit_logs', 'DELETE')",
                [app_role, app_role],
            )
            audit_writable = cursor.fetchone()[0]
    return [
        Result("Ứng dụng không kết nối DB bằng superuser", not superuser),
        Result(f"Role ứng dụng {app_role} tồn tại", role_exists),
        Result("Role ứng dụng không sửa/xoá được audit log", audit_writable is False),
    ]


def data_checks() -> list[Result]:
    results = []
    for model in apps.get_models():
        if any(f.name == "is_demo" for f in model._meta.get_fields()):
            count = model._default_manager.filter(is_demo=True).count()
            results.append(
                Result(f"Không có dữ liệu demo: {model._meta.db_table}", count == 0, f"{count}")
            )
    admins = User.objects.filter(role=Role.ADMIN, is_active=True, deleted_at__isnull=True)
    without_mfa = admins.exclude(mfa__confirmed_at__isnull=False)
    results.append(Result("Có ít nhất một quản trị viên", admins.exists(), str(admins.count())))
    results.append(
        Result(
            "Mọi quản trị viên đã bật 2FA",
            not without_mfa.exists(),
            ", ".join(without_mfa.values_list("email", flat=True)[:5]),
        )
    )
    lesson = apps.get_model("learning", "Lesson")
    published = lesson.objects.filter(status="published", is_demo=False).count()
    results.append(Result("Có bài học thật đã xuất bản", published > 0, str(published)))
    return results


class Command(BaseCommand):
    help = "Kiểm tra cấu hình, cơ sở dữ liệu và dữ liệu trước khi ra mắt."

    def add_arguments(self, parser):
        parser.add_argument(
            "--deploy-only",
            action="store_true",
            help="Chỉ kiểm tra cấu hình và quyền DB (chạy ở mỗi lần deploy).",
        )
        parser.add_argument("--app-role", default="aikids_app")

    def handle(self, *args, deploy_only, app_role, **options):
        results = settings_checks() + database_checks(app_role)
        if not deploy_only:
            results += data_checks()

        failed = 0
        for r in results:
            if r.ok:
                mark = self.style.SUCCESS("ĐẠT ")
            elif r.warning:
                mark = self.style.WARNING("CẢNH BÁO")
            else:
                mark = self.style.ERROR("KHÔNG ĐẠT")
                failed += 1
            detail = f"  ({r.detail})" if r.detail else ""
            self.stdout.write(f"[{mark}] {r.name}{detail}")

        self.stdout.write("Django check --deploy:")
        try:
            call_command("check", deploy=True, fail_level="WARNING")
        except SystemCheckError as exc:
            self.stdout.write(self.style.ERROR(str(exc)))
            failed += 1
        if failed:
            raise CommandError(f"{failed} mục không đạt. Sửa trước khi ra mắt.")
        self.stdout.write(self.style.SUCCESS("Tất cả mục bắt buộc đều đạt."))
