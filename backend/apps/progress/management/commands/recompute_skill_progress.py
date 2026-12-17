from django.core.management.base import BaseCommand, CommandError

from apps.children.models import ChildProfile
from apps.progress.services import recompute_all


class Command(BaseCommand):
    help = "Tính lại skill_progress từ learning_results (một trẻ hoặc tất cả)."

    def add_arguments(self, parser):
        parser.add_argument("--child", help="UUID hồ sơ trẻ; bỏ trống = mọi trẻ có dữ liệu")

    def handle(self, *args, child=None, **options):
        children = ChildProfile.objects.filter(deleted_at__isnull=True, results__isnull=False)
        if child:
            children = ChildProfile.objects.filter(pk=child)
            if not children.exists():
                raise CommandError("Không tìm thấy hồ sơ trẻ.")
        total = 0
        for profile in children.distinct():
            total += recompute_all(profile)
        self.stdout.write(self.style.SUCCESS(f"Đã tính lại {total} dòng skill_progress."))
