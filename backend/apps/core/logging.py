"""Structured JSON logging with request id and redaction of sensitive values (NFR-07)."""

import json
import logging
import re
from datetime import UTC, datetime

from .context import get_request_id

_SENSITIVE_KEYS = re.compile(
    r"(password|passwd|token|secret|authorization|cookie|pin|refresh|access)", re.I
)
_EMAIL = re.compile(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}")
_BEARER = re.compile(r"(Bearer\s+)[A-Za-z0-9\-_.=]+", re.I)
_JWT = re.compile(r"eyJ[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+")
_KV = re.compile(
    r"((?:password|token|secret|pin|refresh|access)[\"']?\s*[:=]\s*[\"']?)[^\s\"',&}]+", re.I
)
REDACTED = "[REDACTED]"


def redact_text(text: str) -> str:
    text = _BEARER.sub(r"\1" + REDACTED, text)
    text = _JWT.sub(REDACTED, text)
    text = _KV.sub(r"\1" + REDACTED, text)
    return _EMAIL.sub("[EMAIL]", text)


def redact_value(value):
    if isinstance(value, dict):
        return {
            k: (REDACTED if _SENSITIVE_KEYS.search(str(k)) else redact_value(v))
            for k, v in value.items()
        }
    if isinstance(value, list | tuple):
        return type(value)(redact_value(v) for v in value)
    if isinstance(value, str):
        return redact_text(value)
    return value


class RequestIDFilter(logging.Filter):
    def filter(self, record):
        record.request_id = getattr(record, "request_id", None) or get_request_id()
        return True


class RedactSensitiveFilter(logging.Filter):
    def filter(self, record):
        try:
            message = record.getMessage()
        except Exception:  # noqa: BLE001 - never break logging
            return True
        record.msg = redact_text(message)
        record.args = None
        extra = getattr(record, "data", None)
        if extra is not None:
            record.data = redact_value(extra)
        return True


class JSONFormatter(logging.Formatter):
    def format(self, record):
        payload = {
            "ts": datetime.fromtimestamp(record.created, tz=UTC).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
            "request_id": getattr(record, "request_id", ""),
        }
        data = getattr(record, "data", None)
        if data is not None:
            payload["data"] = data
        if record.exc_info:
            payload["exc"] = redact_text(self.formatException(record.exc_info))
        return json.dumps(payload, ensure_ascii=False, default=str)
