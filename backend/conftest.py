import pytest
from django.conf import settings
from django.core.cache import cache
from rest_framework.test import APIClient

from apps.accounts.models import Role, User
from apps.teachers.models import TeacherProfile

PASSWORD = "Hoc-vui-moi-ngay-2026"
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
