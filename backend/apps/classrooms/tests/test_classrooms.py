import uuid
from datetime import timedelta

import pytest
from django.core import mail
from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.accounts.models import ConsentType, ParentConsent
from apps.accounts.services.consents import withdraw_consent
from apps.children.services import delete_child
from apps.classrooms import services
from apps.classrooms.models import (
    Classroom,
    ClassroomInvitation,
    ClassroomMember,
    TeacherChildPermission,
)
from apps.core.models import AuditLog
from apps.learning.models import ContentStatus, Lesson, LessonContent, Skill
from apps.notifications.models import Notification
from apps.teachers.models import TeacherProfile

pytestmark = pytest.mark.django_db


def audit_actions() -> set:
    return set(AuditLog.objects.values_list("action", flat=True))


ALL = {"can_view_progress": True, "can_view_details": True, "can_assign": True}


@pytest.fixture
def verified_teacher(teacher):
    TeacherProfile.objects.update_or_create(
        user=teacher, defaults={"school_name": "MN Hoa Sen", "verification_status": "verified"}
    )
    return teacher


@pytest.fixture
def tclient(login_as, verified_teacher):
    return login_as(verified_teacher)


@pytest.fixture
def classroom(tclient):
    response = tclient.post(
        "/api/v1/teacher/classrooms",
        {"name": "Lớp Mầm 1", "school_year": "2026-2027", "age_group": "4-5"},
        format="json",
    )
    assert response.status_code == 201, response.content
    return Classroom.objects.get(pk=response.data["id"])


@pytest.fixture
def lesson(db):
    lesson = Lesson.objects.create(
        skill=Skill.objects.get(code="math_counting"),
        slug="dem-lop",
        title="Đếm cùng lớp",
        status=ContentStatus.PUBLISHED,
        published_at=timezone.now(),
    )
    LessonContent.objects.create(
        lesson=lesson,
        position=1,
        interaction_type="choose_correct",
        config={"options": [{"id": "a", "text": "1"}, {"id": "b", "text": "2"}], "correct": ["a"]},
    )
    return lesson


def join(parent_client, classroom, child, scopes=ALL, **extra):
    return parent_client.post(
        "/api/v1/parent/classrooms/join/confirm",
        {"code": classroom.join_code, "child_id": str(child.pk), "scopes": scopes, **extra},
        format="json",
    )


class TestClassrooms:
    def test_unverified_teacher_is_refused(self, login_as, teacher):
        TeacherProfile.objects.update_or_create(user=teacher, defaults={"school_name": "X"})
        response = login_as(teacher).post(
            "/api/v1/teacher/classrooms", {"name": "A"}, format="json"
        )
        assert response.status_code == 403

    def test_crud_and_join_code(self, tclient, classroom):
        assert len(classroom.join_code) == 8
        assert not set(classroom.join_code) & set("01OIL")
        url = f"/api/v1/teacher/classrooms/{classroom.pk}"
        assert tclient.patch(url, {"name": "Lớp Chồi"}, format="json").data["name"] == "Lớp Chồi"
        rotated = tclient.post(f"{url}/join-code/rotate", {"enabled": False}, format="json")
        assert rotated.data["join_code"] != classroom.join_code
        assert rotated.data["join_code_enabled"] is False
        assert tclient.delete(url).status_code == 204
        assert tclient.get(url).data["status"] == "archived"

    def test_other_teacher_cannot_see_classroom(self, classroom, make_user, login_as):
        other = make_user("teacher", email="t2@example.com")
        TeacherProfile.objects.filter(user=other).update(verification_status="verified")
        client = login_as(other)
        assert client.get(f"/api/v1/teacher/classrooms/{classroom.pk}").status_code == 404
        assert client.get(f"/api/v1/teacher/classrooms/{classroom.pk}/members").status_code == 404


class TestInvitations:
    def test_email_invitation_accept(
        self,
        tclient,
        classroom,
        ready_parent,
        login_as,
        make_child,
        django_capture_on_commit_callbacks,
    ):
        child = make_child(ready_parent)
        with django_capture_on_commit_callbacks(execute=True):
            response = tclient.post(
                f"/api/v1/teacher/classrooms/{classroom.pk}/invitations",
                {"parent_email": ready_parent.email.upper(), "child_hint": "Bin"},
                format="json",
            )
        assert response.status_code == 201
        assert len(mail.outbox) == 1 and "Lớp Mầm 1" in mail.outbox[0].body
        token = mail.outbox[0].body.split("token=")[1].split()[0]
        assert Notification.objects.filter(recipient=ready_parent, kind="teacher_invitation")
        duplicate = tclient.post(
            f"/api/v1/teacher/classrooms/{classroom.pk}/invitations",
            {"parent_email": ready_parent.email},
            format="json",
        )
        assert duplicate.status_code == 409

        pclient = login_as(ready_parent)
        [invite] = pclient.get(f"/api/v1/parent/invitations?token={token}").data
        assert invite["teacher_name"] and invite["school_name"] == "MN Hoa Sen"
        accept = pclient.post(
            f"/api/v1/parent/invitations/{invite['id']}/accept",
            {"child_id": str(child.pk), "scopes": {"can_view_progress": True}},
            format="json",
        )
        assert accept.status_code == 201, accept.content
        permission = TeacherChildPermission.objects.get()
        assert (permission.can_view_progress, permission.can_view_details) == (True, False)
        # Accepting records the per-child consent to share with teachers.
        assert ParentConsent.objects.filter(
            parent=ready_parent, child=child, consent_type="teacher_sharing", status="granted"
        ).exists()
        assert ClassroomInvitation.objects.get().status == "accepted"
        members = tclient.get(f"/api/v1/teacher/classrooms/{classroom.pk}/members").data
        assert members[0]["display_name"] == child.display_name
        assert "teacher_permission.grant" in audit_actions()

    def test_invitation_for_another_email_is_invisible(
        self, tclient, classroom, ready_parent, make_user, login_as
    ):
        tclient.post(
            f"/api/v1/teacher/classrooms/{classroom.pk}/invitations",
            {"parent_email": "someone@example.com"},
            format="json",
        )
        invitation = ClassroomInvitation.objects.get()
        client = login_as(ready_parent)
        assert client.get("/api/v1/parent/invitations").data == []
        url = f"/api/v1/parent/invitations/{invitation.pk}/accept"
        assert client.post(url, {}, format="json").status_code == 404

    def test_expired_and_cancelled(self, tclient, classroom, ready_parent, login_as):
        tclient.post(
            f"/api/v1/teacher/classrooms/{classroom.pk}/invitations",
            {"parent_email": ready_parent.email},
            format="json",
        )
        invitation = ClassroomInvitation.objects.get()
        invitation.expires_at = timezone.now() - timedelta(minutes=1)
        invitation.save()
        assert login_as(ready_parent).get("/api/v1/parent/invitations").data == []
        assert services.expire_invitations() == 1
        cancel = tclient.post(f"/api/v1/teacher/invitations/{invitation.pk}/cancel")
        assert cancel.status_code == 409

    def test_reject(self, tclient, classroom, ready_parent, login_as):
        tclient.post(
            f"/api/v1/teacher/classrooms/{classroom.pk}/invitations",
            {"parent_email": ready_parent.email},
            format="json",
        )
        invitation = ClassroomInvitation.objects.get()
        client = login_as(ready_parent)
        assert client.post(f"/api/v1/parent/invitations/{invitation.pk}/reject").status_code == 204
        assert ClassroomInvitation.objects.get().status == "rejected"

    def test_daily_limit(self, tclient, classroom):
        for i in range(services.INVITATIONS_PER_DAY):
            ClassroomInvitation.objects.create(
                classroom=classroom,
                parent_email=f"p{i}@example.com",
                token_hash=uuid.uuid4().hex,
                expires_at=timezone.now() + timedelta(days=1),
            )
        response = tclient.post(
            f"/api/v1/teacher/classrooms/{classroom.pk}/invitations",
            {"parent_email": "late@example.com"},
            format="json",
        )
        assert response.status_code == 400


class TestJoinCodeAndPermissions:
    def test_join_with_code(self, classroom, ready_parent, login_as, make_child):
        child = make_child(ready_parent)
        client = login_as(ready_parent)
        preview = client.post(
            "/api/v1/parent/classrooms/join", {"code": classroom.join_code.lower()}, format="json"
        )
        assert preview.status_code == 200 and preview.data["classroom"]["name"] == "Lớp Mầm 1"
        assert join(client, classroom, child, display_name_in_class="Bé Bin").status_code == 201
        assert join(client, classroom, child).status_code == 409
        assert ClassroomMember.objects.get().display_name_in_class == "Bé Bin"

    def test_disabled_code_and_bad_scopes(
        self,
        tclient,
        classroom,
        ready_parent,
        login_as,
        make_child,
    ):
        child = make_child(ready_parent)
        client = login_as(ready_parent)
        no_scope = {"can_view_progress": False}
        assert join(client, classroom, child, scopes=no_scope).status_code == 400
        details_only = {"can_view_details": True}
        assert join(client, classroom, child, scopes=details_only).status_code == 400
        tclient.post(
            f"/api/v1/teacher/classrooms/{classroom.pk}/join-code/rotate",
            {"enabled": False},
            format="json",
        )
        classroom.refresh_from_db()
        assert join(client, classroom, child).status_code == 404

    def test_cannot_connect_someone_elses_child(
        self,
        classroom,
        ready_parent,
        make_user,
        make_child,
        login_as,
    ):
        stranger = make_user(email="stranger@example.com")
        child = make_child(ready_parent)
        assert join(login_as(stranger), classroom, child).status_code == 404

    def test_teacher_progress_access_follows_scope_and_revocation(
        self, tclient, classroom, ready_parent, login_as, make_child
    ):
        child = make_child(ready_parent)
        pclient = login_as(ready_parent)
        join(pclient, classroom, child, scopes={"can_view_progress": True})
        base = f"/api/v1/children/{child.pk}"
        assert tclient.get(f"{base}/progress/summary").status_code == 200
        assert tclient.get(f"{base}/results").status_code == 404  # needs view_details
        [permission] = pclient.get("/api/v1/parent/teacher-permissions").data
        url = f"/api/v1/parent/teacher-permissions/{permission['id']}"
        assert pclient.patch(url, {"can_view_details": True}, format="json").status_code == 200
        assert tclient.get(f"{base}/results").status_code == 200
        assert "teacher.view_child" in audit_actions()
        # Revocation is effective on the very next request (FR-TEA-06).
        assert pclient.post(f"{url}/revoke").status_code == 204
        assert tclient.get(f"{base}/progress/summary").status_code == 404
        assert tclient.get(f"/api/v1/teacher/classrooms/{classroom.pk}/members").data == []
        assert ClassroomMember.objects.get().status == "removed"
        assert Notification.objects.filter(kind="permission_revoked").exists()

    def test_paused_child_is_hidden_from_teacher(
        self,
        tclient,
        classroom,
        ready_parent,
        login_as,
        make_child,
    ):
        child = make_child(ready_parent)
        join(login_as(ready_parent), classroom, child)
        child.status = "paused"
        child.save()
        assert tclient.get(f"/api/v1/children/{child.pk}/progress/summary").status_code == 404

    def test_deleting_child_revokes(self, classroom, ready_parent, login_as, make_child):
        child = make_child(ready_parent)
        join(login_as(ready_parent), classroom, child)
        delete_child(child, permanent=False)
        permission = TeacherChildPermission.objects.get()
        assert permission.status == "revoked" and permission.revoke_reason == "child_deleted"

    def test_withdrawing_sharing_consent_revokes(
        self,
        classroom,
        ready_parent,
        login_as,
        make_child,
    ):
        child = make_child(ready_parent)
        join(login_as(ready_parent), classroom, child)
        consent = ParentConsent.objects.get(
            child=child, consent_type=ConsentType.TEACHER_SHARING, status="granted"
        )
        withdraw_consent(ready_parent, consent)
        assert TeacherChildPermission.objects.get().status == "revoked"

    def test_db_trigger_rejects_mismatched_member(
        self, classroom, ready_parent, login_as, make_child, make_user
    ):
        child = make_child(ready_parent)
        other_child = make_child(ready_parent, display_name="Na")
        join(login_as(ready_parent), classroom, child)
        permission = TeacherChildPermission.objects.get()
        with pytest.raises(IntegrityError), transaction.atomic():
            ClassroomMember.objects.create(
                classroom=classroom, child=other_child, permission=permission
            )


class TestAssignments:
    def _setup(self, tclient, classroom, ready_parent, login_as, make_child, scopes=ALL):
        child = make_child(ready_parent)
        join(login_as(ready_parent), classroom, child, scopes=scopes)
        return child

    def test_assign_do_and_track(
        self, tclient, classroom, ready_parent, login_as, make_child, child_client, lesson
    ):
        child = self._setup(tclient, classroom, ready_parent, login_as, make_child)
        response = tclient.post(
            f"/api/v1/teacher/classrooms/{classroom.pk}/assignments",
            {"lesson_id": str(lesson.pk), "note": "Làm ở nhà", "due_date": "2099-01-01"},
            format="json",
        )
        assert response.status_code == 201, response.content
        assignment_id = response.data["id"]
        assert Notification.objects.filter(recipient=ready_parent, kind="assignment_new").exists()

        _, kid, _ = child_client(child)
        [item] = kid.get("/api/v1/child/assignments").data
        assert item["target_id"] == str(lesson.pk)
        content = lesson.contents.get()
        now = timezone.now()
        attempt = kid.post(
            "/api/v1/child/attempts",
            {
                "client_attempt_id": str(uuid.uuid4()),
                "lesson_id": str(lesson.pk),
                "assignment_id": assignment_id,
                "status": "completed",
                "started_at": (now - timedelta(minutes=1)).isoformat(),
                "completed_at": now.isoformat(),
                "items": [{"content_ref": str(content.pk), "answer": ["a"], "tries": 1, "ms": 1}],
            },
            format="json",
        )
        assert attempt.status_code == 201, attempt.content
        assert kid.get("/api/v1/child/assignments").data == []
        [row] = tclient.get(f"/api/v1/teacher/assignments/{assignment_id}/results").data
        assert row["completed"] and row["correct_items"] == 1
        report = tclient.get(f"/api/v1/teacher/classrooms/{classroom.pk}/report").data
        assert report["assignments"][0]["completed"] == 1
        assert report["active_last_30_days"] == 1
        assert len(report["weekly"]) == 8
        assert report["weekly"][-1]["active_children"] == 1
        assert report["weekly"][-1]["results"] == 1
        assert sum(w["results"] for w in report["weekly"][:-1]) == 0
        assert report["skills_to_practice"][0]["children_by_level"]["insufficient"] == 1
        closed = tclient.patch(
            f"/api/v1/teacher/assignments/{assignment_id}", {"status": "closed"}, format="json"
        )
        assert closed.data["status"] == "closed"

    def test_assign_requires_can_assign(
        self,
        tclient,
        classroom,
        ready_parent,
        login_as,
        make_child,
        lesson,
    ):
        child = self._setup(
            tclient,
            classroom,
            ready_parent,
            login_as,
            make_child,
            scopes={"can_view_progress": True},
        )
        response = tclient.post(
            f"/api/v1/teacher/classrooms/{classroom.pk}/assignments",
            {"lesson_id": str(lesson.pk), "child_ids": [str(child.pk)]},
            format="json",
        )
        assert response.status_code == 400

    def test_attempt_with_foreign_assignment_is_rejected(
        self, tclient, classroom, ready_parent, login_as, make_child, child_client, lesson
    ):
        self._setup(tclient, classroom, ready_parent, login_as, make_child)
        assignment = tclient.post(
            f"/api/v1/teacher/classrooms/{classroom.pk}/assignments",
            {"lesson_id": str(lesson.pk)},
            format="json",
        ).data
        _, kid, _ = child_client(make_child(ready_parent, display_name="Khác"))
        content = lesson.contents.get()
        now = timezone.now()
        response = kid.post(
            "/api/v1/child/attempts",
            {
                "client_attempt_id": str(uuid.uuid4()),
                "lesson_id": str(lesson.pk),
                "assignment_id": assignment["id"],
                "status": "completed",
                "started_at": (now - timedelta(minutes=1)).isoformat(),
                "completed_at": now.isoformat(),
                "items": [{"content_ref": str(content.pk), "answer": ["a"], "tries": 1, "ms": 1}],
            },
            format="json",
        )
        assert response.status_code == 400


class TestNotifications:
    def test_list_read_and_isolation(self, ready_parent, login_as, make_user):
        from apps.notifications.services import notify

        first = notify(ready_parent, "assignment_new", "Bài mới")
        notify(ready_parent, "assignment_new", "Bài mới 2")
        other = notify(make_user(email="x@example.com"), "assignment_new", "Không phải của bạn")
        client = login_as(ready_parent)
        data = client.get("/api/v1/notifications?unread=true").data
        assert data["count"] == 2 and data["unread_count"] == 2
        assert client.post(f"/api/v1/notifications/{first.pk}/read").data["read_at"]
        assert client.post(f"/api/v1/notifications/{other.pk}/read").status_code == 404
        assert client.post("/api/v1/notifications/read-all").data == {"updated": 1}
        assert client.get("/api/v1/notifications?unread=true").data["count"] == 0

    def test_purge_read_after_90_days(self, ready_parent):
        from apps.notifications.services import notify, purge_read

        old = notify(ready_parent, "assignment_new", "Cũ")
        old.read_at = timezone.now() - timedelta(days=91)
        old.save()
        notify(ready_parent, "assignment_new", "Mới")
        assert purge_read() == 1


class TestTeacherContent:
    def test_list_filters_and_preview(self, tclient, lesson):
        data = tclient.get("/api/v1/teacher/content", {"type": "lesson"}).data
        ids = [i["id"] for i in data["items"]]
        assert str(lesson.pk) in ids
        item = next(i for i in data["items"] if i["id"] == str(lesson.pk))
        assert item["category"] == "math" and item["type"] == "lesson"
        letters = tclient.get("/api/v1/teacher/content", {"category": "letters"}).data["items"]
        assert str(lesson.pk) not in [i["id"] for i in letters]
        assert all(i["category"] == "letters" for i in letters)
        assert str(lesson.pk) not in [
            i["id"] for i in tclient.get("/api/v1/teacher/content", {"search": "zzz"}).data["items"]
        ]
        assert str(lesson.pk) in [
            i["id"] for i in tclient.get("/api/v1/teacher/content", {"search": "đếm"}).data["items"]
        ]
        preview = tclient.get(f"/api/v1/teacher/content/lesson/{lesson.pk}")
        assert preview.status_code == 200
        assert len(preview.data["activities"]) == 1
        assert tclient.get(f"/api/v1/teacher/content/game/{lesson.pk}").status_code == 404
        assert tclient.get(f"/api/v1/teacher/content/other/{lesson.pk}").status_code == 404

    def test_draft_content_is_hidden(self, tclient, lesson):
        lesson.status = ContentStatus.DRAFT
        lesson.save(update_fields=["status"])
        ids = [i["id"] for i in tclient.get("/api/v1/teacher/content").data["items"]]
        assert str(lesson.pk) not in ids
        assert tclient.get(f"/api/v1/teacher/content/lesson/{lesson.pk}").status_code == 404

    def test_parent_and_unverified_teacher_are_refused(self, ready_parent, login_as, teacher):
        assert login_as(ready_parent).get("/api/v1/teacher/content").status_code == 403
        TeacherProfile.objects.update_or_create(user=teacher, defaults={"school_name": "X"})
        assert login_as(teacher).get("/api/v1/teacher/content").status_code == 403
