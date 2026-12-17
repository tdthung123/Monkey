from django.shortcuts import get_object_or_404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.children.selectors import children_of
from apps.core.permissions import IsParent
from apps.learning import presenters as content
from apps.learning.views import ChildAreaView
from apps.progress.reports import completed_content_ids

from . import services
from .models import AIRecommendation, Audience, RecStatus
from .presenters import recommendations_payload
from .settings_store import active_settings

_ANY = OpenApiTypes.OBJECT


class StatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=[RecStatus.DISMISSED, RecStatus.DONE])


class _ParentChildView(APIView):
    permission_classes = [IsParent]

    def child(self, request, child_id):
        return get_object_or_404(children_of(request.user), pk=child_id)

    def payload(self, child, recs):
        return recommendations_payload(
            recs,
            ai_enabled=services.ai_enabled(child),
            window_days=active_settings()[0].window_days,
        )


class RecommendationListView(_ParentChildView):
    @extend_schema(
        tags=["recommendations"],
        responses=_ANY,
        summary="Đề xuất cho phụ huynh đang hiệu lực, kèm lý do và mức đủ dữ liệu",
    )
    def get(self, request, child_id):
        child = self.child(request, child_id)
        return Response(self.payload(child, services.current(child, Audience.PARENT)))


class RecommendationDetailView(_ParentChildView):
    @extend_schema(
        tags=["recommendations"],
        request=StatusSerializer,
        responses=_ANY,
        summary="Ẩn đề xuất hoặc đánh dấu đã làm (FR-AI-10)",
    )
    def patch(self, request, child_id, rec_id):
        child = self.child(request, child_id)
        rec = get_object_or_404(
            AIRecommendation.objects.filter(child=child, audience=Audience.PARENT), pk=rec_id
        )
        serializer = StatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        services.set_status(rec, serializer.validated_data["status"])
        return Response({"id": str(rec.pk), "status": rec.status})


class RecommendationRefreshView(_ParentChildView):
    @extend_schema(
        tags=["recommendations"],
        request=None,
        responses=_ANY,
        summary="Phân tích lại ngay (tối đa 1 lần mỗi 10 phút cho mỗi bé)",
    )
    def post(self, request, child_id):
        child = self.child(request, child_id)
        return Response(self.payload(child, services.refresh(child)))


class ChildHomeView(ChildAreaView):
    @extend_schema(
        tags=["child-area"],
        responses=_ANY,
        summary='"Hôm nay học gì": bài học/trò chơi gợi ý cho bé (S-41)',
    )
    def get(self, request):
        child = request.user.child
        done_lessons, done_games = completed_content_ids(child)
        today = []
        for rec in services.current(child, Audience.CHILD):
            if rec.lesson:
                card = {
                    **content.lesson_card(rec.lesson),
                    "completed": str(rec.lesson_id) in done_lessons,
                }
            elif rec.game:
                card = {**content.game_card(rec.game), "completed": str(rec.game_id) in done_games}
            else:
                continue
            today.append({**card, "recommendation_id": str(rec.pk)})
        return Response(
            {
                "today": today,
                "media": content.media_map([c["cover_image_id"] for c in today]),
            }
        )
