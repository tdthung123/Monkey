"""Editorial workflow for children's content: draft -> in_review -> published -> archived.

Only published content is ever shown to children (BR-08). Publishing re-validates every
activity config and checks every referenced media file, and the reviewer must be a
different person from the author (four-eyes rule, doc 10 #91).
"""

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from apps.core.audit import log_action

from .interactions import iter_media_refs, validate_config
from .models import ContentStatus, MediaAsset


def check_media_references(config: dict, *, where: str = "config") -> None:
    refs = list(iter_media_refs(config))
    if not refs:
        return
    found = {
        str(pk): kind
        for pk, kind in MediaAsset.objects.filter(pk__in={r[0] for r in refs}).values_list(
            "pk", "kind"
        )
    }
    errors = []
    for media_id, expected in sorted(set(refs)):
        if media_id not in found:
            errors.append(f"Media {media_id} không tồn tại.")
        elif found[media_id] != expected:
            errors.append(f"Media {media_id} phải là {expected}.")
    if errors:
        raise ValidationError({where: errors})


def validate_activity(interaction_type: str, config: dict, *, where: str = "config") -> None:
    try:
        validate_config(interaction_type, config)
    except ValidationError as exc:
        raise ValidationError({where: exc.message_dict.get("config", exc.messages)}) from exc
    check_media_references(config, where=where)


def curriculum_errors(skill) -> list[str]:
    """Content may only be reviewed or published for a skill that cites at least one
    item of an in-force official curriculum (sourced knowledge only)."""
    from .models import CITABLE_SOURCE_STATUSES

    if skill.curriculum_items.filter(source__status__in=CITABLE_SOURCE_STATUSES).exists():
        return []
    return [
        f"Kỹ năng “{skill.name}” chưa gắn mục nào của Chương trình giáo dục mầm non "
        "đang có hiệu lực."
    ]


def _readiness_errors(obj) -> list[str]:
    """Content-type specific checks before an item can be reviewed or published."""
    return curriculum_errors(obj.skill) + _content_errors(obj)


def _content_errors(obj) -> list[str]:
    from apps.games.models import Game
    from apps.games.services import game_readiness_errors

    from .models import HomeActivity, Lesson

    if isinstance(obj, Lesson):
        contents = list(obj.contents.all())
        errors = [] if contents else ["Bài học cần ít nhất một hoạt động."]
        for content in contents:
            try:
                validate_activity(content.interaction_type, content.config)
            except ValidationError as exc:
                errors += [f"Hoạt động {content.position}: {m}" for m in exc.messages]
        return errors
    if isinstance(obj, Game):
        return game_readiness_errors(obj)
    if isinstance(obj, HomeActivity):
        errors = []
        if not obj.steps or not all(isinstance(s, str) and s.strip() for s in obj.steps):
            errors.append("Cần ít nhất một bước thực hiện (danh sách chuỗi).")
        if not isinstance(obj.materials, list):
            errors.append("materials phải là danh sách.")
        return errors
    return []


def _require(obj, allowed: set, action: str):
    if obj.status not in allowed:
        raise ValidationError(
            {"status": [f"Không thể {action} nội dung ở trạng thái {obj.status}."]}
        )


@transaction.atomic
def submit_for_review(obj, user, request=None):
    _require(obj, {ContentStatus.DRAFT}, "gửi duyệt")
    errors = _readiness_errors(obj)
    if errors:
        raise ValidationError({"content": errors})
    obj.status = ContentStatus.IN_REVIEW
    obj.save(update_fields=["status", "updated_at"])
    log_action("content.submit_review", actor=user, request=request, target=obj)
    return obj


@transaction.atomic
def publish(obj, reviewer, request=None):
    _require(obj, {ContentStatus.IN_REVIEW}, "xuất bản")
    if obj.created_by_id is not None and obj.created_by_id == reviewer.pk:
        raise ValidationError({"reviewed_by": ["Người duyệt phải khác người soạn nội dung."]})
    errors = _readiness_errors(obj)
    if errors:
        raise ValidationError({"content": errors})
    obj.status = ContentStatus.PUBLISHED
    obj.reviewed_by = reviewer
    obj.published_at = timezone.now()
    obj.save(update_fields=["status", "reviewed_by", "published_at", "updated_at"])
    log_action("content.publish", actor=reviewer, request=request, target=obj)
    return obj


@transaction.atomic
def reject(obj, reviewer, request=None):
    _require(obj, {ContentStatus.IN_REVIEW}, "trả lại")
    obj.status = ContentStatus.DRAFT
    obj.save(update_fields=["status", "updated_at"])
    log_action("content.reject", actor=reviewer, request=request, target=obj)
    return obj


@transaction.atomic
def archive(obj, user, request=None):
    _require(
        obj, {ContentStatus.DRAFT, ContentStatus.IN_REVIEW, ContentStatus.PUBLISHED}, "lưu trữ"
    )
    obj.status = ContentStatus.ARCHIVED
    obj.save(update_fields=["status", "updated_at"])
    log_action("content.archive", actor=user, request=request, target=obj)
    return obj
