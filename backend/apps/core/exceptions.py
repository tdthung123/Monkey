"""Uniform error format (doc 09, section 9.7).

{"error": {"code": "...", "message": "...", "details": {...}, "request_id": "..."}}
"""

import logging

from django.core.exceptions import PermissionDenied as DjangoPermissionDenied
from django.core.exceptions import ValidationError as DjangoValidationError
from django.http import Http404, JsonResponse
from rest_framework import exceptions, status
from rest_framework.views import exception_handler as drf_exception_handler

from .context import get_request_id

logger = logging.getLogger("aikids.errors")


class ConflictError(exceptions.APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "Yêu cầu xung đột với trạng thái hiện tại của dữ liệu."
    default_code = "conflict"


class GoneError(exceptions.APIException):
    status_code = status.HTTP_410_GONE
    default_detail = "Tài nguyên không còn khả dụng."
    default_code = "gone"


class LockedError(exceptions.APIException):
    """Too many failed attempts: behaves like a rate limit for the client."""

    status_code = status.HTTP_429_TOO_MANY_REQUESTS
    default_detail = "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau."
    default_code = "rate_limited"


_CODE_BY_STATUS = {
    400: "validation_error",
    401: "not_authenticated",
    403: "permission_denied",
    404: "not_found",
    405: "method_not_allowed",
    406: "not_acceptable",
    409: "conflict",
    410: "gone",
    413: "payload_too_large",
    415: "unsupported_media_type",
    429: "rate_limited",
}

_DEFAULT_MESSAGES = {
    "validation_error": "Dữ liệu không hợp lệ.",
    "not_authenticated": "Bạn cần đăng nhập để tiếp tục.",
    "permission_denied": "Bạn không có quyền thực hiện thao tác này.",
    "not_found": "Không tìm thấy dữ liệu.",
    "method_not_allowed": "Phương thức không được hỗ trợ.",
    "rate_limited": "Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau.",
    "server_error": "Đã có lỗi xảy ra. Vui lòng thử lại sau.",
}


def error_body(code: str, message: str, details=None) -> dict:
    return {
        "error": {
            "code": code,
            "message": message,
            "details": details or {},
            "request_id": get_request_id(),
        }
    }


def _message_from_detail(detail, fallback):
    if isinstance(detail, str):
        return detail
    if isinstance(detail, list) and detail and isinstance(detail[0], str):
        return detail[0]
    if isinstance(detail, dict) and isinstance(detail.get("detail"), str):
        return detail["detail"]
    return fallback


def api_exception_handler(exc, context):
    if isinstance(exc, Http404):
        exc = exceptions.NotFound()
    elif isinstance(exc, DjangoPermissionDenied):
        exc = exceptions.PermissionDenied()
    elif isinstance(exc, DjangoValidationError):
        # Model/service validation (e.g. the content workflow) becomes a normal 400.
        detail = (
            exc.message_dict if hasattr(exc, "error_dict") else {"non_field_errors": exc.messages}
        )
        exc = exceptions.ValidationError(detail)

    response = drf_exception_handler(exc, context)
    if response is None:
        logger.exception("Unhandled exception", exc_info=exc)
        return JsonResponse(
            error_body("server_error", _DEFAULT_MESSAGES["server_error"]),
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    code = _CODE_BY_STATUS.get(response.status_code, "error")
    if isinstance(exc, exceptions.APIException) and response.status_code not in (400, 401):
        custom = exc.default_code if isinstance(exc.default_code, str) else None
        if custom in {"conflict", "gone", "rate_limited"}:
            code = custom

    detail = response.data
    details = {}
    if isinstance(exc, exceptions.ValidationError):
        message = _DEFAULT_MESSAGES["validation_error"]
        details = detail if isinstance(detail, dict) else {"non_field_errors": detail}
    else:
        message = _message_from_detail(detail, _DEFAULT_MESSAGES.get(code, "Lỗi."))
        reason = getattr(getattr(exc, "detail", None), "code", None)
        if isinstance(exc, exceptions.Throttled):
            # DRF's own text is English ("Request was throttled..."): keep ours.
            message = _DEFAULT_MESSAGES["rate_limited"]
            if exc.wait is not None:
                details = {"retry_after_seconds": int(exc.wait)}
        elif isinstance(detail, dict):
            details = {k: v for k, v in detail.items() if k not in ("detail", "messages")}
            details.pop("code", None)
        if isinstance(reason, str) and reason not in (code, exc.default_code):
            # Machine-readable sub-reason, e.g. "consent_required", "pin_required".
            details = {**details, "reason": reason}

    response.data = error_body(code, message, details)
    return response


# Django-level handlers so that non-DRF 404/500 also return JSON.
def handler404(request, exception=None):
    return JsonResponse(error_body("not_found", _DEFAULT_MESSAGES["not_found"]), status=404)


def handler500(request):
    return JsonResponse(error_body("server_error", _DEFAULT_MESSAGES["server_error"]), status=500)
