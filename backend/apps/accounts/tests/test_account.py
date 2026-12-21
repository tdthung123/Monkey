import pytest
from django.core import mail
from django.db import IntegrityError, transaction
from freezegun import freeze_time

from apps.accounts.models import (
    AuthSession,
    ConsentStatus,
    ConsentType,
    DataRequest,
    ParentConsent,
    Role,
    User,
)
from apps.accounts.services import auth as auth_service
from apps.accounts.services.data_requests import process_due_requests, purge_expired_exports
from apps.core.models import AuditLog
from conftest import PASSWORD, PRIVACY, TERMS

pytestmark = pytest.mark.django_db


# --------------------------------------------------------------------------------------
# /me and sessions
# --------------------------------------------------------------------------------------
class TestMe:
    def test_get_and_patch(self, parent, login_as):
        client = login_as(parent)
        assert client.get("/api/v1/me").data["email"] == parent.email
        response = client.patch(
            "/api/v1/me",
            {"full_name": "  Lê  Văn C ", "phone": "+84 912345678", "locale": "en"},
        )
        assert response.status_code == 200
        assert response.data["full_name"] == "Lê Văn C"
        assert response.data["locale"] == "en"

    def test_cannot_change_protected_fields(self, parent, login_as):
        client = login_as(parent)
        client.patch(
            "/api/v1/me",
            {
                "email": "x@example.com",
                "role": "admin",
                "is_staff": True,
                "is_email_verified": False,
            },
        )
        parent.refresh_from_db()
        assert parent.email == "parent@example.com"
        assert parent.role == Role.PARENT and not parent.is_staff and parent.is_email_verified

    @pytest.mark.parametrize("payload", [{"phone": "abc"}, {"locale": "fr"}, {"full_name": "a"}])
    def test_patch_validation(self, parent, login_as, payload):
        assert login_as(parent).patch("/api/v1/me", payload).status_code == 400


class TestSessions:
    def test_list_marks_current_and_hides_secrets(self, parent, login_as):
        login_as(parent)
        client = login_as(parent)
        response = client.get("/api/v1/auth/sessions")
        assert response.status_code == 200
        assert response.data["count"] == 2
        assert sum(item["is_current"] for item in response.data["results"]) == 1
        assert "refresh_jti" not in response.data["results"][0]
        assert "ip_hash" not in response.data["results"][0]

    def test_revoke_one_session(self, parent, login_as):
        other = login_as(parent)
        client = login_as(parent)
        other_id = next(
            item["id"]
            for item in client.get("/api/v1/auth/sessions").data["results"]
            if not item["is_current"]
        )
        assert client.delete(f"/api/v1/auth/sessions/{other_id}").status_code == 204
        assert other.get("/api/v1/me").status_code == 401
        assert client.get("/api/v1/me").status_code == 200

    def test_cannot_revoke_someone_elses_session_idor(self, parent, make_user, login_as):
        stranger = make_user(email="stranger@example.com")
        login_as(stranger)
        stranger_session = AuthSession.objects.get(user=stranger)
        response = login_as(parent).delete(f"/api/v1/auth/sessions/{stranger_session.pk}")
        assert response.status_code == 404
        stranger_session.refresh_from_db()
        assert stranger_session.revoked_at is None


class TestParentPin:
    def test_set_pin(self, parent, login_as):
        response = login_as(parent).put(
            "/api/v1/me/parent-pin", {"password": PASSWORD, "pin": "2580"}
        )
        assert response.status_code == 200
        parent.refresh_from_db()
        assert parent.parent_pin_hash and "2580" not in parent.parent_pin_hash
        assert auth_service.check_parent_pin(parent, "2580")
        assert not auth_service.check_parent_pin(parent, "2581")
        assert login_as(parent).get("/api/v1/me").data["has_parent_pin"] is True

    @pytest.mark.parametrize(
        "payload,field",
        [
            ({"password": "sai", "pin": "2580"}, "password"),
            ({"password": PASSWORD, "pin": "12a4"}, "pin"),
            ({"password": PASSWORD, "pin": "123"}, "pin"),
            ({"password": PASSWORD, "pin": "1111"}, "pin"),
            ({"password": PASSWORD, "pin": "123456"}, "pin"),
            ({"password": PASSWORD, "pin": "9876"}, "pin"),
        ],
    )
    def test_validation(self, parent, login_as, payload, field):
        response = login_as(parent).put("/api/v1/me/parent-pin", payload)
        assert response.status_code == 400
        assert field in response.data["error"]["details"]

    def test_teacher_has_no_pin(self, teacher, login_as):
        response = login_as(teacher).put(
            "/api/v1/me/parent-pin", {"password": PASSWORD, "pin": "2580"}
        )
        assert response.status_code == 403
        assert response.data["error"]["code"] == "permission_denied"

    def test_db_rejects_pin_for_non_parent(self, teacher):
        teacher.parent_pin_hash = "x"
        with pytest.raises(IntegrityError), transaction.atomic():
            teacher.save()


# --------------------------------------------------------------------------------------
# Legal & consents
# --------------------------------------------------------------------------------------
class TestConsents:
    def test_policies_are_public(self, api):
        response = api.get("/api/v1/legal/policies/current")
        assert response.status_code == 200
        assert response.data["terms"]["version"] == TERMS
        codes = {c["code"] for c in response.data["consent_types"]}
        assert {"child_data_processing", "ai_analysis", "teacher_sharing"} <= codes

    def test_policies_show_the_configured_data_controller(self, api, settings):
        settings.DATA_CONTROLLER = {
            **settings.DATA_CONTROLLER,
            "name": "Nhóm AI Kids",
            "dpo_email": "baovedulieu@aikids.vn",
            "processors": ["Máy chủ: Nhà cung cấp A (Việt Nam)"],
        }
        controller = api.get("/api/v1/legal/policies/current").data["controller"]
        assert controller["name"] == "Nhóm AI Kids"
        assert controller["dpo_email"] == "baovedulieu@aikids.vn"
        assert controller["hosting_location"] == "Việt Nam"
        assert controller["processors"] == ["Máy chủ: Nhà cung cấp A (Việt Nam)"]

    def test_grant_list_withdraw(self, parent, login_as):
        client = login_as(parent)
        created = client.post(
            "/api/v1/me/consents",
            {"consent_type": "child_data_processing", "policy_version": PRIVACY},
        )
        assert created.status_code == 201
        assert created.data["can_withdraw"] is True
        again = client.post(
            "/api/v1/me/consents",
            {"consent_type": "child_data_processing", "policy_version": PRIVACY},
        )
        assert again.status_code == 200 and again.data["id"] == created.data["id"]

        withdrawn = client.post(f"/api/v1/me/consents/{created.data['id']}/withdraw")
        assert withdrawn.status_code == 200
        assert withdrawn.data["status"] == "withdrawn"
        assert withdrawn.data["withdrawn_at"]
        active = {c["consent_type"] for c in client.get("/api/v1/me/consents").data}
        assert "child_data_processing" not in active
        history = client.get("/api/v1/me/consents?history=true").data
        assert any(c["status"] == "withdrawn" for c in history)
        assert AuditLog.objects.filter(action="consent.withdraw", actor=parent).exists()

    def test_withdraw_twice_conflicts(self, parent, login_as):
        client = login_as(parent)
        consent_id = client.post(
            "/api/v1/me/consents", {"consent_type": "ai_analysis", "policy_version": PRIVACY}
        ).data["id"]
        client.post(f"/api/v1/me/consents/{consent_id}/withdraw")
        response = client.post(f"/api/v1/me/consents/{consent_id}/withdraw")
        assert response.status_code == 409
        assert response.data["error"]["code"] == "conflict"

    def test_terms_cannot_be_withdrawn_alone(self, parent, login_as):
        from apps.accounts.services.consents import grant_consent

        consent, _ = grant_consent(parent, ConsentType.TERMS, TERMS)
        response = login_as(parent).post(f"/api/v1/me/consents/{consent.pk}/withdraw")
        assert response.status_code == 409

    def test_wrong_policy_version(self, parent, login_as):
        response = login_as(parent).post(
            "/api/v1/me/consents", {"consent_type": "ai_analysis", "policy_version": "0.9"}
        )
        assert response.status_code == 400
        assert "policy_version" in response.data["error"]["details"]

    def test_new_policy_version_supersedes(self, parent, login_as, settings):
        client = login_as(parent)
        first = client.post(
            "/api/v1/me/consents", {"consent_type": "ai_analysis", "policy_version": PRIVACY}
        ).data
        settings.LEGAL_DOCUMENTS = {
            **settings.LEGAL_DOCUMENTS,
            "privacy_policy": {"version": "2.0", "url": "https://example.test/p"},
        }
        second = client.post(
            "/api/v1/me/consents", {"consent_type": "ai_analysis", "policy_version": "2.0"}
        )
        assert second.status_code == 201
        old = ParentConsent.objects.get(pk=first["id"])
        assert old.status == ConsentStatus.SUPERSEDED
        assert ParentConsent.objects.filter(parent=parent, consent_type="ai_analysis").count() == 2

    def test_withdraw_other_parents_consent_idor(self, parent, make_user, login_as):
        other = make_user(email="other@example.com")
        consent = ParentConsent.objects.create(
            parent=other, consent_type="ai_analysis", policy_version=PRIVACY
        )
        response = login_as(parent).post(f"/api/v1/me/consents/{consent.pk}/withdraw")
        assert response.status_code == 404
        consent.refresh_from_db()
        assert consent.status == ConsentStatus.GRANTED

    def test_teacher_cannot_use_parent_consents(self, teacher, login_as):
        assert login_as(teacher).get("/api/v1/me/consents").status_code == 403

    def test_withdraw_sends_signal(self, parent, login_as):
        from apps.accounts.signals import consent_withdrawn

        received = []

        def handler(sender, consent, **kwargs):
            received.append(consent.consent_type)

        consent_withdrawn.connect(handler)
        try:
            client = login_as(parent)
            cid = client.post(
                "/api/v1/me/consents",
                {"consent_type": "teacher_sharing", "policy_version": PRIVACY},
            ).data["id"]
            client.post(f"/api/v1/me/consents/{cid}/withdraw")
        finally:
            consent_withdrawn.disconnect(handler)
        assert received == ["teacher_sharing"]

    def test_db_allows_only_one_active_consent_per_type(self, parent):
        ParentConsent.objects.create(parent=parent, consent_type="ai_analysis", policy_version="1")
        with pytest.raises(IntegrityError), transaction.atomic():
            ParentConsent.objects.create(
                parent=parent, consent_type="ai_analysis", policy_version="2"
            )

    def test_db_withdrawn_requires_timestamp(self, parent):
        with pytest.raises(IntegrityError), transaction.atomic():
            ParentConsent.objects.create(
                parent=parent, consent_type="ai_analysis", policy_version="1", status="withdrawn"
            )


# --------------------------------------------------------------------------------------
# Data export & deletion
# --------------------------------------------------------------------------------------
class TestDataExport:
    def test_export_is_processed_and_downloadable(
        self, parent, login_as, django_capture_on_commit_callbacks
    ):
        client = login_as(parent)
        with django_capture_on_commit_callbacks(execute=True):
            response = client.post("/api/v1/me/data-requests", {"request_type": "export"})
        assert response.status_code == 201
        request_id = response.data["id"]
        data_request = DataRequest.objects.get(pk=request_id)
        assert data_request.status == "completed"
        assert "sẵn sàng" in mail.outbox[-1].subject

        listed = client.get("/api/v1/me/data-requests").data["results"][0]
        assert listed["download_available"] is True

        download = client.get(f"/api/v1/me/data-requests/{request_id}/download")
        assert download.status_code == 200
        assert download["Content-Disposition"].startswith("attachment")
        assert ".zip" in download["Content-Disposition"]
        assert download["Content-Type"] == "application/zip"
        import io
        import json
        import zipfile

        archive = zipfile.ZipFile(io.BytesIO(b"".join(download.streaming_content)))
        names = set(archive.namelist())
        body = json.loads(archive.read("data.json"))
        assert body["sections"]["account"]["email"] == parent.email
        assert {"consents", "login_sessions", "data_requests"} <= set(body["sections"])
        assert "refresh_jti" not in json.dumps(body)
        # FR-PAR-07: the same data as CSV, one file per table, readable by Excel (BOM).
        assert {"README.txt", "account.csv", "login_sessions.csv"} <= names
        account_csv = archive.read("account.csv")
        assert account_csv.startswith("\ufeff".encode())
        assert parent.email in account_csv.decode("utf-8-sig")
        assert "refresh_jti" not in account_csv.decode("utf-8-sig")
        assert AuditLog.objects.filter(action="data_request.download").exists()

    def test_export_tables_flatten_nested_data_and_neutralise_formulas(self):
        from apps.accounts.services.data_requests import _csv_bytes, export_tables

        export = {
            "sections": {
                "children": [{"id": "c1", "display_name": "=HYPERLINK(1)", "goals": ["a", "b"]}],
                "learning": [
                    {
                        "child_id": "c1",
                        "results": [{"id": "r1", "item_details": [{"q": 1, "ok": True}]}],
                    }
                ],
                "classrooms": {"teacher_permissions": [{"child_id": "c1", "status": "active"}]},
            }
        }
        tables = export_tables(export)
        assert set(tables) == {
            "children",
            "learning",
            "learning.results",
            "learning.results.item_details",
            "classrooms.teacher_permissions",
        }
        assert tables["learning.results"] == [{"child_id": "c1", "id": "r1"}]
        assert tables["learning.results.item_details"] == [
            {"child_id": "c1", "results_id": "r1", "q": 1, "ok": True}
        ]
        csv_text = _csv_bytes(tables["children"]).decode("utf-8-sig")
        assert "'=HYPERLINK(1)" in csv_text
        assert "a; b" in csv_text

    def test_download_expires_after_seven_days(
        self, parent, login_as, django_capture_on_commit_callbacks
    ):
        with freeze_time("2026-06-01 08:00:00"):
            client = login_as(parent)
            with django_capture_on_commit_callbacks(execute=True):
                rid = client.post("/api/v1/me/data-requests", {"request_type": "export"}).data["id"]
        with freeze_time("2026-06-08 08:01:00"):
            client = login_as(parent)
            response = client.get(f"/api/v1/me/data-requests/{rid}/download")
            assert response.status_code == 410
            assert purge_expired_exports() == 1
        assert DataRequest.objects.get(pk=rid).result_file_key == ""

    def test_cannot_download_other_users_export_idor(
        self, parent, make_user, login_as, django_capture_on_commit_callbacks
    ):
        other = make_user(email="other@example.com")
        with django_capture_on_commit_callbacks(execute=True):
            rid = (
                login_as(other)
                .post("/api/v1/me/data-requests", {"request_type": "export"})
                .data["id"]
            )
        response = login_as(parent).get(f"/api/v1/me/data-requests/{rid}/download")
        assert response.status_code == 404

    def test_only_one_open_request_per_type(self, parent, login_as):
        client = login_as(parent)
        # Without on_commit execution the export stays pending.
        assert (
            client.post("/api/v1/me/data-requests", {"request_type": "export"}).status_code == 201
        )
        response = client.post("/api/v1/me/data-requests", {"request_type": "export"})
        assert response.status_code == 409

    def test_export_cannot_be_cancelled(self, parent, login_as):
        client = login_as(parent)
        rid = client.post("/api/v1/me/data-requests", {"request_type": "export"}).data["id"]
        assert client.post(f"/api/v1/me/data-requests/{rid}/cancel").status_code == 409


class TestAccountDeletion:
    def test_delete_requires_password(self, parent, login_as):
        response = login_as(parent).delete("/api/v1/me", {"password": "sai"})
        assert response.status_code == 400
        assert not DataRequest.objects.exists()

    def test_full_deletion_lifecycle(self, parent, login_as, django_capture_on_commit_callbacks):
        with freeze_time("2026-06-01 08:00:00"):
            client = login_as(parent)
            with django_capture_on_commit_callbacks(execute=True):
                response = client.delete("/api/v1/me", {"password": PASSWORD})
            assert response.status_code == 202
            assert response.data["request_type"] == "delete"
            assert "xóa tài khoản" in mail.outbox[-1].subject
            # All sessions were revoked.
            assert client.get("/api/v1/me").status_code == 401
            # Not due yet: nothing happens.
            assert process_due_requests() == 0
            assert User.objects.filter(pk=parent.pk).exists()

        with freeze_time("2026-07-01 08:00:01"):
            assert process_due_requests() == 1
        assert not User.objects.filter(pk=parent.pk).exists()
        assert not ParentConsent.objects.filter(parent_id=parent.pk).exists()
        data_request = DataRequest.objects.get()
        assert data_request.status == "completed" and data_request.requested_by is None
        log = AuditLog.objects.get(action="data_request.complete")
        assert log.metadata["deleted_user_id"] == str(parent.pk)

    def test_cancel_during_grace_period(self, parent, login_as):
        client = login_as(parent)
        rid = client.post(
            "/api/v1/me/data-requests", {"request_type": "delete", "password": PASSWORD}
        ).data["id"]
        parent.refresh_from_db()
        assert parent.deleted_at is not None
        # The user logs in again during the grace period and cancels.
        client = login_as(parent)
        assert client.get("/api/v1/me").data["deletion_scheduled_at"] is not None
        response = client.post(f"/api/v1/me/data-requests/{rid}/cancel")
        assert response.status_code == 200 and response.data["status"] == "cancelled"
        parent.refresh_from_db()
        assert parent.deleted_at is None
        with freeze_time("2027-12-31"):
            assert process_due_requests() == 0
        assert User.objects.filter(pk=parent.pk).exists()

    def test_cannot_cancel_other_users_request_idor(self, parent, make_user, login_as):
        other = make_user(email="other@example.com")
        rid = (
            login_as(other)
            .post("/api/v1/me/data-requests", {"request_type": "delete", "password": PASSWORD})
            .data["id"]
        )
        assert login_as(parent).post(f"/api/v1/me/data-requests/{rid}/cancel").status_code == 404


def test_process_data_requests_command(parent):
    from io import StringIO

    from django.core.management import call_command

    from apps.accounts.services.data_requests import create_request

    create_request(parent, "export", password=None)
    out = StringIO()
    call_command("process_data_requests", stdout=out)
    assert "1 yêu cầu" in out.getvalue()
    assert DataRequest.objects.get().status == "completed"
