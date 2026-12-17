from django.db.models import Count, Q
from django.http import Http404
from django.shortcuts import get_object_or_404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.children.models import AGE_GROUP_MONTHS
from apps.children.selectors import children_of
from apps.core.permissions import IsParent
from apps.games.selectors import published_games
from apps.learning import presenters
from apps.learning.selectors import published_lessons
from apps.learning.views import ChildAreaView

from . import reports, services
from . import serializers as s
from .models import (
    Assignment,
    Classroom,
    ClassroomInvitation,
    ClassroomMember,
    MemberStatus,
    PermissionStatus,
    TeacherChildPermission,
)
from .permissions import IsVerifiedTeacher

_ANY = OpenApiTypes.OBJECT


# --------------------------------------------------------------------------------------
# Teacher
# --------------------------------------------------------------------------------------
class TeacherView(APIView):
    permission_classes = [IsVerifiedTeacher]

    def classrooms(self):
        return Classroom.objects.filter(teacher=self.request.user).annotate(
            active_members=Count("members", filter=Q(members__status=MemberStatus.ACTIVE))
        )

    def classroom(self, classroom_id) -> Classroom:
        return get_object_or_404(self.classrooms(), pk=classroom_id)


class ClassroomListView(TeacherView):
    @extend_schema(
        tags=["teacher"], responses=s.ClassroomSerializer(many=True), summary="Lớp của tôi"
    )
    def get(self, request):
        return Response(s.ClassroomSerializer(self.classrooms(), many=True).data)

    @extend_schema(
        tags=["teacher"],
        request=s.ClassroomWriteSerializer,
        responses={201: s.ClassroomSerializer},
        summary="Tạo lớp",
    )
    def post(self, request):
        serializer = s.ClassroomWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        classroom = services.create_classroom(request.user, serializer.validated_data)
        return Response(
            s.ClassroomSerializer(self.classroom(classroom.pk)).data, status=status.HTTP_201_CREATED
        )


class ClassroomDetailView(TeacherView):
    @extend_schema(tags=["teacher"], responses=s.ClassroomSerializer, summary="Chi tiết lớp")
    def get(self, request, classroom_id):
        return Response(s.ClassroomSerializer(self.classroom(classroom_id)).data)

    @extend_schema(
        tags=["teacher"],
        request=s.ClassroomWriteSerializer,
        responses=s.ClassroomSerializer,
        summary="Sửa lớp",
    )
    def patch(self, request, classroom_id):
        classroom = self.classroom(classroom_id)
        serializer = s.ClassroomWriteSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        services.update_classroom(classroom, serializer.validated_data)
        return Response(s.ClassroomSerializer(self.classroom(classroom_id)).data)

    @extend_schema(tags=["teacher"], responses={204: None}, summary="Lưu trữ lớp")
    def delete(self, request, classroom_id):
        services.archive_classroom(self.classroom(classroom_id))
        return Response(status=status.HTTP_204_NO_CONTENT)


class JoinCodeRotateView(TeacherView):
    @extend_schema(
        tags=["teacher"],
        request=s.JoinCodeSerializer,
        responses=s.ClassroomSerializer,
        summary="Tạo mã lớp mới (và bật/tắt mã)",
    )
    def post(self, request, classroom_id):
        serializer = s.JoinCodeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        services.rotate_join_code(
            self.classroom(classroom_id), serializer.validated_data.get("enabled")
        )
        return Response(s.ClassroomSerializer(self.classroom(classroom_id)).data)


class InvitationListView(TeacherView):
    @extend_schema(
        tags=["teacher"], responses=s.InvitationSerializer(many=True), summary="Lời mời của lớp"
    )
    def get(self, request, classroom_id):
        services.expire_invitations()
        invitations = self.classroom(classroom_id).invitations.all()
        return Response(s.InvitationSerializer(invitations, many=True).data)

    @extend_schema(
        tags=["teacher"],
        request=s.InvitationCreateSerializer,
        responses={201: s.InvitationSerializer},
        summary="Mời phụ huynh qua email",
    )
    def post(self, request, classroom_id):
        serializer = s.InvitationCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        invitation = services.invite_parent(
            self.classroom(classroom_id), request=request, **serializer.validated_data
        )
        return Response(s.InvitationSerializer(invitation).data, status=status.HTTP_201_CREATED)


class InvitationCancelView(TeacherView):
    @extend_schema(
        tags=["teacher"], request=None, responses=s.InvitationSerializer, summary="Hủy lời mời"
    )
    def post(self, request, invitation_id):
        invitation = get_object_or_404(
            ClassroomInvitation, pk=invitation_id, classroom__teacher=request.user
        )
        return Response(s.InvitationSerializer(services.cancel_invitation(invitation)).data)


def _member_data(member: ClassroomMember) -> dict:
    permission = member.permission
    return {
        "id": str(member.pk),
        "child_id": str(member.child_id),
        "display_name": member.display_name_in_class,
        "age_group": member.child.effective_age_group,
        "joined_at": member.joined_at,
        "scopes": {key: getattr(permission, key) for key in services.SCOPES},
    }


class MemberListView(TeacherView):
    @extend_schema(
        tags=["teacher"], responses=_ANY, summary="Trẻ trong lớp (đã được phụ huynh cho phép)"
    )
    def get(self, request, classroom_id):
        members = (
            self.classroom(classroom_id)
            .members.filter(
                status=MemberStatus.ACTIVE,
                permission__status=PermissionStatus.APPROVED,
                child__deleted_at__isnull=True,
            )
            .select_related("child", "permission")
        )
        return Response([_member_data(m) for m in members])


class MemberDetailView(TeacherView):
    @extend_schema(tags=["teacher"], responses={204: None}, summary="Gỡ trẻ khỏi lớp")
    def delete(self, request, classroom_id, member_id):
        member = get_object_or_404(
            ClassroomMember, pk=member_id, classroom=self.classroom(classroom_id)
        )
        services.remove_member(member)
        return Response(status=status.HTTP_204_NO_CONTENT)


class AssignmentListView(TeacherView):
    @extend_schema(
        tags=["teacher"], responses=s.AssignmentSerializer(many=True), summary="Bài đã giao"
    )
    def get(self, request, classroom_id):
        qs = (
            self.classroom(classroom_id)
            .assignments.select_related("lesson", "game")
            .prefetch_related("targets")
        )
        return Response(s.AssignmentSerializer(qs, many=True).data)

    @extend_schema(
        tags=["teacher"],
        request=s.AssignmentWriteSerializer,
        responses={201: s.AssignmentSerializer},
        summary="Giao bài cho cả lớp hoặc một số trẻ",
    )
    def post(self, request, classroom_id):
        serializer = s.AssignmentWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        assignment = services.create_assignment(
            self.classroom(classroom_id), request.user, serializer.validated_data, request
        )
        return Response(s.AssignmentSerializer(assignment).data, status=status.HTTP_201_CREATED)


class AssignmentDetailView(TeacherView):
    def assignment(self, assignment_id) -> Assignment:
        return get_object_or_404(
            Assignment.objects.select_related("classroom", "lesson", "game"),
            pk=assignment_id,
            classroom__teacher=self.request.user,
        )

    @extend_schema(
        tags=["teacher"],
        request=s.AssignmentUpdateSerializer,
        responses=s.AssignmentSerializer,
        summary="Sửa / đóng bài giao",
    )
    def patch(self, request, assignment_id):
        serializer = s.AssignmentUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        assignment = services.update_assignment(
            self.assignment(assignment_id), serializer.validated_data
        )
        return Response(s.AssignmentSerializer(assignment).data)

    @extend_schema(tags=["teacher"], responses={204: None}, summary="Đóng bài giao")
    def delete(self, request, assignment_id):
        services.update_assignment(self.assignment(assignment_id), {"status": "closed"})
        return Response(status=status.HTTP_204_NO_CONTENT)


class AssignmentResultsView(AssignmentDetailView):
    @extend_schema(tags=["teacher"], responses=_ANY, summary="Kết quả bài giao theo trẻ")
    def get(self, request, assignment_id):
        return Response(reports.assignment_results(self.assignment(assignment_id)))


class ClassroomReportView(TeacherView):
    @extend_schema(tags=["teacher"], responses=_ANY, summary="Báo cáo lớp (tổng hợp)")
    def get(self, request, classroom_id):
        return Response(reports.classroom_report(self.classroom(classroom_id)))


MAX_CONTENT_RESULTS = 100
_CONTENT_FILTERS = [
    OpenApiParameter("type", str, enum=["lesson", "game"]),
    OpenApiParameter("category", str, description="Mã lĩnh vực"),
    OpenApiParameter("age_group", str, enum=["3-4", "4-5", "5-6"]),
    OpenApiParameter("search", str, description="Tìm trong tiêu đề"),
]


def _content_queryset(kind: str, params):
    age_group = params.get("age_group")
    lo, hi = AGE_GROUP_MONTHS.get(age_group, (0, 10_000))
    qs = published_lessons(lo, hi) if kind == "lesson" else published_games(lo, hi)
    if params.get("category"):
        qs = qs.filter(skill__category__code=params["category"])
    if params.get("search"):
        qs = qs.filter(title__icontains=params["search"].strip()[:80])
    return qs.order_by("skill__category__sort_order", "title")


class TeacherContentListView(TeacherView):
    """Published lessons and games a teacher can assign (S-66). Not in doc 10: see README."""

    @extend_schema(
        tags=["teacher"],
        parameters=_CONTENT_FILTERS,
        responses=_ANY,
        operation_id="teacher_content_list",
        summary="Bài học và trò chơi đã xuất bản để giao cho lớp",
    )
    def get(self, request):
        kind = request.query_params.get("type")
        kinds = [kind] if kind in ("lesson", "game") else ["lesson", "game"]
        items = []
        for k in kinds:
            card = presenters.lesson_card if k == "lesson" else presenters.game_card
            for obj in _content_queryset(k, request.query_params)[:MAX_CONTENT_RESULTS]:
                items.append({**card(obj), "category": obj.skill.category.code})
        cover_ids = [i["cover_image_id"] for i in items]
        return Response({"items": items, "media": presenters.media_map(cover_ids)})


class TeacherContentDetailView(TeacherView):
    @extend_schema(
        tags=["teacher"],
        responses=_ANY,
        operation_id="teacher_content_detail",
        summary="Xem trước một bài học / trò chơi trước khi giao",
    )
    def get(self, request, kind, content_id):
        if kind not in ("lesson", "game"):
            raise Http404
        if kind == "lesson":
            lesson = get_object_or_404(
                _content_queryset("lesson", {}).prefetch_related("contents__skill"),
                pk=content_id,
            )
            return Response(presenters.lesson_detail(lesson))
        game = get_object_or_404(_content_queryset("game", {}), pk=content_id)
        return Response(presenters.game_detail(game))


# --------------------------------------------------------------------------------------
# Parent
# --------------------------------------------------------------------------------------
def _classroom_preview(classroom: Classroom) -> dict:
    profile = getattr(classroom.teacher, "teacher_profile", None)
    return {
        "classroom": {"id": str(classroom.pk), "name": classroom.name},
        "teacher_name": classroom.teacher.full_name,
        "school_name": profile.school_name if profile else "",
    }


def _invitation_data(invitation: ClassroomInvitation) -> dict:
    return {
        "id": str(invitation.pk),
        **_classroom_preview(invitation.classroom),
        "child_hint": invitation.child_hint,
        "expires_at": invitation.expires_at,
    }


def _owned_child(request, child_id):
    return get_object_or_404(children_of(request.user), pk=child_id)


class ParentInvitationListView(APIView):
    permission_classes = [IsParent]

    @extend_schema(
        tags=["parent-teacher"],
        parameters=[OpenApiParameter("token", str, description="Mã trong link email (tùy chọn)")],
        responses=_ANY,
        summary="Lời mời kết nối đang chờ",
    )
    def get(self, request):
        token = request.query_params.get("token")
        if token:
            invitation = services.invitation_by_token(request.user, token)
            return Response([_invitation_data(invitation)] if invitation else [])
        return Response(
            [_invitation_data(i) for i in services.pending_invitations_for(request.user)]
        )


class ParentInvitationAcceptView(APIView):
    permission_classes = [IsParent]

    @extend_schema(
        tags=["parent-teacher"],
        request=s.ConnectSerializer,
        responses={201: _ANY},
        summary="Chấp nhận: chọn trẻ và phạm vi chia sẻ",
    )
    def post(self, request, invitation_id):
        invitation = get_object_or_404(
            services.pending_invitations_for(request.user), pk=invitation_id
        )
        serializer = s.ConnectSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        member = services.accept_invitation(
            request.user,
            invitation,
            _owned_child(request, data["child_id"]),
            data["scopes"],
            data.get("display_name_in_class", ""),
            request=request,
        )
        return Response(
            {"permission_id": str(member.permission_id)}, status=status.HTTP_201_CREATED
        )


class ParentInvitationRejectView(APIView):
    permission_classes = [IsParent]

    @extend_schema(
        tags=["parent-teacher"], request=None, responses={204: None}, summary="Từ chối lời mời"
    )
    def post(self, request, invitation_id):
        invitation = get_object_or_404(
            services.pending_invitations_for(request.user), pk=invitation_id
        )
        services.reject_invitation(invitation)
        return Response(status=status.HTTP_204_NO_CONTENT)


class ParentJoinView(APIView):
    permission_classes = [IsParent]
    throttle_scope = "join_code"

    def get_throttles(self):
        from apps.core.throttling import ScopedThrottle

        return [*super().get_throttles(), ScopedThrottle()]

    @extend_schema(
        tags=["parent-teacher"],
        request=s.JoinSerializer,
        responses=_ANY,
        summary="Nhập mã lớp: xem trước lớp và giáo viên",
    )
    def post(self, request):
        serializer = s.JoinSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(
            _classroom_preview(services.classroom_by_code(serializer.validated_data["code"]))
        )


class ParentJoinConfirmView(ParentJoinView):
    @extend_schema(
        tags=["parent-teacher"],
        request=s.JoinConfirmSerializer,
        responses={201: _ANY},
        summary="Xác nhận vào lớp bằng mã: chọn trẻ và phạm vi",
    )
    def post(self, request):
        serializer = s.JoinConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        member = services.connect(
            request.user,
            services.classroom_by_code(data["code"]),
            _owned_child(request, data["child_id"]),
            data["scopes"],
            data.get("display_name_in_class", ""),
            request=request,
        )
        return Response(
            {"permission_id": str(member.permission_id)}, status=status.HTTP_201_CREATED
        )


def _parent_permissions(request):
    return (
        TeacherChildPermission.objects.filter(
            child__parent=request.user,
            child__deleted_at__isnull=True,
            status=PermissionStatus.APPROVED,
        )
        .select_related("teacher__teacher_profile")
        .prefetch_related("memberships__classroom")
    )


class ParentPermissionListView(APIView):
    permission_classes = [IsParent]

    @extend_schema(
        tags=["parent-teacher"],
        parameters=[OpenApiParameter("child_id", OpenApiTypes.UUID)],
        responses=s.PermissionSerializer(many=True),
        summary="Giáo viên đang có quyền, theo trẻ",
    )
    def get(self, request):
        qs = _parent_permissions(request)
        if request.query_params.get("child_id"):
            qs = qs.filter(child_id=_owned_child(request, request.query_params["child_id"]).pk)
        return Response(s.PermissionSerializer(qs, many=True).data)


class ParentPermissionDetailView(APIView):
    permission_classes = [IsParent]

    @extend_schema(
        tags=["parent-teacher"],
        request=s.ScopesUpdateSerializer,
        responses=s.PermissionSerializer,
        summary="Đổi phạm vi chia sẻ",
    )
    def patch(self, request, permission_id):
        permission = get_object_or_404(_parent_permissions(request), pk=permission_id)
        serializer = s.ScopesUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        services.update_scopes(permission, serializer.validated_data, request=request)
        return Response(s.PermissionSerializer(permission).data)


class ParentPermissionRevokeView(APIView):
    permission_classes = [IsParent]

    @extend_schema(
        tags=["parent-teacher"], request=None, responses={204: None}, summary="Thu hồi quyền ngay"
    )
    def post(self, request, permission_id):
        permission = get_object_or_404(_parent_permissions(request), pk=permission_id)
        services.revoke_permissions(
            TeacherChildPermission.objects.filter(pk=permission.pk),
            reason="parent_revoked",
            actor=request.user,
            request=request,
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


# --------------------------------------------------------------------------------------
# Child area
# --------------------------------------------------------------------------------------
class ChildAssignmentListView(ChildAreaView):
    @extend_schema(tags=["child-area"], responses=_ANY, summary="Bài được giao chưa hoàn thành")
    def get(self, request):
        from apps.progress.models import LearningResult, ResultStatus

        child = request.user.child
        lo, hi = child.content_age_range()
        done = LearningResult.objects.filter(
            child=child, status=ResultStatus.COMPLETED, assignment__isnull=False
        ).values("assignment_id")
        items = []
        for assignment in services.assignments_for_child(child).exclude(pk__in=done):
            target = assignment.target
            # Content the child cannot open (unpublished, other age group) is not listed.
            if target.status != "published" or not (
                target.min_age_months <= hi and target.max_age_months >= lo
            ):
                continue
            items.append(
                {
                    "id": str(assignment.pk),
                    "type": "lesson" if assignment.lesson_id else "game",
                    "target_id": str(target.pk),
                    "title": target.title,
                    "due_date": assignment.due_date,
                }
            )
        return Response(items)
