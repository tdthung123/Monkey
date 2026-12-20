"""N+1 guard: the number of SQL queries of the busiest screens must not grow with the data.

Each screen is measured, more rows are added, and it is measured again.
"""

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.utils import timezone

from apps.classrooms.tests.test_classrooms import ALL, join
from apps.learning.models import ContentStatus, Lesson
from apps.progress.tests.test_progress import lesson_payload

pytestmark = pytest.mark.django_db


def queries(client, url) -> int:
    with CaptureQueriesContext(connection) as ctx:
        response = client.get(url)
    assert response.status_code == 200, (url, response.status_code)
    return len(ctx)


def more_lessons(content, n):
    for i in range(n):
        Lesson.objects.create(
            skill=content["lesson"].skill,
            slug=f"them-{Lesson.objects.count()}-{i}",
            title=f"Bài thêm {i}",
            status=ContentStatus.PUBLISHED,
            published_at=timezone.now(),
        )


def test_screens_do_not_grow_with_data(
    child_client,
    tclient,
    classroom,
    content,
    make_child,
    ready_parent,
    login_as,
    django_capture_on_commit_callbacks,
):
    parent_client, child, profile = child_client()
    join(parent_client, classroom, profile, scopes=ALL)
    base = f"/api/v1/children/{profile.pk}"
    screens = [
        (parent_client, "/api/v1/children"),
        (parent_client, f"{base}/progress/summary"),
        (parent_client, f"{base}/progress/skills"),
        (parent_client, f"{base}/results"),
        (parent_client, f"{base}/recommendations"),
        (child, "/api/v1/child/home"),
        (child, "/api/v1/child/categories/math/items"),
        (tclient, f"/api/v1/teacher/classrooms/{classroom.pk}/members"),
        (tclient, f"/api/v1/teacher/classrooms/{classroom.pk}/report"),
        (tclient, "/api/v1/teacher/content"),
    ]

    def grow(n):
        with django_capture_on_commit_callbacks(execute=True):
            for _ in range(n):
                child.post("/api/v1/child/attempts", lesson_payload(content), format="json")
        more_lessons(content, n)
        for i in range(n):
            other = make_child(ready_parent, display_name=f"Bé {Lesson.objects.count()}{i}")
            join(parent_client, classroom, other, scopes=ALL)

    grow(2)
    before = {url: queries(client, url) for client, url in screens}
    grow(6)
    after = {url: queries(client, url) for client, url in screens}
    grown = {url: (before[url], after[url]) for url in before if after[url] > before[url]}
    assert grown == {}, grown
    assert max(after.values()) <= 15, after
