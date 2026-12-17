from datetime import timedelta

from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.pagination import StandardPagination
from apps.learning.models import Skill
from apps.learning.views import ChildAreaView

from . import reports, services
from . import serializers as s
from .access import VIEW_DETAILS, VIEW_PROGRESS, viewable_child
from .models import GameSession, LearningResult

_ANY = OpenApiTypes.OBJECT
DEFAULT_RANGE_DAYS = 30


# --------------------------------------------------------------------------------------
# Child area
# --------------------------------------------------------------------------------------
def _session_data(session) -> dict:
    return s.GameSessionSerializer(
        {
            "id": session.pk,
            "game_id": session.game_id,
            "level_id": session.level_id,
            "status": session.status,
            "started_at": session.started_at,
            "ended_at": session.ended_at,
        }
    ).data


class ChildGameSessionCreateView(ChildAreaView):
    @extend_schema(
        tags=["child-area"],
        request=s.GameSessionCreateSerializer,
        responses={201: s.GameSessionSerializer},
        summary="Bắt đầu phiên chơi một cấp độ",
    )
    def post(self, request):
        serializer = s.GameSessionCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        session = services.start_game_session(
            request.user.child, data["game_id"], data["level_id"], data["client_meta"]
        )
        return Response(_session_data(session), status=status.HTTP_201_CREATED)


class ChildGameSessionDetailView(ChildAreaView):
    @extend_schema(
        tags=["child-area"],
        request=s.GameSessionUpdateSerializer,
        responses=s.GameSessionSerializer,
        summary="Đánh dấu bỏ dở phiên chơi",
    )
    def patch(self, request, session_id):
        s.GameSessionUpdateSerializer(data=request.data).is_valid(raise_exception=True)
        session = get_object_or_404(GameSession, pk=session_id, child=request.user.child)
        return Response(_session_data(services.abandon_game_session(session)))


class ChildAttemptView(ChildAreaView):
    @extend_schema(
        tags=["child-area"],
        request=s.AttemptSerializer,
        responses={201: s.AttemptResponseSerializer, 200: s.AttemptResponseSerializer},
        summary="Gửi kết quả một lượt học/chơi (idempotent theo client_attempt_id)",
    )
    def post(self, request):
        serializer = s.AttemptSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        child = request.user.child
        result, created = services.record_attempt(child, serializer.validated_data)
        if created and result.status == "completed":
            # FR-AI-07: re-analyse after each completed attempt, outside the request.
            from django.db import transaction

            from apps.recommendations.tasks import analyze_child

            transaction.on_commit(lambda: analyze_child.delay(str(child.pk)))
        sticker = services.sticker_for(result)
        participation_only = not any(i.get("assessable", True) for i in result.item_details)
        body = {
            "result_id": result.pk,
            "status": result.status,
            "participation_only": participation_only,
            "total_items": result.total_items,
            "correct_items": None if participation_only else result.correct_items,
            "sticker": {"key": sticker} if sticker else None,
            "next": services.next_suggestion(child, result),
        }
        return Response(body, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class ChildAchievementsView(ChildAreaView):
    @extend_schema(
        tags=["child-area"], responses=_ANY, summary="Bộ sưu tập sticker và số ngày đã học"
    )
    def get(self, request):
        return Response(reports.achievements(request.user.child))


# --------------------------------------------------------------------------------------
# Parent (and, from the classrooms module, teacher) dashboard
# --------------------------------------------------------------------------------------
def _range(params) -> tuple:
    today = timezone.localdate()
    end = params.get("to") or today
    start = params.get("from") or end - timedelta(days=DEFAULT_RANGE_DAYS - 1)
    if start > end:
        raise ValidationError({"from": ["Phải trước hoặc bằng to."]})
    if (end - start).days >= reports.MAX_RANGE_DAYS:
        raise ValidationError({"from": [f"Tối đa {reports.MAX_RANGE_DAYS} ngày."]})
    return start, end


def _query(serializer_class, request) -> dict:
    serializer = serializer_class(data=request.query_params)
    serializer.is_valid(raise_exception=True)
    return serializer.validated_data


_RANGE_PARAMS = [
    OpenApiParameter("from", OpenApiTypes.DATE, description="Mặc định: 30 ngày trước"),
    OpenApiParameter("to", OpenApiTypes.DATE, description="Mặc định: hôm nay"),
]


class ProgressSummaryView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["progress"],
        parameters=_RANGE_PARAMS,
        responses=_ANY,
        summary="Tổng quan: số lượt, thời gian, số ngày học, theo lĩnh vực",
    )
    def get(self, request, child_id):
        child = viewable_child(request.user, child_id, VIEW_PROGRESS, request)
        start, end = _range(_query(s.RangeSerializer, request))
        return Response(reports.summary(child, start, end))


class ProgressSkillsView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["progress"],
        parameters=[OpenApiParameter("category", str)],
        responses=_ANY,
        summary="Mức độ từng kỹ năng kèm số liệu gốc",
    )
    def get(self, request, child_id):
        child = viewable_child(request.user, child_id, VIEW_PROGRESS, request)
        return Response(reports.skills(child, request.query_params.get("category")))


class ProgressTimeseriesView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["progress"],
        parameters=[
            *_RANGE_PARAMS,
            OpenApiParameter("period", str, enum=list(s.PERIODS)),
            OpenApiParameter("skill", str, description="Mã kỹ năng"),
        ],
        responses=_ANY,
        summary="Số liệu theo ngày/tuần/tháng cho biểu đồ",
    )
    def get(self, request, child_id):
        child = viewable_child(request.user, child_id, VIEW_PROGRESS, request)
        params = _query(s.TimeseriesQuerySerializer, request)
        start, end = _range(params)
        skill = None
        if params.get("skill"):
            skill = get_object_or_404(Skill, code=params["skill"])
        return Response(reports.timeseries(child, start, end, params["period"], skill))


class ResultListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["progress"],
        parameters=[
            *_RANGE_PARAMS,
            OpenApiParameter("type", str, enum=["lesson", "game"]),
            OpenApiParameter("category", str),
        ],
        responses=_ANY,
        summary="Lịch sử lượt học (mới nhất trước)",
        operation_id="children_results_list",
    )
    def get(self, request, child_id):
        child = viewable_child(request.user, child_id, VIEW_DETAILS, request)
        params = _query(s.ResultsQuerySerializer, request)
        start, end = _range(params)
        lo, hi = reports.day_bounds(start, end)
        qs = LearningResult.objects.filter(
            child=child, completed_at__gte=lo, completed_at__lt=hi
        ).select_related("lesson__skill__category", "game__skill__category")
        if params.get("type") == "lesson":
            qs = qs.filter(lesson__isnull=False)
        elif params.get("type") == "game":
            qs = qs.filter(game__isnull=False)
        if params.get("category"):
            code = params["category"]
            qs = qs.filter(lesson__skill__category__code=code) | qs.filter(
                game__skill__category__code=code
            )
        paginator = StandardPagination()
        page = paginator.paginate_queryset(qs.order_by("-completed_at", "-id"), request, view=self)
        return paginator.get_paginated_response([reports.result_row(r) for r in page])


class ResultDetailView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(tags=["progress"], responses=_ANY, summary="Chi tiết một lượt")
    def get(self, request, child_id, result_id):
        child = viewable_child(request.user, child_id, VIEW_DETAILS, request)
        result = get_object_or_404(
            LearningResult.objects.select_related(
                "lesson__skill__category", "game__skill__category"
            ),
            pk=result_id,
            child=child,
        )
        return Response(reports.result_detail(result))
