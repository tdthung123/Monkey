from django.core.management.base import BaseCommand

from apps.children.services import purge_deleted_children


class Command(BaseCommand):
    help = "Xóa vĩnh viễn hồ sơ trẻ đã xóa mềm quá 30 ngày (dự phòng cho Celery Beat)."

    def handle(self, *args, **options):
        self.stdout.write(self.style.SUCCESS(f"Đã xóa vĩnh viễn {purge_deleted_children()} hồ sơ."))
