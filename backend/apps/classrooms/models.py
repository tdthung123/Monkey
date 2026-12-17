"""Classrooms and teacher access to children (doc 08, group D).

A *permission* is the parent's consent that one teacher may see/do something for one
child; a *member* places that child in one of the teacher's classrooms. A member always
points to an approved permission of the same teacher and child (service + DB trigger).
"""

from django.conf import settings
from django.db import models
from django.db.models import F, Q
from django.utils import timezone

from apps.children.models import AgeGroup, ChildProfile
from apps.core.models import UUIDModel
from apps.games.models import Game
from apps.learning.models import Lesson

# 8 characters without look-alikes (0/O, 1/I/L).
JOIN_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
JOIN_CODE_LENGTH = 8


class ClassroomStatus(models.TextChoices):
    ACTIVE = "active", "Đang hoạt động"
    ARCHIVED = "archived", "Đã lưu trữ"


class Classroom(UUIDModel):
    teacher = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="classrooms"
    )
    name = models.CharField(max_length=80)
    school_year = models.CharField(max_length=9, blank=True)
    age_group = models.CharField(max_length=5, choices=AgeGroup.choices, blank=True)
    join_code = models.CharField(max_length=JOIN_CODE_LENGTH, unique=True)
    join_code_enabled = models.BooleanField(default=True)
    status = models.CharField(
        max_length=10, choices=ClassroomStatus.choices, default=ClassroomStatus.ACTIVE
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "classrooms"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(status__in=ClassroomStatus.values), name="classroom_status_valid"
            ),
            models.CheckConstraint(condition=~Q(name=""), name="classroom_name_not_empty"),
        ]
        indexes = [models.Index(fields=["teacher"], name="classroom_teacher_ix")]

    def __str__(self):
        return self.name


class InvitationStatus(models.TextChoices):
    PENDING = "pending", "Đang chờ"
    ACCEPTED = "accepted", "Đã chấp nhận"
    REJECTED = "rejected", "Đã từ chối"
    EXPIRED = "expired", "Hết hạn"
    CANCELLED = "cancelled", "Đã hủy"


class ClassroomInvitation(UUIDModel):
    classroom = models.ForeignKey(Classroom, on_delete=models.CASCADE, related_name="invitations")
    parent_email = models.EmailField(max_length=254)  # stored lower-case
    child_hint = models.CharField(max_length=30, blank=True)
    token_hash = models.CharField(max_length=64, unique=True)
    status = models.CharField(
        max_length=10, choices=InvitationStatus.choices, default=InvitationStatus.PENDING
    )
    expires_at = models.DateTimeField()
    responded_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "classroom_invitations"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(status__in=InvitationStatus.values), name="invitation_status_valid"
            ),
            models.UniqueConstraint(
                fields=["classroom", "parent_email"],
                condition=Q(status="pending"),
                name="invitation_pending_uq",
            ),
        ]
        indexes = [
            models.Index(fields=["parent_email", "status"], name="invitation_email_ix"),
        ]

    def __str__(self):
        return f"invitation:{self.pk}"

    @property
    def is_open(self) -> bool:
        return self.status == InvitationStatus.PENDING and self.expires_at > timezone.now()


class PermissionStatus(models.TextChoices):
    APPROVED = "approved", "Đang có hiệu lực"
    REVOKED = "revoked", "Đã thu hồi"


class TeacherChildPermission(UUIDModel):
    teacher = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="child_permissions"
    )
    child = models.ForeignKey(
        ChildProfile, on_delete=models.CASCADE, related_name="teacher_permissions"
    )
    granted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="granted_permissions"
    )
    can_view_progress = models.BooleanField(default=True)
    can_view_details = models.BooleanField(default=False)
    can_assign = models.BooleanField(default=False)
    status = models.CharField(
        max_length=10, choices=PermissionStatus.choices, default=PermissionStatus.APPROVED
    )
    granted_at = models.DateTimeField(default=timezone.now)
    revoked_at = models.DateTimeField(null=True, blank=True)
    revoke_reason = models.CharField(max_length=40, blank=True)

    class Meta:
        db_table = "teacher_child_permissions"
        ordering = ["-granted_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(status__in=PermissionStatus.values), name="permission_status_valid"
            ),
            models.CheckConstraint(
                condition=Q(status="approved") | Q(revoked_at__isnull=False),
                name="permission_revoked_has_time",
            ),
            models.UniqueConstraint(
                fields=["teacher", "child"],
                condition=Q(status="approved"),
                name="permission_approved_uq",
            ),
        ]
        indexes = [
            models.Index(fields=["child", "status"], name="permission_child_ix"),
            models.Index(fields=["teacher", "status"], name="permission_teacher_ix"),
        ]

    def __str__(self):
        return f"permission:{self.teacher_id}->{self.child_id}"


class MemberStatus(models.TextChoices):
    ACTIVE = "active", "Trong lớp"
    REMOVED = "removed", "Đã rời lớp"


class ClassroomMember(UUIDModel):
    classroom = models.ForeignKey(Classroom, on_delete=models.CASCADE, related_name="members")
    child = models.ForeignKey(
        ChildProfile, on_delete=models.CASCADE, related_name="classroom_memberships"
    )
    permission = models.ForeignKey(
        TeacherChildPermission, on_delete=models.CASCADE, related_name="memberships"
    )
    display_name_in_class = models.CharField(max_length=30, blank=True)
    status = models.CharField(
        max_length=10, choices=MemberStatus.choices, default=MemberStatus.ACTIVE
    )
    joined_at = models.DateTimeField(default=timezone.now)
    removed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "classroom_members"
        ordering = ["joined_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(status__in=MemberStatus.values), name="member_status_valid"
            ),
            models.CheckConstraint(
                condition=Q(status="active") | Q(removed_at__isnull=False),
                name="member_removed_has_time",
            ),
            models.UniqueConstraint(
                fields=["classroom", "child"],
                condition=Q(status="active"),
                name="member_active_uq",
            ),
        ]

    def __str__(self):
        return f"member:{self.classroom_id}:{self.child_id}"


class AssignmentStatus(models.TextChoices):
    ACTIVE = "active", "Đang mở"
    CLOSED = "closed", "Đã đóng"


class Assignment(UUIDModel):
    classroom = models.ForeignKey(Classroom, on_delete=models.CASCADE, related_name="assignments")
    assigned_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+"
    )
    lesson = models.ForeignKey(
        Lesson, null=True, blank=True, on_delete=models.RESTRICT, related_name="assignments"
    )
    game = models.ForeignKey(
        Game, null=True, blank=True, on_delete=models.RESTRICT, related_name="assignments"
    )
    note = models.CharField(max_length=200, blank=True)
    available_from = models.DateField(default=timezone.localdate)
    due_date = models.DateField(null=True, blank=True)
    status = models.CharField(
        max_length=10, choices=AssignmentStatus.choices, default=AssignmentStatus.ACTIVE
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "assignments"
        ordering = ["-available_from", "-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(status__in=AssignmentStatus.values), name="assignment_status_valid"
            ),
            models.CheckConstraint(
                condition=(Q(lesson__isnull=False) & Q(game__isnull=True))
                | (Q(lesson__isnull=True) & Q(game__isnull=False)),
                name="assignment_one_target",
            ),
            models.CheckConstraint(
                condition=Q(due_date__isnull=True) | Q(due_date__gte=F("available_from")),
                name="assignment_due_after_start",
            ),
        ]
        indexes = [models.Index(fields=["classroom", "status"], name="assignment_class_ix")]

    def __str__(self):
        return f"assignment:{self.pk}"

    @property
    def target(self):
        return self.lesson or self.game


class AssignmentTarget(models.Model):
    """Assignment given to some children only; no rows = the whole class."""

    pk = models.CompositePrimaryKey("assignment_id", "child_id")
    assignment = models.ForeignKey(Assignment, on_delete=models.CASCADE, related_name="targets")
    child = models.ForeignKey(
        ChildProfile, on_delete=models.CASCADE, related_name="assignment_targets"
    )

    class Meta:
        db_table = "assignment_targets"

    def __str__(self):
        return f"{self.assignment_id}:{self.child_id}"
