from django.core.management.base import BaseCommand, CommandError

from apps.accounts.models import User
from apps.accounts.services import mfa
from apps.accounts.services.sessions import revoke_all_sessions
from apps.core.audit import log_action


class Command(BaseCommand):
    help = (
        "Đặt lại xác thực 2 lớp của một quản trị viên bị mất thiết bị và hết mã khôi phục. "
        "Mọi phiên của tài khoản bị thu hồi; lần đăng nhập sau phải cài 2FA lại."
    )

    def add_arguments(self, parser):
        parser.add_argument("email")
        parser.add_argument("--reason", required=True, help="Lý do (ghi vào nhật ký)")

    def handle(self, *args, email, reason, **options):
        user = User.objects.filter(email__iexact=email, role="admin").first()
        if user is None:
            raise CommandError("Không tìm thấy tài khoản admin với email này.")
        if len(reason.strip()) < 10:
            raise CommandError("Lý do cần ít nhất 10 ký tự.")
        mfa.reset(user)
        revoked = revoke_all_sessions(user, reason="mfa_reset")
        log_action(
            "mfa.reset_by_operator",
            target=user,
            metadata={"reason": reason.strip(), "revoked_sessions": revoked},
        )
        self.stdout.write(self.style.SUCCESS("Đã đặt lại 2FA và thu hồi mọi phiên."))
