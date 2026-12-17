"""Admin API (doc 10, 10.10). Every view checks the admin role and an internal group
(FR-ADM-10); sensitive reads and every change are written to the audit log."""

import hashlib
from datetime import timedelta

from django.db import transaction
from django.db.models import Count, ProtectedError, Q, RestrictedError
from django.db.models.functions import TruncDate
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics, status
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import DataRequest, Role, User
from apps.accounts.services import data_requests as data_request_service
from apps.accounts.services.sessions import revoke_all_sessions
from apps.children.models import ChildProfile
from apps.core.audit import log_action
from apps.core.exceptions import ConflictError
from apps.core.models import AuditLog
from apps.emotions.models import Emotion, EmotionActivity
from apps.games.models import Game, GameLevel
from apps.learning import services as workflow
from apps.learning.interactions import collect_media_ids
from apps.learning.media import store_media
from apps.learning.models import (
    ContentStatus,
    HomeActivity,
    LearningCategory,
    Lesson,
    LessonContent,
    MediaAsset,
    Skill,
)
from apps.notifications.models import NotificationKind
from apps.notifications.services import notify
from apps.progress.models import LearningResult
from apps.teachers.models import TeacherProfile, VerificationStatus

from . import serializers as s
from .groups import EDITOR, REVIEWER, SUPER, SUPPORT
from .permissions import InAdminGroups

_ANY = OpenApiTypes.OBJECT
READ = ("GET", "HEAD", "OPTIONS")


def _by_method(read: tuple, write: tuple) -> dict:
    return {
        **dict.fromkeys(READ, read),
        **dict.fromkeys(("POST", "PUT", "PATCH", "DELETE"), write),
    }


class AdminView(APIView):
    permission_classes = [InAdminGroups]


class AdminGeneric:
    permission_classes = [InAdminGroups]


# --------------------------------------------------------------------------------------
# Dashboard, users, teachers, children
# --------------------------------------------------------------------------------------
class DashboardView(AdminView):
    admin_groups = (SUPPORT, EDITOR, REVIEWER)

    @extend_schema(tags=["admin"], responses=_ANY, summary="Chỉ số tổng quan")
    def get(self, request):
        week = timezone.now() - timedelta(days=7)
        users = User.objects.filter(deleted_at__isnull=True)
        content = {
            "lessons": Lesson.objects.filter(status=ContentStatus.PUBLISHED, is_demo=False).count(),
            "games": Game.objects.filter(status=ContentStatus.PUBLISHED, is_demo=False).count(),
            "home_activities": HomeActivity.objects.filter(
                status=ContentStatus.PUBLISHED, is_demo=False
            ).count(),
            "in_review": Lesson.objects.filter(status=ContentStatus.IN_REVIEW).count()
            + Game.objects.filter(status=ContentStatus.IN_REVIEW).count()
            + HomeActivity.objects.filter(status=ContentStatus.IN_REVIEW).count(),
        }
        return Response(
            {
                "users": {role: users.filter(role=role).count() for role in Role.values},
                "children": ChildProfile.objects.filter(deleted_at__isnull=True).count(),
                "results_last_7_days": LearningResult.objects.filter(
                    completed_at__gte=week
                ).count(),
                "teachers_pending_verification": TeacherProfile.objects.filter(
                    verification_status=VerificationStatus.PENDING
                ).count(),
                "open_data_requests": DataRequest.objects.filter(
                    status__in=["pending", "processing"]
                ).count(),
                "content": content,
            }
        )


class UserListView(AdminGeneric, generics.ListAPIView):
    admin_groups = (SUPPORT,)
    serializer_class = s.UserAdminSerializer

    @extend_schema(
        tags=["admin"],
        parameters=[
            OpenApiParameter("role", str, enum=list(Role.values)),
            OpenApiParameter("is_active", OpenApiTypes.BOOL),
            OpenApiParameter("verification", str, enum=list(VerificationStatus.values)),
            OpenApiParameter("search", str),
        ],
        summary="Tìm tài khoản",
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    def get_queryset(self):
        qs = User.objects.select_related("teacher_profile").prefetch_related("groups")
        params = self.request.query_params
        if params.get("role") in Role.values:
            qs = qs.filter(role=params["role"])
        if params.get("is_active") in ("true", "false"):
            qs = qs.filter(is_active=params["is_active"] == "true")
        if params.get("verification") in VerificationStatus.values:
            qs = qs.filter(
                role=Role.TEACHER, teacher_profile__verification_status=params["verification"]
            )
        if params.get("search"):
            term = params["search"].strip()
            qs = qs.filter(Q(email__icontains=term) | Q(full_name__icontains=term))
        return qs.order_by("-created_at")


class UserDetailView(AdminView):
    admin_groups = (SUPPORT,)

    def user(self, user_id):
        return get_object_or_404(
            User.objects.select_related("teacher_profile").prefetch_related("groups"), pk=user_id
        )

    @extend_schema(tags=["admin"], responses=s.UserAdminSerializer, summary="Chi tiết tài khoản")
    def get(self, request, user_id):
        return Response(s.UserAdminSerializer(self.user(user_id)).data)

    @extend_schema(
        tags=["admin"],
        request=s.UserLockSerializer,
        responses=s.UserAdminSerializer,
        summary="Khóa / mở khóa tài khoản",
    )
    @transaction.atomic
    def patch(self, request, user_id):
        user = self.user(user_id)
        serializer = s.UserLockSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        active, reason = serializer.validated_data["is_active"], serializer.validated_data["reason"]
        if user.pk == request.user.pk:
            raise ConflictError("Không thể tự khóa tài khoản của mình.")
        if (
            SUPER in {g.name for g in user.groups.all()}
            and SUPER not in {g.name for g in request.user.groups.all()}
            and not request.user.is_superuser
        ):
            raise ConflictError("Chỉ Super Admin mới khóa được Super Admin.")
        user.is_active = active
        user.save(update_fields=["is_active", "updated_at"])
        if not active:
            revoke_all_sessions(user, reason="admin_lock")
        log_action(
            "admin.user_unlock" if active else "admin.user_lock",
            actor=request.user,
            request=request,
            target=user,
            metadata={"reason": reason},
        )
        return Response(s.UserAdminSerializer(user).data)


class TeacherDecisionView(AdminView):
    admin_groups = (SUPPORT,)
    decision = ""

    @extend_schema(tags=["admin"], request=None, responses=s.UserAdminSerializer)
    def post(self, request, user_id):
        profile = get_object_or_404(TeacherProfile.objects.select_related("user"), user_id=user_id)
        verified = self.decision == "verify"
        profile.verification_status = (
            VerificationStatus.VERIFIED if verified else VerificationStatus.REJECTED
        )
        profile.verified_by = request.user
        profile.verified_at = timezone.now()
        profile.save(
            update_fields=["verification_status", "verified_by", "verified_at", "updated_at"],
        )
        log_action(
            f"admin.teacher_{self.decision}",
            actor=request.user,
            request=request,
            target=profile.user,
        )
        notify(
            profile.user,
            NotificationKind.TEACHER_VERIFIED if verified else NotificationKind.TEACHER_REJECTED,
            "Tài khoản giáo viên đã được xác minh"
            if verified
            else "Tài khoản giáo viên chưa được xác minh",
            "" if verified else "Vui lòng liên hệ bộ phận hỗ trợ để bổ sung thông tin.",
        )
        return Response(s.UserAdminSerializer(profile.user).data)


class ChildListView(AdminView):
    admin_groups = (SUPPORT,)

    @extend_schema(
        tags=["admin"],
        parameters=[OpenApiParameter("status", str), OpenApiParameter("id", OpenApiTypes.UUID)],
        responses=_ANY,
        summary="Hồ sơ trẻ ở mức tối thiểu (id, nhóm tuổi, trạng thái)",
    )
    def get(self, request):
        from apps.core.pagination import StandardPagination

        qs = ChildProfile.objects.order_by("-created_at")
        if request.query_params.get("status"):
            qs = qs.filter(status=request.query_params["status"])
        if request.query_params.get("id"):
            qs = qs.filter(pk=request.query_params["id"])
        paginator = StandardPagination()
        page = paginator.paginate_queryset(qs, request, view=self)
        return paginator.get_paginated_response(
            [
                {
                    "id": str(c.pk),
                    "age_group": c.effective_age_group,
                    "status": c.status,
                    "is_demo": c.is_demo,
                    "deleted": c.deleted_at is not None,
                }
                for c in page
            ]
        )


class ChildAccessView(AdminView):
    """Break-glass: details of one child, Super Admin only, with a written reason."""

    admin_groups = ()

    @extend_schema(
        tags=["admin"],
        request=s.ChildAccessSerializer,
        responses=_ANY,
        summary="Xem chi tiết hồ sơ trẻ (bắt buộc lý do, ghi nhật ký)",
    )
    def post(self, request, child_id):
        child = get_object_or_404(ChildProfile.objects.select_related("parent"), pk=child_id)
        serializer = s.ChildAccessSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        log_action(
            "admin.view_child",
            actor=request.user,
            request=request,
            target=child,
            child_id=child.pk,
            metadata={"reason": serializer.validated_data["reason"]},
        )
        return Response(
            {
                "id": str(child.pk),
                "display_name": child.display_name,
                "age_group": child.effective_age_group,
                "status": child.status,
                "parent": {"id": str(child.parent_id), "email": child.parent.email},
                "created_at": child.created_at,
                "results": LearningResult.objects.filter(child=child).count(),
                "teacher_permissions": child.teacher_permissions.filter(status="approved").count(),
            }
        )


# --------------------------------------------------------------------------------------
# Content
# --------------------------------------------------------------------------------------
CONTENT_READ = (EDITOR, REVIEWER)
CONTENT_WRITE = (EDITOR,)


def mark_edited(obj) -> None:
    """Editing approved content sends it back to review (BR-08): it leaves the child area
    until a reviewer approves the new version. Archived content is read-only."""
    target = obj
    if target.status == ContentStatus.ARCHIVED:
        raise ConflictError("Nội dung đã lưu trữ, không sửa được.")
    if target.status in (ContentStatus.PUBLISHED, ContentStatus.IN_REVIEW):
        fields = ["status", "published_at", "reviewed_by"]
        target.status = ContentStatus.DRAFT
        target.published_at = None
        target.reviewed_by = None
        if hasattr(target, "version"):
            target.version += 1
            fields.append("version")
        target.save(update_fields=fields)


def _protected_delete(obj) -> Response:
    try:
        obj.delete()
    except (ProtectedError, RestrictedError) as exc:
        raise ConflictError("Đang được sử dụng ở nơi khác, không xóa được.") from exc
    return Response(status=status.HTTP_204_NO_CONTENT)


class CatalogueList(AdminGeneric, generics.ListCreateAPIView):
    admin_groups_by_method = _by_method(CONTENT_READ, CONTENT_WRITE)
    pagination_class = None


class CatalogueDetail(AdminGeneric, generics.RetrieveUpdateDestroyAPIView):
    admin_groups_by_method = _by_method(CONTENT_READ, CONTENT_WRITE)
    http_method_names = ["get", "patch", "delete"]

    def perform_destroy(self, instance):
        try:
            instance.delete()
        except (ProtectedError, RestrictedError) as exc:
            raise ConflictError("Đang được sử dụng ở nơi khác, không xóa được.") from exc


class CategoryListView(CatalogueList):
    queryset = LearningCategory.objects.all()
    serializer_class = s.CategorySerializer


class CategoryDetailView(CatalogueDetail):
    queryset = LearningCategory.objects.all()
    serializer_class = s.CategorySerializer


class SkillListView(CatalogueList):
    queryset = Skill.objects.select_related("category").prefetch_related("curriculum_items")
    serializer_class = s.SkillSerializer


class SkillDetailView(CatalogueDetail):
    queryset = Skill.objects.select_related("category").prefetch_related("curriculum_items")
    serializer_class = s.SkillSerializer


class PublishableList(AdminGeneric, generics.ListCreateAPIView):
    admin_groups_by_method = _by_method(CONTENT_READ, CONTENT_WRITE)

    def get_queryset(self):
        qs = super().get_queryset()
        params = self.request.query_params
        if params.get("status"):
            qs = qs.filter(status=params["status"])
        if params.get("skill"):
            qs = qs.filter(skill__code=params["skill"])
        if params.get("search"):
            qs = qs.filter(title__icontains=params["search"])
        return qs

    def perform_create(self, serializer):
        obj = serializer.save(created_by=self.request.user)
        log_action("content.create", actor=self.request.user, request=self.request, target=obj)


class PublishableDetail(AdminGeneric, generics.RetrieveUpdateDestroyAPIView):
    admin_groups_by_method = _by_method(CONTENT_READ, CONTENT_WRITE)
    http_method_names = ["get", "patch", "delete"]

    @transaction.atomic
    def perform_update(self, serializer):
        mark_edited(serializer.instance)
        obj = serializer.save()
        log_action("content.update", actor=self.request.user, request=self.request, target=obj)

    def perform_destroy(self, instance):
        if instance.status != ContentStatus.DRAFT:
            raise ConflictError("Chỉ xóa được bản nháp; nội dung khác hãy lưu trữ.")
        try:
            instance.delete()
        except (ProtectedError, RestrictedError) as exc:
            raise ConflictError("Đang được sử dụng ở nơi khác, không xóa được.") from exc


_CONTENT_PARAMS = [
    OpenApiParameter("status", str, enum=list(ContentStatus.values)),
    OpenApiParameter("skill", str),
    OpenApiParameter("search", str),
]


class LessonListView(PublishableList):
    queryset = (
        Lesson.objects.select_related("skill")
        .prefetch_related("contents__skill")
        .order_by("-created_at")
    )
    serializer_class = s.LessonSerializer

    @extend_schema(tags=["admin-content"], parameters=_CONTENT_PARAMS)
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)


class LessonDetailView(PublishableDetail):
    queryset = Lesson.objects.select_related("skill").prefetch_related("contents__skill")
    serializer_class = s.LessonSerializer


class GameListView(PublishableList):
    queryset = (
        Game.objects.select_related("skill").prefetch_related("levels").order_by("-created_at")
    )
    serializer_class = s.GameSerializer

    @extend_schema(tags=["admin-content"], parameters=_CONTENT_PARAMS)
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)


class GameDetailView(PublishableDetail):
    queryset = Game.objects.select_related("skill").prefetch_related("levels")
    serializer_class = s.GameSerializer


class HomeActivityListView(PublishableList):
    queryset = HomeActivity.objects.select_related("skill").order_by("-id")
    serializer_class = s.HomeActivitySerializer

    @extend_schema(tags=["admin-content"], parameters=_CONTENT_PARAMS)
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)


class HomeActivityDetailView(PublishableDetail):
    queryset = HomeActivity.objects.select_related("skill")
    serializer_class = s.HomeActivitySerializer


class _ChildRows(AdminGeneric):
    """Rows owned by a parent content item (lesson contents, game levels)."""

    admin_groups_by_method = _by_method(CONTENT_READ, CONTENT_WRITE)
    parent_model = None
    parent_kwarg = ""
    parent_field = ""

    def parent(self):
        return get_object_or_404(self.parent_model, pk=self.kwargs[self.parent_kwarg])

    def get_queryset(self):
        return self.queryset.filter(**{self.parent_field: self.kwargs[self.parent_kwarg]})

    def get_serializer_context(self):
        context = super().get_serializer_context()
        if self.parent_model is Game:
            context["game"] = self.parent()
        return context

    @transaction.atomic
    def perform_create(self, serializer):
        parent = self.parent()
        mark_edited(parent)
        serializer.save(**{self.parent_field: parent})

    @transaction.atomic
    def perform_update(self, serializer):
        mark_edited(self.parent())
        serializer.save()

    @transaction.atomic
    def perform_destroy(self, instance):
        mark_edited(self.parent())
        instance.delete()


class LessonContentListView(_ChildRows, generics.ListCreateAPIView):
    queryset = LessonContent.objects.select_related("skill").order_by("position")
    serializer_class = s.LessonContentSerializer
    parent_model, parent_kwarg, parent_field = Lesson, "lesson_id", "lesson"
    pagination_class = None


class LessonContentDetailView(_ChildRows, generics.RetrieveUpdateDestroyAPIView):
    queryset = LessonContent.objects.select_related("skill")
    serializer_class = s.LessonContentSerializer
    parent_model, parent_kwarg, parent_field = Lesson, "lesson_id", "lesson"
    http_method_names = ["get", "patch", "delete"]


class GameLevelListView(_ChildRows, generics.ListCreateAPIView):
    queryset = GameLevel.objects.order_by("level_number")
    serializer_class = s.GameLevelSerializer
    parent_model, parent_kwarg, parent_field = Game, "game_id", "game"
    pagination_class = None


class GameLevelDetailView(_ChildRows, generics.RetrieveUpdateDestroyAPIView):
    queryset = GameLevel.objects.all()
    serializer_class = s.GameLevelSerializer
    parent_model, parent_kwarg, parent_field = Game, "game_id", "game"
    http_method_names = ["get", "patch", "delete"]


class EmotionListView(AdminGeneric, generics.ListAPIView):
    admin_groups = CONTENT_READ
    queryset = Emotion.objects.all()
    serializer_class = s.EmotionSerializer
    pagination_class = None


class EmotionDetailView(AdminGeneric, generics.RetrieveUpdateAPIView):
    admin_groups_by_method = _by_method(CONTENT_READ, CONTENT_WRITE)
    queryset = Emotion.objects.all()
    serializer_class = s.EmotionSerializer
    http_method_names = ["get", "patch"]


class EmotionActivityListView(AdminGeneric, generics.ListCreateAPIView):
    admin_groups_by_method = _by_method(CONTENT_READ, CONTENT_WRITE)
    queryset = EmotionActivity.objects.select_related("emotion", "lesson")
    serializer_class = s.EmotionActivitySerializer
    pagination_class = None


class EmotionActivityDetailView(AdminGeneric, generics.RetrieveUpdateDestroyAPIView):
    admin_groups_by_method = _by_method(CONTENT_READ, CONTENT_WRITE)
    queryset = EmotionActivity.objects.select_related("emotion", "lesson")
    serializer_class = s.EmotionActivitySerializer
    lookup_field = "lesson_id"
    lookup_url_kwarg = "lesson_id"
    http_method_names = ["get", "patch", "delete"]


WORKFLOW_MODELS = {"lessons": Lesson, "games": Game, "home-activities": HomeActivity}
WORKFLOW_ACTIONS = {
    "submit-review": (workflow.submit_for_review, (EDITOR,)),
    "approve": (workflow.publish, (REVIEWER,)),
    "reject": (workflow.reject, (REVIEWER,)),
    "archive": (workflow.archive, (EDITOR, REVIEWER)),
}


class WorkflowView(AdminView):
    """submit-review (Editor) → approve / reject (Reviewer ≠ author) → archive."""

    def get_permissions(self):
        _, groups = WORKFLOW_ACTIONS.get(self.kwargs.get("action"), (None, ()))
        self.admin_groups = groups
        return super().get_permissions()

    @extend_schema(tags=["admin-content"], request=None, responses=_ANY, summary="Quy trình duyệt")
    def post(self, request, kind, object_id, action):
        model = WORKFLOW_MODELS.get(kind)
        if model is None or action not in WORKFLOW_ACTIONS:
            return Response(status=status.HTTP_404_NOT_FOUND)
        obj = get_object_or_404(model, pk=object_id)
        func, _ = WORKFLOW_ACTIONS[action]
        func(obj, request.user, request)
        obj.refresh_from_db()
        return Response({"id": str(obj.pk), "status": obj.status})


# --------------------------------------------------------------------------------------
# Media
# --------------------------------------------------------------------------------------
def media_usage(asset: MediaAsset) -> list[dict]:
    """Where a media file is used: direct FKs and references inside activity configs."""
    key = str(asset.pk)
    uses = []
    for lesson in Lesson.objects.filter(Q(cover_image=asset) | Q(instruction_audio=asset)):
        uses.append({"type": "lesson", "id": str(lesson.pk), "title": lesson.title})
    for game in Game.objects.filter(Q(cover_image=asset) | Q(instruction_audio=asset)):
        uses.append({"type": "game", "id": str(game.pk), "title": game.title})
    for content in LessonContent.objects.select_related("lesson"):
        if key in collect_media_ids(content.config) or content.prompt_audio_id == asset.pk:
            uses.append(
                {"type": "lesson", "id": str(content.lesson_id), "title": content.lesson.title},
            )
    for level in GameLevel.objects.select_related("game"):
        if key in collect_media_ids(level.config):
            uses.append({"type": "game", "id": str(level.game_id), "title": level.game.title})
    for activity in HomeActivity.objects.filter(image=asset):
        uses.append({"type": "home_activity", "id": str(activity.pk), "title": activity.title})
    for emotion in Emotion.objects.filter(Q(image=asset) | Q(audio=asset)):
        uses.append({"type": "emotion", "id": str(emotion.pk), "title": emotion.name})
    unique = {(u["type"], u["id"]): u for u in uses}
    return list(unique.values())


class MediaListView(AdminView):
    admin_groups_by_method = _by_method(CONTENT_READ, CONTENT_WRITE)
    parser_classes = [MultiPartParser]

    @extend_schema(
        tags=["admin-content"],
        parameters=[
            OpenApiParameter("kind", str, enum=["image", "audio"]),
            OpenApiParameter("search", str),
        ],
        responses=s.MediaSerializer(many=True),
        summary="Thư viện media",
    )
    def get(self, request):
        from apps.core.pagination import StandardPagination

        qs = MediaAsset.objects.order_by("-created_at")
        if request.query_params.get("kind"):
            qs = qs.filter(kind=request.query_params["kind"])
        if request.query_params.get("search"):
            term = request.query_params["search"]
            qs = qs.filter(Q(alt_text__icontains=term) | Q(license_note__icontains=term))
        paginator = StandardPagination()
        page = paginator.paginate_queryset(qs, request, view=self)
        return paginator.get_paginated_response(s.MediaSerializer(page, many=True).data)

    @extend_schema(
        tags=["admin-content"],
        request=s.MediaUploadSerializer,
        responses={201: s.MediaSerializer},
        summary="Tải lên media (kiểm tra định dạng thật, dung lượng, SVG an toàn)",
    )
    def post(self, request):
        serializer = s.MediaUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        upload = data["file"]
        if upload.size > 5 * 1024 * 1024:
            raise ConflictError("Tệp quá lớn.")
        raw = upload.read()
        reused = MediaAsset.objects.filter(checksum_sha256=hashlib.sha256(raw).hexdigest()).exists()
        asset = store_media(
            raw,
            kind=data["kind"],
            license_note=data["license_note"],
            alt_text=data.get("alt_text", ""),
            duration_ms=data.get("duration_ms"),
            uploaded_by=request.user,
        )
        if reused:
            # Same bytes already in the library: store_media returns the existing
            # asset unchanged, so tell the client instead of pretending it is new.
            return Response(
                {**s.MediaSerializer(asset).data, "reused": True}, status=status.HTTP_200_OK
            )
        log_action("media.upload", actor=request.user, request=request, target=asset)
        return Response(
            {**s.MediaSerializer(asset).data, "reused": False}, status=status.HTTP_201_CREATED
        )


class MediaDetailView(AdminView):
    admin_groups_by_method = _by_method(CONTENT_READ, CONTENT_WRITE)

    @extend_schema(
        tags=["admin-content"],
        responses=_ANY,
        summary="Chi tiết media và nơi đang dùng",
    )
    def get(self, request, media_id):
        asset = get_object_or_404(MediaAsset, pk=media_id)
        return Response({**s.MediaSerializer(asset).data, "used_by": media_usage(asset)})

    @extend_schema(tags=["admin-content"], responses={204: None}, summary="Xóa media chưa dùng")
    def delete(self, request, media_id):
        asset = get_object_or_404(MediaAsset, pk=media_id)
        if media_usage(asset):
            raise ConflictError("Media đang được dùng, không xóa được.")
        log_action("media.delete", actor=request.user, request=request, target=asset)
        storage_key = asset.storage_key
        response = _protected_delete(asset)
        from django.core.files.storage import default_storage

        transaction.on_commit(lambda: default_storage.delete(storage_key))
        return response


# --------------------------------------------------------------------------------------
# Privacy operations, audit log, usage
# --------------------------------------------------------------------------------------
class DataRequestListView(AdminView):
    admin_groups = ()

    @extend_schema(
        tags=["admin"],
        parameters=[OpenApiParameter("status", str)],
        responses=_ANY,
        summary="Yêu cầu xuất / xóa dữ liệu",
    )
    def get(self, request):
        qs = DataRequest.objects.order_by("due_at")
        if request.query_params.get("status"):
            qs = qs.filter(status=request.query_params["status"])
        return Response(
            list(
                qs.values(
                    "id",
                    "requested_by_id",
                    "request_type",
                    "status",
                    "created_at",
                    "due_at",
                    "completed_at",
                    "failure_reason",
                )[:200]
            )
        )


class DataRequestProcessView(AdminView):
    admin_groups = ()

    @extend_schema(tags=["admin"], request=None, responses=_ANY, summary="Xử lý ngay một yêu cầu")
    def post(self, request, request_id):
        data_request = get_object_or_404(DataRequest, pk=request_id)
        if data_request.status not in ("pending", "failed"):
            raise ConflictError("Yêu cầu không ở trạng thái chờ xử lý.")
        processed = data_request_service.process_request_by_id(data_request.pk)
        log_action("data_request.process", actor=request.user, request=request, target=data_request)
        data_request.refresh_from_db()
        return Response({"processed": processed, "status": data_request.status})


class AuditLogListView(AdminView):
    admin_groups = ()

    @extend_schema(
        tags=["admin"],
        parameters=[
            OpenApiParameter("actor", OpenApiTypes.UUID),
            OpenApiParameter("action", str),
            OpenApiParameter("child_id", OpenApiTypes.UUID),
            OpenApiParameter("from", OpenApiTypes.DATE),
            OpenApiParameter("to", OpenApiTypes.DATE),
        ],
        responses=_ANY,
        summary="Nhật ký hệ thống",
    )
    def get(self, request):
        from apps.core.pagination import StandardPagination

        params = request.query_params
        qs = AuditLog.objects.order_by("-created_at", "-id")
        if params.get("actor"):
            qs = qs.filter(actor_id=params["actor"])
        if params.get("action"):
            qs = qs.filter(action=params["action"])
        if params.get("child_id"):
            qs = qs.filter(child_id=params["child_id"])
        if params.get("from"):
            qs = qs.filter(created_at__date__gte=params["from"])
        if params.get("to"):
            qs = qs.filter(created_at__date__lte=params["to"])
        paginator = StandardPagination()
        page = paginator.paginate_queryset(qs, request, view=self)
        return paginator.get_paginated_response(
            [
                {
                    "id": row.pk,
                    "actor_id": str(row.actor_id) if row.actor_id else None,
                    "actor_role": row.actor_role,
                    "action": row.action,
                    "target_type": row.target_type,
                    "target_id": row.target_id,
                    "child_id": str(row.child_id) if row.child_id else None,
                    "request_id": row.request_id,
                    "metadata": row.metadata,
                    "created_at": row.created_at,
                }
                for row in page
            ]
        )


class UsageReportView(AdminView):
    admin_groups = ()

    @extend_schema(
        tags=["admin"],
        responses=_ANY,
        summary="Báo cáo sử dụng 30 ngày (tổng hợp, ẩn danh)",
    )
    def get(self, request):
        since = timezone.now() - timedelta(days=30)
        per_day = (
            LearningResult.objects.filter(completed_at__gte=since)
            .annotate(day=TruncDate("completed_at"))
            .values("day")
            .annotate(results=Count("id"), active_children=Count("child", distinct=True))
            .order_by("day")
        )
        signups = (
            User.objects.filter(created_at__gte=since)
            .annotate(day=TruncDate("created_at"))
            .values("day", "role")
            .annotate(count=Count("id"))
            .order_by("day")
        )
        return Response({"activity": list(per_day), "signups": list(signups)})
