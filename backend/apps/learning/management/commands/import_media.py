from pathlib import Path

from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError

from apps.learning.media import store_media
from apps.learning.models import MediaKind


class Command(BaseCommand):
    help = "Nhập tệp ảnh/âm thanh vào thư viện media (kiểm tra định dạng thật, dung lượng, SVG)."

    def add_arguments(self, parser):
        parser.add_argument("paths", nargs="+", type=Path)
        parser.add_argument("--kind", required=True, choices=MediaKind.values)
        parser.add_argument("--license", required=True, help="Nguồn / giấy phép sử dụng")
        parser.add_argument("--alt", default="", help="Mô tả ảnh (cho trình đọc màn hình)")

    def handle(self, *args, **options):
        for path in options["paths"]:
            if not path.is_file():
                raise CommandError(f"Không tìm thấy tệp: {path}")
            try:
                asset = store_media(
                    path.read_bytes(),
                    kind=options["kind"],
                    license_note=options["license"],
                    alt_text=options["alt"] or path.stem,
                )
            except ValidationError as exc:
                raise CommandError(f"{path}: {'; '.join(exc.messages)}") from exc
            self.stdout.write(f"{asset.pk}\t{path.name}")
