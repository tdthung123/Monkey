import pytest
from cryptography.fernet import Fernet
from django.core.management import CommandError, call_command
from django.utils import timezone

from apps.accounts.models import AdminMFA, Role
from apps.core.management.commands.golive_check import data_checks, settings_checks

GOOD = {
    "ENVIRONMENT": "production",
    "DEBUG": False,
    "ALLOWED_HOSTS": ["api.aikids.vn"],
    "SECRET_KEY": "s" * 60,
    "IP_HASH_SALT": "h" * 40,
    "SECURE_SSL_REDIRECT": True,
    "SECURE_HSTS_SECONDS": 31536000,
    "SESSION_COOKIE_SECURE": True,
    "CSRF_COOKIE_SECURE": True,
    "REFRESH_COOKIE_SECURE": True,
    "FRONTEND_URL": "https://app.aikids.vn",
    "CORS_ALLOWED_ORIGINS": ["https://app.aikids.vn"],
    "DJANGO_ADMIN_URL": "qt-7f3k9/",
    "EMAIL_BACKEND": "django.core.mail.backends.smtp.EmailBackend",
    "EMAIL_USE_TLS": True,
    "DEFAULT_FROM_EMAIL": "AI Kids <no-reply@aikids.vn>",
    "CELERY_TASK_ALWAYS_EAGER": False,
    "USE_S3": True,
    "MEDIA_PUBLIC_BASE_URL": "https://cdn.aikids.vn",
    "ADMIN_MFA_REQUIRED": True,
}


@pytest.fixture
def good_settings(settings):
    for key, value in GOOD.items():
        setattr(settings, key, value)
    settings.SIMPLE_JWT = {**settings.SIMPLE_JWT, "SIGNING_KEY": "j" * 60}
    settings.MFA_ENCRYPTION_KEY = Fernet.generate_key().decode()
    settings.DATA_CONTROLLER = {
        **settings.DATA_CONTROLLER,
        "name": "Nhóm AI Kids",
        "email": "lienhe@aikids.vn",
        "dpo_email": "baovedulieu@aikids.vn",
    }
    return settings


def failures(results):
    return {r.name for r in results if not r.ok and not r.warning}


def test_production_settings_pass(good_settings):
    assert failures(settings_checks()) == set()


@pytest.mark.parametrize(
    ("key", "value", "check"),
    [
        ("DEBUG", True, "DEBUG tắt"),
        ("FRONTEND_URL", "http://app.aikids.vn", "FRONTEND_URL dùng https"),
        ("DJANGO_ADMIN_URL", "django-admin/", "Đường dẫn Django admin không mặc định"),
        (
            "DEFAULT_FROM_EMAIL",
            "AI Kids <no-reply@localhost>",
            "DEFAULT_FROM_EMAIL là tên miền thật",
        ),
        ("ADMIN_MFA_REQUIRED", False, "Bắt buộc 2FA cho quản trị viên"),
        ("USE_S3", False, "Media trên object storage (USE_S3)"),
        ("MFA_ENCRYPTION_KEY", "not-a-fernet-key", "MFA_ENCRYPTION_KEY là khoá Fernet hợp lệ"),
    ],
)
def test_each_bad_setting_fails(good_settings, key, value, check):
    setattr(good_settings, key, value)
    assert check in failures(settings_checks())


def test_missing_data_controller_fails(good_settings):
    good_settings.DATA_CONTROLLER = {**good_settings.DATA_CONTROLLER, "dpo_email": ""}
    assert (
        "Chính sách quyền riêng tư có đơn vị chịu trách nhiệm và đầu mối bảo vệ dữ liệu"
        in failures(settings_checks())
    )


def test_demo_data_and_admins_without_2fa_fail(make_user, make_child, parent):
    admin = make_user(role=Role.ADMIN)
    make_child(parent, is_demo=True)
    failed = failures(data_checks())
    assert "Không có dữ liệu demo: child_profiles" in failed
    assert "Mọi quản trị viên đã bật 2FA" in failed

    AdminMFA.objects.create(user=admin, secret_encrypted="x", confirmed_at=timezone.now())
    assert "Mọi quản trị viên đã bật 2FA" not in failures(data_checks())


def test_command_fails_on_a_development_configuration(db):
    with pytest.raises(CommandError, match="không đạt"):
        call_command("golive_check", "--deploy-only")
