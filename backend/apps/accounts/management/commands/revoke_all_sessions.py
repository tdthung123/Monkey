"""Incident containment (docs/18-ung-pho-su-co.md): log everyone out at once.

    python manage.py revoke_all_sessions --reason "Nghi lộ khoá JWT, sự cố #2027-01" [--role admin]

Every refresh session is revoked, which also invalidates access tokens immediately (each
access token carries its session id). Users simply log in again.
"""

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import AuthSession, Role
from apps.core.audit import log_action


class Command(BaseCommand):
    help = "Thu hồi mọi phiên đăng nhập (dùng khi ứng phó sự cố). Ghi vào nhật ký hệ thống."

    def add_arguments(self, parser):
        parser.add_argument("--reason", required=True, help="Lý do / mã sự cố (≥ 10 ký tự)")
        parser.add_argument("--role", choices=Role.values, help="Chỉ thu hồi phiên của vai trò này")

    def handle(self, *args, reason, role, **options):
        if len(reason.strip()) < 10:
            raise CommandError("Lý do cần ít nhất 10 ký tự.")
        sessions = AuthSession.objects.filter(revoked_at__isnull=True)
        if role:
            sessions = sessions.filter(user__role=role)
        with transaction.atomic():
            now = timezone.now()
            count = sessions.update(revoked_at=now, revoke_reason="incident", updated_at=now)
            log_action(
                "security.sessions_revoked_all",
                metadata={"reason": reason.strip(), "role": role or "all", "count": count},
            )
        self.stdout.write(self.style.SUCCESS(f"Đã thu hồi {count} phiên đăng nhập."))
