"""List the accounts to notify after a personal-data incident (docs/18-ung-pho-su-co.md).

    python manage.py incident_contacts --scope all > affected.csv
    python manage.py incident_contacts --scope active --since "2027-01-05T08:00+07:00" \
        --until "2027-01-05T12:00+07:00" --role parent > affected.csv

`all`    every account that is not deleted;
`active` accounts with a login session used inside the window (who was online when it
         happened).
The CSV goes to standard output (email, full name, role, number of child profiles) so it can
be handed to the person sending the notice. The file contains personal data: keep it on the
server and delete it after use. Each run is written to the audit log.
"""

import csv

from django.core.management.base import BaseCommand, CommandError
from django.db.models import Count, Q
from django.utils.dateparse import parse_datetime

from apps.accounts.models import AuthSession, Role, User
from apps.core.audit import log_action


def _when(value: str, name: str):
    parsed = parse_datetime(value) if value else None
    if parsed is None or parsed.tzinfo is None:
        raise CommandError(f"{name} cần dạng ISO có múi giờ, ví dụ 2027-01-05T08:00+07:00.")
    return parsed


class Command(BaseCommand):
    help = "Xuất danh sách tài khoản cần thông báo khi có sự cố dữ liệu (CSV ra stdout)."

    def add_arguments(self, parser):
        parser.add_argument("--scope", choices=["all", "active"], required=True)
        parser.add_argument("--since", default="")
        parser.add_argument("--until", default="")
        parser.add_argument("--role", choices=Role.values)

    def handle(self, *args, scope, since, until, role, **options):
        users = User.objects.filter(deleted_at__isnull=True)
        window = {}
        if scope == "active":
            start, end = _when(since, "--since"), _when(until, "--until")
            if start >= end:
                raise CommandError("--since phải trước --until.")
            active_ids = AuthSession.objects.filter(last_used_at__gte=start, last_used_at__lt=end)
            users = users.filter(pk__in=active_ids.values("user_id"))
            window = {"since": start.isoformat(), "until": end.isoformat()}
        if role:
            users = users.filter(role=role)
        users = users.annotate(
            child_count=Count("children", filter=Q(children__deleted_at__isnull=True))
        ).order_by("email")

        writer = csv.writer(self.stdout)
        writer.writerow(["email", "full_name", "role", "child_profiles"])
        count = 0
        for user in users.iterator():
            writer.writerow([user.email, user.full_name, user.role, user.child_count])
            count += 1
        log_action(
            "security.incident_contacts_exported",
            metadata={"scope": scope, "role": role or "all", "count": count, **window},
        )
        self.stderr.write(f"{count} tài khoản.")
