"""Child profile management (UC-12, UC-13, UC-14) and child mode (UC-16 / UC-37)."""

from datetime import date, timedelta

from django.conf import settings
from django.contrib.auth.hashers import check_password
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.accounts.models import ConsentType, Role, User
from apps.accounts.services import sessions as session_service
from apps.accounts.services.consents import has_active_consent
from apps.core.audit import log_action
from apps.core.exceptions import ConflictError, LockedError
from apps.learning.models import LearningCategory

from .auth import close_child_mode, issue_child_token
from .models import (
    AVATAR_KEYS,
    MAX_CHILD_AGE_MONTHS,
    MIN_CHILD_AGE_MONTHS,
    ChildLearningGoal,
    ChildProfile,
    ChildStatus,
    age_group_for_months,
    age_in_months,
)
from .signals import child_deleted


# ---------------------------------------------------------------------------------------
# Validation helpers
# ---------------------------------------------------------------------------------------
def normalise_birth_month(value: date | None) -> date | None:
    return value.replace(day=1) if value else None


def resolve_age(birth_month: date | None, age_group: str | None) -> tuple[str, bool]:
    """Return (age_group, overridden). Birth month OR age group is required (FR-CHILD-02)."""
    if birth_month is None and not age_group:
        raise ValidationError({"age_group": ["Cần chọn tháng-năm sinh hoặc nhóm tuổi."]})
    if birth_month is None:
        return age_group, False
    months = age_in_months(birth_month)
    if months < MIN_CHILD_AGE_MONTHS or months > MAX_CHILD_AGE_MONTHS:
        raise ValidationError({"birth_month": ["AI Kids dành cho trẻ từ khoảng 2,5 đến 7 tuổi."]})
    computed = age_group_for_months(months)
    if age_group and age_group != computed:
        return age_group, True  # parent adjusted the group (FR-CHILD-03)
    return computed, False


def _check_avatar(avatar_key: str) -> None:
    if avatar_key not in AVATAR_KEYS:
        raise ValidationError({"avatar_key": ["Ảnh đại diện không hợp lệ."]})


def _check_parent_may_create(parent: User) -> None:
    if parent.role != Role.PARENT:
        raise ConflictError("Chỉ phụ huynh tạo được hồ sơ trẻ.")
    if not parent.is_email_verified:
        raise ConflictError("Vui lòng xác minh email trước khi tạo hồ sơ cho bé.")
    if parent.deleted_at is not None:
        raise ConflictError("Tài khoản đang chờ xóa.")
    if not has_active_consent(parent, ConsentType.CHILD_DATA_PROCESSING):
        raise ConflictError(
            "Cần đồng ý xử lý dữ liệu học tập của trẻ trước khi tạo hồ sơ.",
            code="consent_required",
        )


# ---------------------------------------------------------------------------------------
# CRUD
# ---------------------------------------------------------------------------------------
@transaction.atomic
def create_child(parent: User, data: dict, request=None) -> ChildProfile:
    _check_parent_may_create(parent)
    # Lock the parent row so two concurrent requests cannot exceed the limit.
    User.objects.select_for_update().get(pk=parent.pk)
    alive = ChildProfile.objects.filter(parent=parent, deleted_at__isnull=True).count()
    if alive >= settings.MAX_CHILDREN_PER_PARENT:
        raise ConflictError(
            f"Mỗi tài khoản quản lý tối đa {settings.MAX_CHILDREN_PER_PARENT} hồ sơ trẻ."
        )
    birth_month = normalise_birth_month(data.get("birth_month"))
    age_group, overridden = resolve_age(birth_month, data.get("age_group"))
    _check_avatar(data["avatar_key"])
    child = ChildProfile.objects.create(
        parent=parent,
        display_name=data["display_name"],
        birth_month=birth_month,
        age_group=age_group,
        age_group_overridden=overridden,
        avatar_key=data["avatar_key"],
        daily_minutes_limit=data.get("daily_minutes_limit"),
        allow_adjacent_age=data.get("allow_adjacent_age", False),
    )
    if data.get("goal_category_codes"):
        set_goals(child, data["goal_category_codes"], request=None)
    log_action("child.create", actor=parent, request=request, target=child, child_id=child.pk)
    return child


@transaction.atomic
def update_child(child: ChildProfile, data: dict, request=None) -> ChildProfile:
    child = ChildProfile.objects.select_for_update().get(pk=child.pk)
    if child.deleted_at is not None:
        raise ConflictError("Hồ sơ đã bị xóa.")
    if "status" in data and data["status"] not in (ChildStatus.ACTIVE, ChildStatus.PAUSED):
        raise ValidationError({"status": ["Chỉ chọn Đang hoạt động hoặc Tạm ẩn."]})
    if data.get("status") == ChildStatus.ACTIVE and child.status != ChildStatus.ACTIVE:
        if not has_active_consent(child.parent, ConsentType.CHILD_DATA_PROCESSING):
            raise ConflictError(
                "Cần đồng ý xử lý dữ liệu học tập của trẻ để mở lại hồ sơ.",
                code="consent_required",
            )
    if "avatar_key" in data:
        _check_avatar(data["avatar_key"])
    if "birth_month" in data or "age_group" in data:
        birth_month = (
            normalise_birth_month(data["birth_month"])
            if "birth_month" in data
            else child.birth_month
        )
        requested_group = data.get("age_group")
        if requested_group is None and "birth_month" not in data:
            requested_group = child.age_group
        group, overridden = resolve_age(birth_month, requested_group)
        child.birth_month, child.age_group, child.age_group_overridden = (
            birth_month,
            group,
            overridden,
        )
    for field in ("display_name", "daily_minutes_limit", "allow_adjacent_age", "status"):
        if field in data:
            setattr(child, field, data[field])
    child.save()
    log_action(
        "child.update",
        actor=child.parent,
        request=request,
        target=child,
        child_id=child.pk,
        metadata={"fields": sorted(data)},
    )
    return child


@transaction.atomic
def set_goals(child: ChildProfile, category_codes: list[str], request=None) -> list:
    """Replace the child's priority learning areas; list order = priority (FR-CHILD-05)."""
    if len(category_codes) != len(set(category_codes)):
        raise ValidationError({"category_codes": ["Lĩnh vực bị trùng."]})
    categories = {
        c.code: c for c in LearningCategory.objects.filter(code__in=category_codes, is_active=True)
    }
    unknown = [code for code in category_codes if code not in categories]
    if unknown:
        raise ValidationError({"category_codes": [f"Lĩnh vực không hợp lệ: {', '.join(unknown)}."]})
    ChildLearningGoal.objects.filter(child=child).delete()
    goals = ChildLearningGoal.objects.bulk_create(
        ChildLearningGoal(child=child, category=categories[code], priority=index)
        for index, code in enumerate(category_codes, start=1)
    )
    if request is not None:
        log_action(
            "child.update",
            actor=child.parent,
            request=request,
            target=child,
            child_id=child.pk,
            metadata={"fields": ["goals"]},
        )
    return goals


@transaction.atomic
def delete_child(child: ChildProfile, *, permanent: bool, request=None) -> None:
    """Soft delete hides the profile everywhere and stops child mode; it is purged after
    30 days unless restored. `permanent=True` deletes immediately (FR-CHILD-07)."""
    child = ChildProfile.objects.select_for_update().get(pk=child.pk)
    child_deleted.send(sender=ChildProfile, child=child, request=request)
    if permanent:
        child_id = child.pk
        log_action(
            "child.delete",
            actor=child.parent,
            request=request,
            target_type="childprofile",
            target_id=str(child_id),
            child_id=child_id,
            metadata={"permanent": True},
        )
        child.delete()
        return
    if child.deleted_at is not None:
        raise ConflictError("Hồ sơ đã bị xóa.")
    child.status = ChildStatus.DELETED
    child.deleted_at = timezone.now()
    child.save(update_fields=["status", "deleted_at", "updated_at"])
    log_action(
        "child.delete",
        actor=child.parent,
        request=request,
        target=child,
        child_id=child.pk,
        metadata={"permanent": False},
    )


@transaction.atomic
def restore_child(child: ChildProfile, request=None) -> ChildProfile:
    child = ChildProfile.objects.select_for_update().get(pk=child.pk)
    if child.deleted_at is None:
        raise ConflictError("Hồ sơ chưa bị xóa.")
    if timezone.now() - child.deleted_at > timedelta(days=settings.CHILD_DELETE_GRACE_DAYS):
        raise ConflictError("Đã quá thời hạn khôi phục.")
    alive = ChildProfile.objects.filter(parent=child.parent, deleted_at__isnull=True).count()
    if alive >= settings.MAX_CHILDREN_PER_PARENT:
        raise ConflictError(
            f"Mỗi tài khoản quản lý tối đa {settings.MAX_CHILDREN_PER_PARENT} hồ sơ trẻ."
        )
    has_consent = has_active_consent(child.parent, ConsentType.CHILD_DATA_PROCESSING)
    child.status = ChildStatus.ACTIVE if has_consent else ChildStatus.PAUSED
    child.deleted_at = None
    child.save(update_fields=["status", "deleted_at", "updated_at"])
    log_action(
        "child.restore", actor=child.parent, request=request, target=child, child_id=child.pk
    )
    return child


def purge_deleted_children() -> int:
    """Hard-delete profiles whose grace period has ended (UC-74)."""
    cutoff = timezone.now() - timedelta(days=settings.CHILD_DELETE_GRACE_DAYS)
    count = 0
    for child in ChildProfile.objects.filter(deleted_at__lte=cutoff):
        child_id = child.pk
        with transaction.atomic():
            child.delete()
            log_action(
                "child.purge",
                target_type="childprofile",
                target_id=str(child_id),
                child_id=child_id,
            )
        count += 1
    return count


def pause_children_without_consent(parent: User) -> int:
    return ChildProfile.objects.filter(
        parent=parent, status=ChildStatus.ACTIVE, deleted_at__isnull=True
    ).update(status=ChildStatus.PAUSED, updated_at=timezone.now())


# ---------------------------------------------------------------------------------------
# Child mode
# ---------------------------------------------------------------------------------------
def open_child_mode(parent: User, child: ChildProfile, parent_session_id, request=None):
    if child.status != ChildStatus.ACTIVE:
        raise ConflictError("Hồ sơ của bé đang tạm ẩn.")
    if not parent.has_parent_pin:
        raise ConflictError(
            "Hãy đặt mã PIN phụ huynh trước khi mở chế độ trẻ.", code="pin_required"
        )
    if not has_active_consent(parent, ConsentType.CHILD_DATA_PROCESSING):
        raise ConflictError("Cần đồng ý xử lý dữ liệu học tập của trẻ.", code="consent_required")
    token = issue_child_token(child, parent_session_id)
    log_action(
        "child_session.start", actor=parent, request=request, target=child, child_id=child.pk
    )
    return token


def pass_parent_gate(raw_refresh: str, pin: str, request) -> session_service.IssuedTokens:
    """Exit child mode: PIN + refresh cookie -> fresh parent tokens. 5 wrong PINs lock the
    gate for 5 minutes (UC-37)."""
    session = session_service.session_from_refresh(raw_refresh)
    if session is None or not session.is_active or session.user.role != Role.PARENT:
        raise session_service.RefreshRejected("session_inactive")

    outcome = _check_pin_locked(session.user_id, pin)
    if outcome == "locked":
        raise LockedError("Bạn đã nhập sai PIN nhiều lần. Vui lòng thử lại sau 5 phút.")
    if outcome == "wrong":
        log_action("auth.parent_gate_failed", actor=session.user, request=request, target=session)
        raise ValidationError({"pin": ["Mã PIN không đúng."]})

    tokens = session_service.rotate_refresh_token(raw_refresh, request)
    close_child_mode(session.pk)
    log_action("child_session.end", actor=session.user, request=request, target=session)
    return tokens


@transaction.atomic
def _check_pin_locked(user_id, pin: str) -> str:
    """Return 'ok' | 'wrong' | 'locked'; counters are committed in every case."""
    user = User.objects.select_for_update().get(pk=user_id)
    now = timezone.now()
    if user.pin_locked_until and user.pin_locked_until > now:
        return "locked"
    if not user.parent_pin_hash:
        return "wrong"
    if check_password(pin or "", user.parent_pin_hash):
        if user.pin_failed_count or user.pin_locked_until:
            user.pin_failed_count = 0
            user.pin_locked_until = None
            user.save(update_fields=["pin_failed_count", "pin_locked_until", "updated_at"])
        return "ok"
    user.pin_failed_count += 1
    if user.pin_failed_count >= settings.PARENT_PIN_MAX_FAILURES:
        user.pin_failed_count = 0
        user.pin_locked_until = now + timedelta(minutes=settings.PARENT_PIN_LOCK_MINUTES)
    user.save(update_fields=["pin_failed_count", "pin_locked_until", "updated_at"])
    return "wrong"


# ---------------------------------------------------------------------------------------
# Data export
# ---------------------------------------------------------------------------------------
def export_children(user: User) -> list:
    rows = []
    for child in ChildProfile.objects.filter(parent=user).prefetch_related("goals__category"):
        rows.append(
            {
                "id": str(child.pk),
                "display_name": child.display_name,
                "birth_month": child.birth_month,
                "age_group": child.age_group,
                "avatar_key": child.avatar_key,
                "daily_minutes_limit": child.daily_minutes_limit,
                "status": child.status,
                "created_at": child.created_at,
                "deleted_at": child.deleted_at,
                "goals": [g.category.code for g in child.goals.all()],
            }
        )
    return rows
