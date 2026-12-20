import json
import logging
import uuid

import pytest
from django.core.cache import cache

from apps.core.audit import log_action
from apps.core.logging import JSONFormatter, RedactSensitiveFilter, RequestIDFilter, redact_text
from apps.core.models import AuditLog, ImmutableRecordError
from apps.core.utils import get_client_ip, hash_value
from apps.core.uuid7 import uuid7


def test_uuid7_version_variant_and_order():
    ids = [uuid7() for _ in range(200)]
    assert all(u.version == 7 for u in ids)
    assert all(u.variant == uuid.RFC_4122 for u in ids)
    assert len(set(ids)) == 200
    # Millisecond timestamp prefix is monotonic non-decreasing.
    prefixes = [u.int >> 80 for u in ids]
    assert prefixes == sorted(prefixes)


@pytest.mark.parametrize(
    "raw,leaked",
    [
        ("login parent@example.com failed", "parent@example.com"),
        ("Authorization: Bearer abc.def.ghi", "abc.def.ghi"),
        ("password=supersecret&x=1", "supersecret"),
        ('{"pin": "2580"}', "2580"),
        ("token eyJhbGciOi.eyJzdWIiOi.sig-part", "eyJhbGciOi.eyJzdWIiOi.sig-part"),
    ],
)
def test_redaction(raw, leaked):
    assert leaked not in redact_text(raw)


def test_json_log_line_has_request_id_and_redacts_data():
    record = logging.LogRecord("aikids", logging.INFO, __file__, 1, "user %s", ("a@b.vn",), None)
    record.data = {"password": "x", "nested": {"refresh": "y", "ok": "a@b.vn"}}
    RequestIDFilter().filter(record)
    RedactSensitiveFilter().filter(record)
    line = json.loads(JSONFormatter().format(record))
    assert line["message"] == "user [EMAIL]"
    assert line["data"]["password"] == "[REDACTED]"
    assert line["data"]["nested"] == {"refresh": "[REDACTED]", "ok": "[EMAIL]"}
    assert "request_id" in line


def test_hash_value_is_keyed_and_normalised(settings):
    assert hash_value("A@B.vn ") == hash_value("a@b.vn")
    first = hash_value("1.2.3.4")
    settings.IP_HASH_SALT = "another-salt"
    assert hash_value("1.2.3.4") != first
    assert hash_value("") == ""


def test_client_ip_respects_trusted_proxy_count(rf, settings):
    request = rf.get("/", HTTP_X_FORWARDED_FOR="6.6.6.6, 1.1.1.1", REMOTE_ADDR="10.0.0.1")
    settings.NUM_PROXIES = 0
    assert get_client_ip(request) == "10.0.0.1"  # header is not trusted
    settings.NUM_PROXIES = 1
    assert get_client_ip(request) == "1.1.1.1"  # spoofed left-most value ignored


@pytest.mark.django_db
class TestAuditLog:
    def test_append_only(self, parent):
        entry = log_action("test.action", actor=parent, target=parent, metadata={"a": 1})
        assert entry.actor_role == "parent"
        assert entry.target_type == "user" and entry.target_id == str(parent.pk)
        entry.action = "changed"
        with pytest.raises(ImmutableRecordError):
            entry.save()
        with pytest.raises(ImmutableRecordError):
            entry.delete()

    def test_actor_set_null_when_user_deleted(self, parent):
        log_action("test.action", actor=parent)
        parent.delete()
        assert AuditLog.objects.get(action="test.action").actor is None


@pytest.mark.django_db
class TestHttp:
    def test_request_id_header_generated_and_propagated(self, api):
        generated = api.get("/health/live")
        assert len(generated["X-Request-ID"]) == 32
        given = api.get("/health/live", HTTP_X_REQUEST_ID="req-12345678")
        assert given["X-Request-ID"] == "req-12345678"
        invalid = api.get("/health/live", HTTP_X_REQUEST_ID="bad id<script>")
        assert invalid["X-Request-ID"] != "bad id<script>"

    def test_api_security_headers(self, api, parent, login_as):
        public = api.get("/api/v1/legal/policies/current")
        assert public["Content-Security-Policy"] == "default-src 'none'; frame-ancestors 'none'"
        assert public["X-Content-Type-Options"] == "nosniff"
        assert public["X-Frame-Options"] == "DENY"
        assert "no-store" not in public.get("Cache-Control", "")
        private = login_as(parent).get("/api/v1/me")
        assert private["Cache-Control"] == "no-store"
        assert private["Content-Security-Policy"].startswith("default-src 'none'")
        docs = api.get("/api/v1/docs/")
        assert "Content-Security-Policy" not in docs

    def test_error_format_on_api_404(self, api):
        response = api.get("/api/v1/khong-ton-tai")
        assert response.status_code == 404
        body = response.json()
        assert body["error"]["code"] == "not_found"
        assert body["error"]["request_id"] == response["X-Request-ID"]

    def test_validation_error_format(self, api):
        response = api.post("/api/v1/auth/login", {}, format="json")
        body = response.json()["error"]
        assert response.status_code == 400
        assert body["code"] == "validation_error"
        assert set(body["details"]) == {"email", "password"}
        assert body["message"]

    def test_method_not_allowed(self, api):
        response = api.get("/api/v1/auth/login")
        assert response.status_code == 405
        assert response.json()["error"]["code"] == "method_not_allowed"

    def test_unhandled_exception_returns_uniform_500(self, api, monkeypatch):
        from apps.accounts import views

        def boom(*args, **kwargs):
            raise RuntimeError("secret internals")

        api.raise_request_exception = False
        monkeypatch.setattr(views.PoliciesView, "get", boom)
        response = api.get("/api/v1/legal/policies/current")
        assert response.status_code == 500
        assert response.json()["error"]["code"] == "server_error"
        assert "secret internals" not in response.content.decode()

    def test_health_ready(self, api):
        response = api.get("/health/ready")
        assert response.status_code == 200
        assert response.json()["checks"] == {"database": "ok", "cache": "ok"}

    def test_health_ready_reports_cache_failure(self, api, monkeypatch):
        def broken(*args, **kwargs):
            raise ConnectionError

        monkeypatch.setattr(cache, "set", broken)
        response = api.get("/health/ready")
        assert response.status_code == 503
        assert response.json()["checks"]["cache"] == "error"

    def test_swagger_and_schema(self, api):
        assert api.get("/api/v1/schema/").status_code == 200
        assert api.get("/api/v1/docs/").status_code == 200

    def test_security_headers(self, api):
        response = api.get("/health/live")
        assert response["X-Content-Type-Options"] == "nosniff"
        assert response["X-Frame-Options"] == "DENY"
