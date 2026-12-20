import secrets

import pytest
from django.conf import settings
from django.core.cache import cache
from rest_framework.test import APIClient

from apps.accounts.models import Role, User
from apps.teachers.models import TeacherProfile

# A fresh password per test run: nothing secret-looking is kept in the source.
PASSWORD = f"Hv-{secrets.token_urlsafe(16)}"
TERMS = settings.LEGAL_DOCUMENTS["terms"]["version"]
PRIVACY = settings.LEGAL_DOCUMENTS["privacy_policy"]["version"]


@pytest.fixture(autouse=True)
def _clear_cache():
    cache.clear()
    yield
    cache.clear()


@pytest.fixture(autouse=True)
def _media(settings, tmp_path):
    settings.STORAGES = {
        **settings.STORAGES,
        "default": {
            "BACKEND": "django.core.files.storage.FileSystemStorage",
            "OPTIONS": {"location": str(tmp_path / "media")},
        },
    }


@pytest.fixture
def api():
    return APIClient()


@pytest.fixture
def make_user(db):
    counter = {"n": 0}

    def _make(role=Role.PARENT, email=None, verified=True, **extra):
        counter["n"] += 1
        email = email or f"user{counter['n']}@example.com"
        user = User.objects.create_user(
            email=email,
            password=PASSWORD,
            full_name=extra.pop("full_name", "Nguyễn Văn A"),
            role=role,
            is_email_verified=verified,
            **extra,
        )
        if role == Role.TEACHER:
            TeacherProfile.objects.create(user=user, school_name="Trường Mầm non Hoa Sen")
        return user

    return _make


@pytest.fixture
def parent(make_user):
    return make_user(Role.PARENT, email="parent@example.com")


@pytest.fixture
def teacher(make_user):
    return make_user(Role.TEACHER, email="teacher@example.com")


def login(client, email, password=PASSWORD):
    return client.post("/api/v1/auth/login", {"email": email, "password": password}, format="json")


@pytest.fixture
def login_as():
    """Return an APIClient authenticated through the real login endpoint."""

    def _login(user, password=PASSWORD):
        client = APIClient()
        response = login(client, user.email, password)
        assert response.status_code == 200, response.content
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access']}")
        client.access_token = response.data["access"]
        return client

    return _login


@pytest.fixture
def ready_parent(make_user):
    """Verified parent with child-data consent and a PIN."""
    from django.contrib.auth.hashers import make_password

    from apps.accounts.services.consents import grant_consent

    user = make_user(email="ready@example.com")
    grant_consent(user, "child_data_processing", PRIVACY)
    user.parent_pin_hash = make_password("2580")
    user.save()
    return user


@pytest.fixture
def make_child(db):
    from apps.children.models import ChildProfile

    def _make(parent, **extra):
        data = {"display_name": "Bin", "age_group": "4-5", "avatar_key": "bear"}
        data.update(extra)
        return ChildProfile.objects.create(parent=parent, **data)

    return _make


@pytest.fixture
def child_client(login_as, make_child, ready_parent):
    """(parent_client, child_client, child) with child mode opened through the API."""

    def _open(child=None):
        child = child or make_child(ready_parent)
        parent_client = login_as(ready_parent)
        response = parent_client.post("/api/v1/child-sessions", {"child_id": str(child.pk)})
        assert response.status_code == 201, response.content
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['child_token']}")
        return parent_client, client, child

    return _open
