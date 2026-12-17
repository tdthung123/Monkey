from django.contrib.auth.models import Group
from django.core.management.base import BaseCommand, CommandError

from apps.accounts.models import User
from apps.admin_api.groups import ALL
from apps.core.audit import log_action


class Command(BaseCommand):
    help = "Gán nhóm quản trị cho một tài khoản admin (thay toàn bộ nhóm hiện có)."

    def add_arguments(self, parser):
        parser.add_argument("email")
        parser.add_argument("groups", nargs="*", choices=ALL)

    def handle(self, *args, email, groups, **options):
        user = User.objects.filter(email__iexact=email, role="admin").first()
        if user is None:
            raise CommandError("Không tìm thấy tài khoản admin với email này.")
        user.groups.set(Group.objects.filter(name__in=groups))
        log_action("admin.groups_set", target=user, metadata={"groups": sorted(groups)})
        self.stdout.write(self.style.SUCCESS(f"Đã gán: {', '.join(groups) or '(không nhóm nào)'}"))
