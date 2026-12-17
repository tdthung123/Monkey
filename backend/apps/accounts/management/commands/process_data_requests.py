from django.core.management.base import BaseCommand

from apps.accounts.services.data_requests import process_due_requests, purge_expired_exports


class Command(BaseCommand):
    help = "Xử lý yêu cầu xuất/xóa dữ liệu đến hạn, dọn tệp xuất hết hạn (dự phòng cho Beat)."

    def handle(self, *args, **options):
        done = process_due_requests()
        purged = purge_expired_exports()
        self.stdout.write(self.style.SUCCESS(f"Đã xử lý {done} yêu cầu, xóa {purged} tệp hết hạn."))
