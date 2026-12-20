"""Create load-test parents in a NON-production database.

    PERF_PASSWORD=... PERF_USERS=50 python manage.py shell < perf/seed_perf_users.py

Every account gets one child, child-data consent and a PIN. Accounts use the
`@perf.test` domain so they are easy to find and delete afterwards.
"""

import os

from django.conf import settings
from django.contrib.auth.hashers import make_password

from apps.accounts.models import User
from apps.accounts.services.consents import grant_consent, has_active_consent
from apps.children.models import ChildProfile

if settings.ENVIRONMENT in {"staging", "production"}:
    raise SystemExit("Không tạo tài khoản kiểm thử tải trên staging/production.")

password = os.environ["PERF_PASSWORD"]
count = int(os.environ.get("PERF_USERS", "50"))
version = settings.LEGAL_DOCUMENTS["privacy_policy"]["version"]
for i in range(count):
    user, created = User.objects.get_or_create(
        email=f"perf{i}@perf.test",
        defaults={"full_name": f"Tải {i}", "role": "parent", "is_email_verified": True},
    )
    user.set_password(password)
    user.parent_pin_hash = make_password("2580")
    user.save()
    if not has_active_consent(user, "child_data_processing"):
        grant_consent(user, "child_data_processing", version)
    if not ChildProfile.objects.filter(parent=user).exists():
        ChildProfile.objects.create(
            parent=user, display_name="Bé", age_group="4-5", avatar_key="bear"
        )
print(f"{count} tài khoản perf*@perf.test sẵn sàng")
