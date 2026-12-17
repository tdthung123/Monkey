"""Media validation and storage (images / audio for children's content).

The real file type is detected from its bytes (magic numbers); the declared type or
file extension is never trusted. SVG files are accepted only when they contain no
active content (scripts, event handlers, external references).
"""

import hashlib
import re

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.db import transaction

from apps.core.uuid7 import uuid7

from .models import ALLOWED_MIME_TYPES, MAX_AUDIO_BYTES, MAX_IMAGE_BYTES, MediaAsset, MediaKind

_EXTENSIONS = {
    "image/webp": "webp",
    "image/png": "png",
    "image/svg+xml": "svg",
    "audio/mpeg": "mp3",
    "audio/ogg": "ogg",
}
_SVG_FORBIDDEN = re.compile(
    rb"(<script|<foreignobject|<iframe|<embed|<object|javascript:|\son[a-z]+\s*=|"
    rb"<!entity|<!doctype|xlink:href\s*=\s*[\"'](?!#)|\shref\s*=\s*[\"'](?!#))",
    re.I,
)


def sniff_mime(data: bytes) -> str | None:
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    if data.startswith(b"OggS"):
        return "audio/ogg"
    if data.startswith(b"ID3") or (len(data) > 1 and data[0] == 0xFF and data[1] & 0xE0 == 0xE0):
        return "audio/mpeg"
    head = data[:1024].lstrip().lower()
    if head.startswith(b"<svg") or (head.startswith(b"<?xml") and b"<svg" in head):
        return "image/svg+xml"
    return None


def validate_media_bytes(data: bytes, kind: str) -> str:
    """Return the detected MIME type or raise ValidationError."""
    if kind not in MediaKind.values:
        raise ValidationError({"kind": ["Loại media không hợp lệ."]})
    if not data:
        raise ValidationError({"file": ["Tệp rỗng."]})
    limit = MAX_IMAGE_BYTES if kind == MediaKind.IMAGE else MAX_AUDIO_BYTES
    if len(data) > limit:
        raise ValidationError({"file": [f"Tệp vượt quá {limit // (1024 * 1024)} MB."]})
    mime = sniff_mime(data)
    if mime not in ALLOWED_MIME_TYPES[kind]:
        raise ValidationError({"file": ["Định dạng tệp không được hỗ trợ."]})
    if mime == "image/svg+xml" and _SVG_FORBIDDEN.search(data):
        raise ValidationError({"file": ["SVG chứa nội dung hoạt động hoặc liên kết ngoài."]})
    return mime


@transaction.atomic
def store_media(
    data: bytes,
    *,
    kind: str,
    license_note: str,
    alt_text: str = "",
    duration_ms: int | None = None,
    uploaded_by=None,
    is_demo: bool = False,
) -> MediaAsset:
    if not license_note.strip():
        raise ValidationError({"license_note": ["Cần ghi rõ nguồn / giấy phép sử dụng."]})
    mime = validate_media_bytes(data, kind)
    checksum = hashlib.sha256(data).hexdigest()
    existing = MediaAsset.objects.filter(checksum_sha256=checksum).first()
    if existing is not None:
        return existing  # same file already in the library: reuse it
    asset_id = uuid7()
    key = f"{settings.MEDIA_CONTENT_PREFIX}/{kind}/{asset_id}.{_EXTENSIONS[mime]}"
    saved_key = default_storage.save(key, ContentFile(data))
    try:
        return MediaAsset.objects.create(
            id=asset_id,
            kind=kind,
            storage_key=saved_key,
            mime_type=mime,
            size_bytes=len(data),
            duration_ms=duration_ms,
            alt_text=alt_text,
            license_note=license_note.strip(),
            checksum_sha256=checksum,
            uploaded_by=uploaded_by,
            is_demo=is_demo,
        )
    except Exception:
        default_storage.delete(saved_key)
        raise


def media_url(asset: MediaAsset) -> str:
    base = settings.MEDIA_PUBLIC_BASE_URL
    if base:
        return f"{base.rstrip('/')}/{asset.storage_key}"
    return default_storage.url(asset.storage_key)
