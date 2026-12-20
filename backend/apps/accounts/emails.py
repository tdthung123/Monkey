"""Transactional emails. Rendered here, delivered asynchronously by Celery."""

from django.conf import settings
from django.db import transaction
from django.template.loader import render_to_string

from .tasks import send_email
from .tokens import encode_uid, make_email_verification_token, password_reset_token_generator


def _send(user, template: str, subject: str, context: dict) -> None:
    ctx = {"user": user, "frontend_url": settings.FRONTEND_URL, **context}
    text_body = render_to_string(f"emails/{template}.txt", ctx)
    html_body = render_to_string(f"emails/{template}.html", ctx)
    to = user.email
    transaction.on_commit(lambda: send_email.delay(to, subject, text_body, html_body))


def send_verification_email(user) -> None:
    token = make_email_verification_token(user)
    link = f"{settings.FRONTEND_URL}/xac-minh-email?token={token}"
    _send(user, "verify_email", "AI Kids – Xác minh địa chỉ email", {"link": link})


def send_password_reset_email(user) -> None:
    token = password_reset_token_generator.make_token(user)
    link = f"{settings.FRONTEND_URL}/dat-lai-mat-khau?uid={encode_uid(user)}&token={token}"
    _send(user, "password_reset", "AI Kids – Đặt lại mật khẩu", {"link": link})


def send_password_changed_email(user) -> None:
    _send(user, "password_changed", "AI Kids – Mật khẩu đã được thay đổi", {})


def send_account_deletion_scheduled_email(user, due_at) -> None:
    _send(
        user,
        "deletion_scheduled",
        "AI Kids – Yêu cầu xóa tài khoản",
        {"due_at": due_at, "grace_days": settings.DATA_DELETE_GRACE_DAYS},
    )


def send_export_ready_email(user, available_until) -> None:
    _send(
        user,
        "export_ready",
        "AI Kids – Dữ liệu của bạn đã sẵn sàng",
        {"available_until": available_until},
    )


def send_mfa_changed_email(user, *, enabled: bool) -> None:
    subject = "AI Kids – Đã bật xác thực 2 lớp" if enabled else "AI Kids – Đã tắt xác thực 2 lớp"
    _send(user, "mfa_changed", subject, {"enabled": enabled})
