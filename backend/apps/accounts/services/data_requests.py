"""Data export and deletion requests (FR-PAR-07, UC "Yêu cầu xuất/xóa dữ liệu").

- Export: processed right away by a worker (deadline 72h); a ZIP with the full JSON and one
  CSV file per table (SRS FR-PAR-07: "file JSON/CSV") is kept in private storage and
  downloadable by the owner for 7 days.
- Delete (whole account): scheduled with a grace period (30 days by default). During the
  grace period the user can log in and cancel. When due, the account and everything that
  cascades from it are hard-deleted.

Other apps contribute their part of an export through `register_exporter`.
"""

import csv
import io
import json
import logging
import zipfile
from collections.abc import Callable
from datetime import timedelta

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.core.audit import log_action
from apps.core.exceptions import ConflictError

from .. import emails
from ..models import (
    OPEN_DATA_REQUEST_STATUSES,
    DataRequest,
    DataRequestStatus,
    DataRequestType,
    User,
)
from ..signals import user_deleting
from . import sessions as session_service

logger = logging.getLogger("aikids.privacy")

EXPORT_FORMAT_VERSION = 1
_exporters: dict[str, Callable[[User], object]] = {}


def register_exporter(section: str, func: Callable[[User], object]) -> None:
    """Register a callable returning JSON-serialisable data for `section` of an export."""
    _exporters[section] = func


def registered_sections() -> list[str]:
    return sorted(_exporters)


def build_export(user: User) -> dict:
    return {
        "format_version": EXPORT_FORMAT_VERSION,
        "generated_at": timezone.now().isoformat(),
        "sections": {name: _exporters[name](user) for name in registered_sections()},
    }


# ---------------------------------------------------------------------------------------
# CSV tables for the export archive
# ---------------------------------------------------------------------------------------
_FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")

ARCHIVE_README = """AI Kids - du lieu ca nhan cua ban / your personal data

data.json  : toan bo du lieu, dung cau truc goc / everything, original structure.
*.csv      : cung du lieu, moi bang mot tep (UTF-8, mo duoc bang Excel hoac Google Sheets).
             Bang con co cot <bang-cha>_id hoac child_id de noi voi bang cha.
             Same data, one file per table; child tables carry the parent's id.
"""


def _is_table(value) -> bool:
    return isinstance(value, list) and bool(value) and all(isinstance(v, dict) for v in value)


def _cell(value) -> str:
    if value is None:
        return ""
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, list) and all(not isinstance(v, (dict, list)) for v in value):
        text = "; ".join(_cell(v) for v in value)
    elif isinstance(value, (dict, list)):
        text = json.dumps(value, ensure_ascii=False, default=str)
    else:
        text = str(value)
    # Spreadsheet formula injection (OWASP): user-entered text such as a child's nickname
    # must never run as a formula when the parent opens the file.
    if text.startswith(_FORMULA_PREFIXES):
        text = "'" + text
    return text


def _collect_tables(name: str, value, context: dict, tables: dict[str, list[dict]]) -> None:
    if isinstance(value, dict):
        tables_inside = {k: v for k, v in value.items() if isinstance(v, (dict, list))}
        if tables_inside and all(isinstance(v, (dict, list)) for v in value.values()):
            for key, sub in value.items():
                _collect_tables(f"{name}.{key}", sub, context, tables)
            return
        value = [value]
    if not _is_table(value):
        if isinstance(value, list) and value:
            tables.setdefault(name, []).extend({**context, "value": _cell(v)} for v in value)
        return
    last = name.rsplit(".", 1)[-1]
    for row in value:
        flat = {**context}
        nested = {}
        for key, cell in row.items():
            if _is_table(cell):
                nested[key] = cell
            else:
                flat[key] = cell
        tables.setdefault(name, []).append(flat)
        child_context = {**context}
        if "id" in row:
            child_context[f"{last}_id"] = row["id"]
        if "child_id" in row:
            child_context["child_id"] = row["child_id"]
        for key, sub in nested.items():
            _collect_tables(f"{name}.{key}", sub, child_context, tables)


def export_tables(export: dict) -> dict[str, list[dict]]:
    tables: dict[str, list[dict]] = {}
    for section, value in export["sections"].items():
        _collect_tables(section, value, {}, tables)
    return tables


def _csv_bytes(rows: list[dict]) -> bytes:
    columns: list[str] = []
    for row in rows:
        columns.extend(k for k in row if k not in columns)
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(columns)
    for row in rows:
        writer.writerow([_cell(row.get(column)) for column in columns])
    # BOM so that Excel opens Vietnamese text as UTF-8.
    return ("\ufeff" + buffer.getvalue()).encode("utf-8")


def build_export_archive(user: User) -> bytes:
    export = build_export(user)
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("README.txt", ARCHIVE_README)
        archive.writestr("data.json", json.dumps(export, ensure_ascii=False, indent=2, default=str))
        for name, rows in sorted(export_tables(export).items()):
            archive.writestr(f"{name.replace('.', '__')}.csv", _csv_bytes(rows))
    return buffer.getvalue()


# ---------------------------------------------------------------------------------------
# Creating / cancelling
# ---------------------------------------------------------------------------------------
@transaction.atomic
def create_request(user: User, request_type: str, *, password: str | None, request=None):
    if request_type not in DataRequestType.values:
        raise ValidationError({"request_type": ["Loại yêu cầu không hợp lệ."]})
    if request_type == DataRequestType.DELETE and not user.check_password(password or ""):
        raise ValidationError({"password": ["Mật khẩu không đúng."]})

    now = timezone.now()
    if request_type == DataRequestType.EXPORT:
        due_at = now + timedelta(hours=settings.DATA_EXPORT_DUE_HOURS)
    else:
        due_at = now + timedelta(days=settings.DATA_DELETE_GRACE_DAYS)
    try:
        with transaction.atomic():
            data_request = DataRequest.objects.create(
                requested_by=user, request_type=request_type, due_at=due_at
            )
    except IntegrityError as exc:
        raise ConflictError("Bạn đã có một yêu cầu cùng loại đang được xử lý.") from exc

    log_action(
        "data_request.create",
        actor=user,
        request=request,
        target=data_request,
        metadata={"request_type": request_type},
    )
    if request_type == DataRequestType.DELETE:
        user.deleted_at = now
        user.save(update_fields=["deleted_at", "updated_at"])
        session_service.revoke_all_sessions(user, reason="account_deletion")
        emails.send_account_deletion_scheduled_email(user, due_at)
    else:
        from ..tasks import process_data_request

        request_id = str(data_request.pk)
        transaction.on_commit(lambda: process_data_request.delay(request_id))
    return data_request


@transaction.atomic
def cancel_request(user: User, data_request: DataRequest, request=None) -> DataRequest:
    locked = DataRequest.objects.select_for_update().get(pk=data_request.pk, requested_by=user)
    if locked.status != DataRequestStatus.PENDING:
        raise ConflictError("Chỉ có thể hủy yêu cầu đang chờ xử lý.")
    if locked.request_type == DataRequestType.EXPORT:
        raise ConflictError("Yêu cầu xuất dữ liệu được xử lý ngay nên không thể hủy.")
    locked.status = DataRequestStatus.CANCELLED
    locked.cancelled_at = timezone.now()
    locked.save(update_fields=["status", "cancelled_at", "updated_at"])
    if locked.request_type == DataRequestType.DELETE:
        user.deleted_at = None
        user.save(update_fields=["deleted_at", "updated_at"])
    log_action("data_request.cancel", actor=user, request=request, target=locked)
    return locked


# ---------------------------------------------------------------------------------------
# Processing (Celery worker / management command)
# ---------------------------------------------------------------------------------------
def _claim(request_id) -> DataRequest | None:
    with transaction.atomic():
        data_request = (
            DataRequest.objects.select_for_update(skip_locked=True, of=("self",))
            .select_related("requested_by")
            .filter(pk=request_id, status=DataRequestStatus.PENDING)
            .first()
        )
        if data_request is None:
            return None
        data_request.status = DataRequestStatus.PROCESSING
        data_request.save(update_fields=["status", "updated_at"])
        return data_request


def _fail(data_request: DataRequest, reason: str) -> None:
    data_request.status = DataRequestStatus.FAILED
    data_request.failure_reason = reason[:255]
    data_request.save(update_fields=["status", "failure_reason", "updated_at"])


def _process_export(data_request: DataRequest) -> None:
    user = data_request.requested_by
    key = f"{settings.DATA_EXPORT_STORAGE_PREFIX}/{data_request.pk}.zip"
    saved_key = default_storage.save(key, ContentFile(build_export_archive(user)))
    now = timezone.now()
    data_request.result_file_key = saved_key
    data_request.result_expires_at = now + timedelta(days=settings.DATA_EXPORT_AVAILABLE_DAYS)
    data_request.status = DataRequestStatus.COMPLETED
    data_request.completed_at = now
    data_request.save(
        update_fields=[
            "result_file_key",
            "result_expires_at",
            "status",
            "completed_at",
            "updated_at",
        ]
    )
    log_action("data_request.complete", target=data_request, metadata={"request_type": "export"})
    emails.send_export_ready_email(user, data_request.result_expires_at)


@transaction.atomic
def _process_account_deletion(data_request: DataRequest) -> None:
    user = User.objects.select_for_update().get(pk=data_request.requested_by_id)
    user_id = str(user.pk)
    user_deleting.send(sender=User, user=user)
    data_request.status = DataRequestStatus.COMPLETED
    data_request.completed_at = timezone.now()
    data_request.save(update_fields=["status", "completed_at", "updated_at"])
    # Remove export files of this user before the FK is nulled.
    for key in (
        DataRequest.objects.filter(requested_by=user)
        .exclude(result_file_key="")
        .values_list("result_file_key", flat=True)
    ):
        transaction.on_commit(lambda k=key: default_storage.delete(k))
    DataRequest.objects.filter(requested_by=user).exclude(result_file_key="").update(
        result_file_key="", result_expires_at=None
    )
    user.delete()  # cascades sessions, consents, teacher profile, ...
    log_action(
        "data_request.complete",
        target=data_request,
        metadata={"request_type": "delete", "deleted_user_id": user_id},
    )


def process_request_by_id(request_id) -> bool:
    data_request = _claim(request_id)
    if data_request is None:
        return False
    if data_request.requested_by_id is None:
        _fail(data_request, "requester_missing")
        return False
    try:
        if data_request.request_type == DataRequestType.EXPORT:
            _process_export(data_request)
        else:
            if data_request.due_at > timezone.now():
                # Not due yet: put it back (should not happen through process_due_requests).
                data_request.status = DataRequestStatus.PENDING
                data_request.save(update_fields=["status", "updated_at"])
                return False
            _process_account_deletion(data_request)
    except Exception as exc:
        logger.exception("Data request processing failed")
        _fail(data_request, type(exc).__name__)
        return False
    return True


def process_due_requests() -> int:
    """Run every pending export, and every deletion whose grace period has ended."""
    now = timezone.now()
    exports = DataRequest.objects.filter(
        status=DataRequestStatus.PENDING, request_type=DataRequestType.EXPORT
    ).values_list("pk", flat=True)
    deletions = DataRequest.objects.filter(
        status=DataRequestStatus.PENDING, request_type=DataRequestType.DELETE, due_at__lte=now
    ).values_list("pk", flat=True)
    done = 0
    for pk in [*exports, *deletions]:
        done += int(process_request_by_id(pk))
    return done


def purge_expired_exports() -> int:
    expired = DataRequest.objects.filter(
        request_type=DataRequestType.EXPORT,
        result_expires_at__lte=timezone.now(),
    ).exclude(result_file_key="")
    count = 0
    for data_request in expired:
        default_storage.delete(data_request.result_file_key)
        data_request.result_file_key = ""
        data_request.save(update_fields=["result_file_key", "updated_at"])
        count += 1
    return count


def open_requests(user: User):
    return DataRequest.objects.filter(requested_by=user, status__in=OPEN_DATA_REQUEST_STATUSES)
