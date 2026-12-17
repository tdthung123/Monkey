import pytest
from django.contrib.auth.models import Group
from django.core.management import call_command

from apps.accounts.models import AuthSession
from apps.core.models import AuditLog
from apps.games.models import Game
from apps.learning.models import Lesson, MediaAsset
from apps.teachers.models import TeacherProfile

pytestmark = pytest.mark.django_db
PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64
B = "/api/v1/admin-api"


@pytest.fixture
def make_admin(make_user, login_as):
    def _make(*groups, email=None):
        user = make_user("admin", email=email or f"{'-'.join(groups) or 'none'}@aikids.vn")
        user.groups.set(Group.objects.filter(name__in=groups))
        return user, login_as(user)

    return _make


def test_groups_are_seeded_and_command_assigns(make_user):
    assert set(Group.objects.values_list("name", flat=True)) >= {
        "super_admin",
        "support",
        "content_editor",
        "content_reviewer",
    }
    admin = make_user("admin", email="boss@aikids.vn")
    call_command("set_admin_groups", "boss@aikids.vn", "support", "content_editor", verbosity=0)
    assert set(admin.groups.values_list("name", flat=True)) == {"support", "content_editor"}


def test_non_admin_and_wrong_group_are_refused(ready_parent, login_as, make_admin):
    assert login_as(ready_parent).get(f"{B}/dashboard").status_code == 403
    _, editor = make_admin("content_editor")
    assert editor.get(f"{B}/dashboard").status_code == 200
    assert editor.get(f"{B}/users").status_code == 403
    assert editor.get(f"{B}/audit-logs").status_code == 403
    _, nobody = make_admin()
    assert nobody.get(f"{B}/dashboard").status_code == 403
    assert editor.get("/api/v1/me").data["admin_groups"] == ["content_editor"]
    assert login_as(ready_parent).get("/api/v1/me").data["admin_groups"] == []


class TestUsersAndChildren:
    def test_lock_unlock_revokes_sessions(self, make_admin, ready_parent, login_as):
        login_as(ready_parent)
        admin, client = make_admin("support")
        users = client.get(f"{B}/users?role=parent&search=ready").data
        assert users["count"] == 1
        url = f"{B}/users/{ready_parent.pk}"
        locked = client.patch(
            url,
            {"is_active": False, "reason": "Báo cáo lạm dụng"},
            format="json",
        )
        assert locked.data["is_active"] is False
        assert not AuthSession.objects.filter(user=ready_parent, revoked_at__isnull=True).exists()
        assert AuditLog.objects.filter(action="admin.user_lock").exists()
        self_lock = client.patch(
            f"{B}/users/{admin.pk}", {"is_active": False, "reason": "x"}, format="json"
        )
        assert self_lock.status_code == 409

    def test_verify_teacher_unlocks_classrooms(self, make_admin, teacher, login_as):
        _, client = make_admin("support")
        tclient = login_as(teacher)
        assert tclient.get("/api/v1/teacher/classrooms").status_code == 403
        pending = client.get(f"{B}/users?verification=pending").data["results"]
        assert [u["id"] for u in pending] == [str(teacher.pk)]
        assert pending[0]["teacher"]["school_name"]
        response = client.post(f"{B}/teachers/{teacher.pk}/verify")
        assert response.data["verification_status"] == "verified"
        assert TeacherProfile.objects.get(user=teacher).verified_by is not None
        assert tclient.get("/api/v1/teacher/classrooms").status_code == 200

    def test_children_minimal_and_break_glass(self, make_admin, ready_parent, make_child):
        child = make_child(ready_parent)
        _, support = make_admin("support")
        [row] = support.get(f"{B}/children").data["results"]
        assert set(row) == {"id", "age_group", "status", "is_demo", "deleted"}
        url = f"{B}/children/{child.pk}/access"
        assert (
            support.post(url, {"reason": "Phụ huynh nhờ kiểm tra"}, format="json").status_code
            == 403
        )
        _, superadmin = make_admin("super_admin")
        assert superadmin.post(url, {"reason": "ngắn"}, format="json").status_code == 400
        detail = superadmin.post(url, {"reason": "Phụ huynh nhờ kiểm tra lỗi"}, format="json")
        assert detail.data["display_name"] == child.display_name
        log = AuditLog.objects.get(action="admin.view_child")
        assert log.child_id == child.pk and "kiểm tra" in log.metadata["reason"]


class TestContent:
    def _lesson(self, editor):
        response = editor.post(
            f"{B}/lessons",
            {"slug": "dem-qua", "title": "Đếm quả", "skill": "math_counting"},
            format="json",
        )
        assert response.status_code == 201, response.content
        lesson_id = response.data["id"]
        content = editor.post(
            f"{B}/lessons/{lesson_id}/contents",
            {
                "position": 1,
                "interaction_type": "choose_correct",
                "config": {
                    "options": [{"id": "a", "text": "Hai"}, {"id": "b", "text": "Ba"}],
                    "correct": ["b"],
                },
            },
            format="json",
        )
        assert content.status_code == 201, content.content
        return lesson_id

    def test_full_workflow_and_republish(self, make_admin):
        _, editor = make_admin("content_editor", email="ed@aikids.vn")
        _, reviewer = make_admin("content_reviewer", email="rv@aikids.vn")
        lesson_id = self._lesson(editor)
        assert reviewer.post(f"{B}/lessons/{lesson_id}/submit-review").status_code == 403
        assert editor.post(f"{B}/lessons/{lesson_id}/submit-review").data["status"] == "in_review"
        assert editor.post(f"{B}/lessons/{lesson_id}/approve").status_code == 403
        assert reviewer.post(f"{B}/lessons/{lesson_id}/approve").data["status"] == "published"
        # Editing published content sends a new version back to review (BR-08).
        edit = editor.patch(f"{B}/lessons/{lesson_id}", {"title": "Đếm quả táo"}, format="json")
        assert edit.data["status"] == "draft" and edit.data["version"] == 2
        assert Lesson.objects.get(pk=lesson_id).published_at is None
        assert editor.delete(f"{B}/lessons/{lesson_id}").status_code == 204

    def test_invalid_config_is_rejected(self, make_admin):
        _, editor = make_admin("content_editor")
        lesson_id = self._lesson(editor)
        response = editor.post(
            f"{B}/lessons/{lesson_id}/contents",
            {"position": 2, "interaction_type": "counting", "config": {"count": 3}},
            format="json",
        )
        assert response.status_code == 400

    def test_skill_without_source_cannot_be_reviewed(self, make_admin):
        _, editor = make_admin("content_editor")
        skill = editor.post(
            f"{B}/skills",
            {"category": "math", "code": "math_new", "name": "Mới"},
            format="json",
        )
        assert skill.status_code == 201
        lesson = editor.post(
            f"{B}/lessons", {"slug": "moi", "title": "Mới", "skill": "math_new"}, format="json"
        ).data
        response = editor.post(f"{B}/lessons/{lesson['id']}/submit-review")
        assert response.status_code == 400
        assert "Chương trình" in str(response.data)
        patched = editor.patch(
            f"{B}/skills/{skill.data['id']}",
            {"curriculum_items": ["gdmn_mg_2b_so_luong_dem"]},
            format="json",
        )
        assert patched.data["curriculum_items"] == ["gdmn_mg_2b_so_luong_dem"]

    def test_game_levels_and_category_delete_protection(self, make_admin):
        _, editor = make_admin("content_editor")
        game = editor.post(
            f"{B}/games",
            {"slug": "g", "title": "G", "skill": "math_counting", "game_type": "jigsaw"},
            format="json",
        ).data
        media = MediaAsset.objects.create(
            kind="image",
            storage_key="content/x.png",
            mime_type="image/png",
            size_bytes=10,
            license_note="CC0",
            checksum_sha256="a" * 64,
        )
        level = editor.post(
            f"{B}/games/{game['id']}/levels",
            {
                "level_number": 1,
                "items_count": 1,
                "config": {
                    "items": [{"id": "q1", "image_id": str(media.pk), "rows": 2, "cols": 2}]
                },
            },
            format="json",
        )
        assert level.status_code == 201, level.content
        bad = editor.post(
            f"{B}/games/{game['id']}/levels",
            {"level_number": 2, "items_count": 2, "config": {"items": []}},
            format="json",
        )
        assert bad.status_code == 400
        assert Game.objects.get(pk=game["id"]).levels.count() == 1
        category = editor.get(f"{B}/categories").data[0]
        assert editor.delete(f"{B}/categories/{category['id']}").status_code == 409
        detail = editor.get(f"{B}/media/{media.pk}").data
        assert detail["used_by"][0]["type"] == "game"
        assert editor.delete(f"{B}/media/{media.pk}").status_code == 409

    def test_media_upload_validates_bytes(self, make_admin):
        from django.core.files.uploadedfile import SimpleUploadedFile

        _, editor = make_admin("content_editor")
        ok = editor.post(
            f"{B}/media",
            {
                "file": SimpleUploadedFile("a.png", PNG, content_type="image/png"),
                "kind": "image",
                "license_note": "Tự vẽ",
            },
            format="multipart",
        )
        assert ok.status_code == 201, ok.content
        assert ok.data["reused"] is False
        again = editor.post(
            f"{B}/media",
            {
                "file": SimpleUploadedFile("c.png", PNG, content_type="image/png"),
                "kind": "image",
                "license_note": "Khác",
                "alt_text": "Mô tả khác",
            },
            format="multipart",
        )
        assert again.status_code == 200
        assert again.data["reused"] is True and again.data["id"] == ok.data["id"]
        fake = editor.post(
            f"{B}/media",
            {
                "file": SimpleUploadedFile("b.png", b"not an image", content_type="image/png"),
                "kind": "image",
                "license_note": "Tự vẽ",
            },
            format="multipart",
        )
        assert fake.status_code == 400
        assert editor.delete(f"{B}/media/{ok.data['id']}").status_code == 204

    def test_emotions_are_read_only_codes(self, make_admin):
        _, editor = make_admin("content_editor")
        emotions = editor.get(f"{B}/emotions").data
        assert len(emotions) == 5
        response = editor.patch(
            f"{B}/emotions/{emotions[0]['id']}",
            {"code": "worried", "description": "Mô tả mới"},
            format="json",
        )
        assert response.data["code"] == "happy" and response.data["description"] == "Mô tả mới"


class TestSuperAdmin:
    def test_audit_logs_and_usage(self, make_admin):
        _, superadmin = make_admin("super_admin")
        logs = superadmin.get(f"{B}/audit-logs?action=auth.login").data
        assert logs["count"] >= 1
        assert superadmin.get(f"{B}/reports/usage").status_code == 200
        assert superadmin.get(f"{B}/data-requests").status_code == 200
