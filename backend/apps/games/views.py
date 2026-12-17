from django.shortcuts import get_object_or_404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework.response import Response

from apps.learning import presenters
from apps.learning.views import ChildAreaView

from .selectors import published_games


class ChildGameDetailView(ChildAreaView):
    @extend_schema(
        tags=["child-area"],
        responses=OpenApiTypes.OBJECT,
        summary="Trò chơi kèm các cấp độ (cấu hình câu hỏi) và media",
    )
    def get(self, request, game_id):
        lo, hi = request.user.child.content_age_range()
        game = get_object_or_404(published_games(lo, hi), pk=game_id)
        from apps.progress.reports import completed_level_ids

        data = presenters.game_detail(game)
        done = completed_level_ids(request.user.child, game)
        for level in data["levels"]:
            level["completed"] = level["id"] in done
        return Response(data)
