"""Access-control matrix over every operation in the OpenAPI schema (OWASP ASVS V4).

For each operation the test calls the real endpoint with: no token, a child-mode token, a
parent token, a teacher token and an admin token without any admin group, and checks that
a caller outside the operation's audience is refused before any object lookup happens.
New endpoints are covered automatically because the list comes from the schema.
"""

import uuid

import pytest
from drf_spectacular.generators import SchemaGenerator
from rest_framework.test import APIClient

from apps.accounts.models import Role

METHODS = ("get", "post", "put", "patch", "delete")
REFUSED = {401, 403}


def _operations():
    schema = SchemaGenerator().get_schema(request=None, public=True)
    for path, item in schema["paths"].items():
        for method in METHODS:
            if method in item:
                yield path, method, item[method]


def _url(path: str, operation) -> str:
    kinds = {
        p["name"]: p.get("schema", {})
        for p in operation.get("parameters", [])
        if p.get("in") == "path"
    }
    out = []
    for part in path.split("/"):
        if part.startswith("{") and part.endswith("}"):
            schema = kinds.get(part[1:-1], {})
            if schema.get("type") == "integer":
                out.append("1")
            elif schema.get("format") == "uuid":
                out.append(str(uuid.uuid4()))
            elif "enum" in schema:
                out.append(schema["enum"][0])
            else:
                out.append("x")
        else:
            out.append(part)
    return "/".join(out)


def _is_public(operation) -> bool:
    return {} in operation.get("security", [])


def _audience(path: str) -> str:
    rest = path.removeprefix("/api/v1/")
    if rest.startswith("child/"):
        return "child"
    if rest.startswith("admin-api/"):
        return "admin"
    if rest.startswith("teacher/"):
        return "teacher"
    if rest.startswith("children/") and ("/progress/" in rest or "/results" in rest):
        # Parent, or a teacher the parent allowed: anyone else gets 404, so ids leak nothing.
        return "shared"
    if rest.startswith(("parent/", "children", "child-sessions")):
        return "parent"
    return "any"


OPERATIONS = list(_operations())


def test_schema_has_operations():
    assert len(OPERATIONS) > 100


@pytest.fixture
def clients(db, make_user, login_as, child_client):
    _, child, _ = child_client()
    admin = make_user(Role.ADMIN, email="admin-no-group@example.com")
    teacher = make_user(Role.TEACHER, email="matrix-teacher@example.com")
    teacher.teacher_profile.verification_status = "verified"
    teacher.teacher_profile.save()
    parent = make_user(Role.PARENT, email="matrix-parent@example.com")
    return {
        "anonymous": APIClient(),
        "child": child,
        "parent": login_as(parent),
        "teacher": login_as(teacher),
        "admin": login_as(admin),
    }


def _call(client, method, url):
    return getattr(client, method)(url, {}, format="json")


@pytest.mark.django_db
def test_access_matrix(clients):
    problems = []
    for path, method, operation in OPERATIONS:
        url = _url(path, operation)
        audience = _audience(path)
        public = _is_public(operation)
        callers = []
        if not public:
            callers.append("anonymous")
        if audience != "child" and not public:
            callers.append("child")
        if audience == "child":
            callers += ["parent", "teacher", "admin"]
        elif audience == "admin":
            # An admin account with no admin group may only see what every group sees.
            callers += ["parent", "teacher"]
        elif audience == "teacher":
            callers += ["parent", "admin"]
        elif audience == "parent":
            callers += ["teacher", "admin"]
        elif audience == "shared":
            callers += ["teacher", "admin"]
        for caller in callers:
            status = _call(clients[caller], method, url).status_code
            allowed = (
                REFUSED | {404}
                if audience == "shared" and caller in {"teacher", "admin"}
                else REFUSED
            )
            if status not in allowed:
                problems.append(f"{method.upper()} {path} as {caller}: {status}")
    assert problems == [], "\n".join(problems)
