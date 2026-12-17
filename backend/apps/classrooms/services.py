"""Classrooms, invitations, teacher permissions and assignments (FR-TEA-02..08, FR-PAR-05).

Rules enforced here:
- a teacher never finds children; a child appears only after the parent accepts (FR-TEA-04);
- the parent chooses the scope (FR-TEA-05) and can revoke it at any time, effective on the
  next request because permissions are never cached (FR-TEA-06);
- revoking, deleting the child or withdrawing `teacher_sharing` revokes every related
  permission and removes the child from the teacher's classes in one transaction (BR-04).
"""

import hashlib
import secrets
from datetime import timedelta

from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.template.loader import render_to_string
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.accounts.models import ConsentType, Role, User
from apps.accounts.services.consents import grant_consent, required_version
from apps.accounts.tasks import send_email
from apps.children.models import ChildProfile, ChildStatus
from apps.core.audit import log_action
from apps.core.exceptions import ConflictError
from apps.games.models import Game
from apps.learning.models import ContentStatus, Lesson
from apps.notifications.models import NotificationKind
from apps.notifications.services import notify

from .models import (
    JOIN_CODE_ALPHABET,
    JOIN_CODE_LENGTH,
    Assignment,
    AssignmentStatus,
    AssignmentTarget,
    Classroom,
    ClassroomInvitation,
    ClassroomMember,
    ClassroomStatus,
    InvitationStatus,
    MemberStatus,
    PermissionStatus,
    TeacherChildPermission,
)

INVITATION_DAYS = 14
INVITATIONS_PER_DAY = 50
SCOPES = ("can_view_progress", "can_view_details", "can_assign")


# --------------------------------------------------------------------------------------
# Classrooms
# --------------------------------------------------------------------------------------
def _new_join_code() -> str:
    return "".join(secrets.choice(JOIN_CODE_ALPHABET) for _ in range(JOIN_CODE_LENGTH))


def _with_unique_code(save):
    for _ in range(5):
        try:
            with transaction.atomic():
                return save(_new_join_code())
        except IntegrityError:
            continue
    raise ConflictError("Không tạo được mã lớp, vui lòng thử lại.")  # pragma: no cover


def create_classroom(teacher: User, data: dict) -> Classroom:
    return _with_unique_code(
        lambda code: Classroom.objects.create(teacher=teacher, join_code=code, **data)
    )


def update_classroom(classroom: Classroom, data: dict) -> Classroom:
    if classroom.status != ClassroomStatus.ACTIVE:
        raise ConflictError("Lớp đã lưu trữ.")
    for field, value in data.items():
        setattr(classroom, field, value)
    classroom.save()
    return classroom


@transaction.atomic
def archive_classroom(classroom: Classroom) -> Classroom:
    classroom.status = ClassroomStatus.ARCHIVED
    classroom.join_code_enabled = False
    classroom.save(update_fields=["status", "join_code_enabled", "updated_at"])
    classroom.assignments.filter(status=AssignmentStatus.ACTIVE).update(
        status=AssignmentStatus.CLOSED
    )
    classroom.invitations.filter(status=InvitationStatus.PENDING).update(
        status=InvitationStatus.CANCELLED, responded_at=timezone.now()
    )
    return classroom


def rotate_join_code(classroom: Classroom, enabled: bool | None = None) -> Classroom:
    if classroom.status != ClassroomStatus.ACTIVE:
        raise ConflictError("Lớp đã lưu trữ.")

    def save(code):
        classroom.join_code = code
        if enabled is not None:
            classroom.join_code_enabled = enabled
        classroom.save(update_fields=["join_code", "join_code_enabled", "updated_at"])
        return classroom

    return _with_unique_code(save)


# --------------------------------------------------------------------------------------
# Invitations
# --------------------------------------------------------------------------------------
def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _send_invitation_email(invitation: ClassroomInvitation, token: str) -> None:
    classroom = invitation.classroom
    context = {
        "teacher_name": classroom.teacher.full_name,
        "school_name": getattr(
            getattr(classroom.teacher, "teacher_profile", None), "school_name", ""
        ),
        "classroom_name": classroom.name,
        "child_hint": invitation.child_hint,
        "link": f"{settings.FRONTEND_URL}/phu-huynh/loi-moi?token={token}",
        "expires_at": invitation.expires_at,
        "frontend_url": settings.FRONTEND_URL,
    }
    text_body = render_to_string("emails/classroom_invitation.txt", context)
    html_body = render_to_string("emails/classroom_invitation.html", context)
    to, subject = invitation.parent_email, "AI Kids – Lời mời kết nối với giáo viên"
    transaction.on_commit(lambda: send_email.delay(to, subject, text_body, html_body))


@transaction.atomic
def invite_parent(classroom: Classroom, parent_email: str, child_hint: str = "", request=None):
    if classroom.status != ClassroomStatus.ACTIVE:
        raise ConflictError("Lớp đã lưu trữ.")
    email = parent_email.strip().lower()
    if email == classroom.teacher.email.lower():
        raise ValidationError({"parent_email": ["Không thể tự mời chính mình."]})
    since = timezone.now() - timedelta(days=1)
    sent_today = ClassroomInvitation.objects.filter(
        classroom__teacher=classroom.teacher, created_at__gte=since
    ).count()
    if sent_today >= INVITATIONS_PER_DAY:
        raise ValidationError(
            {"parent_email": [f"Mỗi ngày gửi tối đa {INVITATIONS_PER_DAY} lời mời."]}
        )
    expire_invitations()
    if classroom.invitations.filter(status=InvitationStatus.PENDING, parent_email=email).exists():
        raise ConflictError("Đã có lời mời đang chờ cho email này.")
    token = secrets.token_urlsafe(32)
    invitation = ClassroomInvitation.objects.create(
        classroom=classroom,
        parent_email=email,
        child_hint=child_hint,
        token_hash=_hash(token),
        expires_at=timezone.now() + timedelta(days=INVITATION_DAYS),
    )
    _send_invitation_email(invitation, token)
    parent = User.objects.filter(
        email__iexact=email, role=Role.PARENT, is_active=True, deleted_at__isnull=True
    ).first()
    if parent is not None:
        notify(
            parent,
            NotificationKind.TEACHER_INVITATION,
            f"Lời mời kết nối từ giáo viên {classroom.teacher.full_name}",
            f"Lớp {classroom.name}. Bạn chọn trẻ và phạm vi chia sẻ trước khi chấp nhận.",
            invitation_id=invitation.pk,
        )
    log_action(
        "classroom.invite",
        actor=classroom.teacher,
        request=request,
        target=invitation,
        metadata={"classroom_id": str(classroom.pk)},
    )
    return invitation


def cancel_invitation(invitation: ClassroomInvitation) -> ClassroomInvitation:
    if invitation.status != InvitationStatus.PENDING:
        raise ConflictError("Lời mời không còn ở trạng thái chờ.")
    invitation.status = InvitationStatus.CANCELLED
    invitation.responded_at = timezone.now()
    invitation.save(update_fields=["status", "responded_at"])
    return invitation


def expire_invitations() -> int:
    return ClassroomInvitation.objects.filter(
        status=InvitationStatus.PENDING, expires_at__lte=timezone.now()
    ).update(status=InvitationStatus.EXPIRED)


def pending_invitations_for(parent: User):
    return ClassroomInvitation.objects.filter(
        parent_email=parent.email.lower(),
        status=InvitationStatus.PENDING,
        expires_at__gt=timezone.now(),
        classroom__status=ClassroomStatus.ACTIVE,
    ).select_related("classroom__teacher__teacher_profile")


def invitation_by_token(parent: User, token: str):
    return pending_invitations_for(parent).filter(token_hash=_hash(token)).first()


@transaction.atomic
def accept_invitation(parent, invitation, child, scopes, display_name="", request=None):
    invitation = ClassroomInvitation.objects.select_for_update().get(pk=invitation.pk)
    if not invitation.is_open:
        raise ConflictError("Lời mời đã hết hạn hoặc không còn hiệu lực.")
    member = connect(parent, invitation.classroom, child, scopes, display_name, request=request)
    invitation.status = InvitationStatus.ACCEPTED
    invitation.responded_at = timezone.now()
    invitation.save(update_fields=["status", "responded_at"])
    return member


def reject_invitation(invitation: ClassroomInvitation) -> ClassroomInvitation:
    if not invitation.is_open:
        raise ConflictError("Lời mời đã hết hạn hoặc không còn hiệu lực.")
    invitation.status = InvitationStatus.REJECTED
    invitation.responded_at = timezone.now()
    invitation.save(update_fields=["status", "responded_at"])
    return invitation


def classroom_by_code(code: str) -> Classroom:
    return get_object_or_404(
        Classroom.objects.select_related("teacher__teacher_profile"),
        join_code=code.strip().upper(),
        join_code_enabled=True,
        status=ClassroomStatus.ACTIVE,
        teacher__is_active=True,
        teacher__teacher_profile__verification_status="verified",
    )


# --------------------------------------------------------------------------------------
# Permissions
# --------------------------------------------------------------------------------------
def _check_scopes(scopes: dict) -> dict:
    clean = {key: bool(scopes.get(key, False)) for key in SCOPES}
    if not any(clean.values()):
        raise ValidationError({"scopes": ["Chọn ít nhất một quyền."]})
    if clean["can_view_details"] and not clean["can_view_progress"]:
        raise ValidationError({"scopes": ["Xem chi tiết cần kèm quyền xem tiến độ."]})
    return clean


@transaction.atomic
def connect(parent, classroom, child, scopes, display_name="", request=None) -> ClassroomMember:
    """Parent links one of their children to a teacher's classroom with chosen scopes."""
    scopes = _check_scopes(scopes)
    if child.parent_id != parent.pk or child.deleted_at is not None:
        raise ValidationError({"child_id": ["Không tìm thấy hồ sơ trẻ."]})
    if child.status != ChildStatus.ACTIVE:
        raise ValidationError({"child_id": ["Hồ sơ trẻ đang tạm ẩn."]})
    teacher = classroom.teacher
    # Accepting is the explicit act of consent to share this child's data (doc 05).
    grant_consent(
        parent,
        ConsentType.TEACHER_SHARING,
        required_version(ConsentType.TEACHER_SHARING),
        request=request,
        child=child,
    )
    permission = (
        TeacherChildPermission.objects.select_for_update()
        .filter(teacher=teacher, child=child, status=PermissionStatus.APPROVED)
        .first()
    )
    if permission is None:
        permission = TeacherChildPermission.objects.create(
            teacher=teacher, child=child, granted_by=parent, **scopes
        )
    else:
        for key, value in scopes.items():
            setattr(permission, key, value)
        permission.save(update_fields=list(SCOPES))
    if classroom.members.filter(child=child, status=MemberStatus.ACTIVE).exists():
        raise ConflictError("Trẻ đã ở trong lớp này.")
    member = ClassroomMember.objects.create(
        classroom=classroom,
        child=child,
        permission=permission,
        display_name_in_class=display_name or child.display_name,
    )
    log_action(
        "teacher_permission.grant",
        actor=parent,
        request=request,
        target=permission,
        child_id=child.pk,
        metadata={"classroom_id": str(classroom.pk), **scopes},
    )
    notify(
        teacher,
        NotificationKind.CONNECTION_ACCEPTED,
        f"Phụ huynh đã kết nối trẻ vào lớp {classroom.name}",
        f"Bé {member.display_name_in_class} đã vào lớp.",
        classroom_id=classroom.pk,
        member_id=member.pk,
    )
    return member


def update_scopes(permission: TeacherChildPermission, scopes: dict, request=None):
    clean = _check_scopes({**{k: getattr(permission, k) for k in SCOPES}, **scopes})
    for key, value in clean.items():
        setattr(permission, key, value)
    permission.save(update_fields=list(SCOPES))
    log_action(
        "teacher_permission.update",
        actor=permission.granted_by,
        request=request,
        target=permission,
        child_id=permission.child_id,
        metadata=clean,
    )
    return permission


@transaction.atomic
def revoke_permissions(permissions, *, reason: str, actor=None, request=None) -> int:
    """Revoke approved permissions and remove the children from the teachers' classes."""
    now = timezone.now()
    count = 0
    for permission in permissions.filter(status=PermissionStatus.APPROVED).select_for_update():
        permission.status = PermissionStatus.REVOKED
        permission.revoked_at = now
        permission.revoke_reason = reason
        permission.save(update_fields=["status", "revoked_at", "revoke_reason"])
        permission.memberships.filter(status=MemberStatus.ACTIVE).update(
            status=MemberStatus.REMOVED, removed_at=now
        )
        log_action(
            "teacher_permission.revoke",
            actor=actor,
            request=request,
            target=permission,
            child_id=permission.child_id,
            metadata={"reason": reason},
        )
        notify(
            permission.teacher,
            NotificationKind.PERMISSION_REVOKED,
            "Phụ huynh đã ngừng chia sẻ dữ liệu của một trẻ",
            "Bạn không còn xem được dữ liệu của trẻ này.",
        )
        count += 1
    return count


def remove_member(member: ClassroomMember) -> ClassroomMember:
    if member.status != MemberStatus.ACTIVE:
        raise ConflictError("Trẻ đã rời lớp.")
    member.status = MemberStatus.REMOVED
    member.removed_at = timezone.now()
    member.save(update_fields=["status", "removed_at"])
    return member


def teacher_permission_for(teacher, child_id, scope: str) -> TeacherChildPermission | None:
    """The approved permission giving `scope` on an active child, read on every request."""
    if teacher.role != Role.TEACHER:
        return None
    profile = getattr(teacher, "teacher_profile", None)
    if profile is None or not profile.is_verified:
        return None
    return (
        TeacherChildPermission.objects.filter(
            teacher=teacher,
            child_id=child_id,
            status=PermissionStatus.APPROVED,
            child__status=ChildStatus.ACTIVE,
            child__deleted_at__isnull=True,
            **{scope: True},
        )
        .select_related("child")
        .first()
    )


# --------------------------------------------------------------------------------------
# Assignments
# --------------------------------------------------------------------------------------
def assignable_members(classroom: Classroom):
    return classroom.members.filter(
        status=MemberStatus.ACTIVE,
        permission__status=PermissionStatus.APPROVED,
        permission__can_assign=True,
        child__status=ChildStatus.ACTIVE,
        child__deleted_at__isnull=True,
    ).select_related("child", "permission")


@transaction.atomic
def create_assignment(classroom: Classroom, teacher, data: dict, request=None) -> Assignment:
    if classroom.status != ClassroomStatus.ACTIVE:
        raise ConflictError("Lớp đã lưu trữ.")
    lesson = game = None
    if data.get("lesson_id"):
        lesson = get_object_or_404(Lesson, pk=data["lesson_id"], status=ContentStatus.PUBLISHED)
    else:
        game = get_object_or_404(Game, pk=data["game_id"], status=ContentStatus.PUBLISHED)
    members = {m.child_id: m for m in assignable_members(classroom)}
    child_ids = data.get("child_ids") or []
    unknown = set(child_ids) - set(members)
    if unknown:
        raise ValidationError(
            {"child_ids": ["Có trẻ không ở trong lớp hoặc chưa cho phép giao bài."]}
        )
    if not members:
        raise ValidationError({"classroom": ["Lớp chưa có trẻ nào cho phép giao bài."]})
    available_from = data.get("available_from") or timezone.localdate()
    due_date = data.get("due_date")
    if due_date and due_date < available_from:
        raise ValidationError({"due_date": ["Phải sau ngày bắt đầu."]})
    assignment = Assignment.objects.create(
        classroom=classroom,
        assigned_by=teacher,
        lesson=lesson,
        game=game,
        note=data.get("note", ""),
        available_from=available_from,
        due_date=due_date,
    )
    AssignmentTarget.objects.bulk_create(
        AssignmentTarget(assignment=assignment, child_id=cid) for cid in set(child_ids)
    )
    recipients = {members[cid].child.parent for cid in (child_ids or members)}
    for parent in recipients:
        notify(
            parent,
            NotificationKind.ASSIGNMENT_NEW,
            f"Bài mới từ lớp {classroom.name}",
            f"{assignment.target.title}" + (f" – hạn {due_date:%d/%m/%Y}" if due_date else ""),
            assignment_id=assignment.pk,
        )
    log_action(
        "assignment.create",
        actor=teacher,
        request=request,
        target=assignment,
        metadata={"classroom_id": str(classroom.pk), "targets": len(set(child_ids))},
    )
    return assignment


def update_assignment(assignment: Assignment, data: dict) -> Assignment:
    if assignment.status == AssignmentStatus.CLOSED:
        raise ConflictError("Bài giao đã đóng.")
    for field in ("note", "due_date", "status"):
        if field in data:
            setattr(assignment, field, data[field])
    if assignment.due_date and assignment.due_date < assignment.available_from:
        raise ValidationError({"due_date": ["Phải sau ngày bắt đầu."]})
    assignment.save()
    return assignment


def eligible_children(assignment: Assignment) -> list[ClassroomMember]:
    members = list(assignable_members(assignment.classroom))
    targets = set(assignment.targets.values_list("child_id", flat=True))
    return [m for m in members if not targets or m.child_id in targets]


def assignments_for_child(child: ChildProfile):
    """Open assignments a child may do now (any of their classes)."""
    today = timezone.localdate()
    return (
        Assignment.objects.filter(
            status=AssignmentStatus.ACTIVE,
            classroom__status=ClassroomStatus.ACTIVE,
            available_from__lte=today,
            classroom__members__child=child,
            classroom__members__status=MemberStatus.ACTIVE,
            classroom__members__permission__status=PermissionStatus.APPROVED,
            classroom__members__permission__can_assign=True,
        )
        .filter(Q(targets__isnull=True) | Q(targets__child=child))
        .distinct()
        .select_related("lesson", "game", "classroom")
    )


def check_assignment_for_attempt(child, assignment_id, *, lesson=None, game=None) -> Assignment:
    assignment = assignments_for_child(child).filter(pk=assignment_id).first()
    if assignment is None:
        raise ValidationError({"assignment_id": ["Bài giao không tồn tại hoặc đã đóng."]})
    if (lesson and assignment.lesson_id != lesson.pk) or (game and assignment.game_id != game.pk):
        raise ValidationError({"assignment_id": ["Bài giao không khớp bài học/trò chơi."]})
    return assignment


# --------------------------------------------------------------------------------------
# Signals (BR-04)
# --------------------------------------------------------------------------------------
def on_child_deleted(child, request=None) -> int:
    return revoke_permissions(
        TeacherChildPermission.objects.filter(child=child), reason="child_deleted", request=request
    )


def on_sharing_withdrawn(parent, child=None, request=None) -> int:
    qs = TeacherChildPermission.objects.filter(child__parent=parent)
    if child is not None:
        qs = qs.filter(child=child)
    return revoke_permissions(qs, reason="consent_withdrawn", actor=parent, request=request)
