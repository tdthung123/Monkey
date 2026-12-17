import pytest

from apps.accounts.models import ConsentType, ParentConsent, Role, User
from apps.teachers.models import TeacherProfile, VerificationStatus
from conftest import PASSWORD, PRIVACY, TERMS

pytestmark = pytest.mark.django_db


def teacher_payload(**overrides):
    data = {
        "email": "co.giao@example.com",
        "password": PASSWORD,
        "full_name": "Phạm Thị D",
        "school_name": " Trường Mầm non  Hoa Mai ",
        "province": "Hà Nội",
        "accept_terms": True,
        "accept_privacy_policy": True,
        "terms_version": TERMS,
        "privacy_policy_version": PRIVACY,
    }
    data.update(overrides)
    return data


def test_register_teacher_pending_verification(api):
    response = api.post("/api/v1/auth/register/teacher", teacher_payload(), format="json")
    assert response.status_code == 201, response.content
    user = User.objects.get(email="co.giao@example.com")
    assert user.role == Role.TEACHER
    profile = TeacherProfile.objects.get(user=user)
    assert profile.school_name == "Trường Mầm non Hoa Mai"
    assert profile.verification_status == VerificationStatus.PENDING
    assert set(
        ParentConsent.objects.filter(parent=user).values_list("consent_type", flat=True)
    ) == {ConsentType.TERMS, ConsentType.PRIVACY_POLICY}


def test_register_teacher_requires_school(api):
    response = api.post(
        "/api/v1/auth/register/teacher", teacher_payload(school_name=" "), format="json"
    )
    assert response.status_code == 400
    assert not User.objects.exists()


def test_failed_profile_creation_rolls_back_user(api, monkeypatch):
    from apps.teachers import services

    def fail(**kwargs):
        raise RuntimeError("db down")

    monkeypatch.setattr(services.TeacherProfile.objects, "create", fail)
    api.raise_request_exception = False
    response = api.post("/api/v1/auth/register/teacher", teacher_payload(), format="json")
    assert response.status_code == 500
    assert not User.objects.exists()


def test_teacher_profile_get_and_patch(teacher, login_as):
    client = login_as(teacher)
    assert client.get("/api/v1/teacher/profile").data["verification_status"] == "pending"
    response = client.patch(
        "/api/v1/teacher/profile", {"province": "Đà Nẵng", "verification_status": "verified"}
    )
    assert response.status_code == 200
    assert response.data["province"] == "Đà Nẵng"
    assert response.data["verification_status"] == "pending"  # read-only


def test_changing_school_requires_reverification(teacher, login_as, make_user):
    admin = make_user(Role.ADMIN, email="admin@example.com")
    TeacherProfile.objects.filter(user=teacher).update(
        verification_status=VerificationStatus.VERIFIED, verified_by=admin
    )
    response = login_as(teacher).patch("/api/v1/teacher/profile", {"school_name": "Trường mới"})
    assert response.data["verification_status"] == "pending"
    profile = TeacherProfile.objects.get(user=teacher)
    assert profile.verified_by is None


def test_parent_cannot_access_teacher_profile(parent, login_as):
    assert login_as(parent).get("/api/v1/teacher/profile").status_code == 403


def test_teacher_profile_in_export(teacher):
    from apps.accounts.services.data_requests import build_export

    export = build_export(teacher)
    assert export["sections"]["teacher_profile"]["school_name"] == "Trường Mầm non Hoa Sen"


def test_teacher_cannot_grant_parent_only_consent(teacher, login_as):
    response = login_as(teacher).post(
        "/api/v1/me/consents", {"consent_type": "child_data_processing", "policy_version": PRIVACY}
    )
    assert response.status_code == 403
