from django.db.models import Q
from django.shortcuts import get_object_or_404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics
from rest_framework.permissions import AllowAny, BasePermission
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.children.auth import ChildJWTAuthentication, IsChildSession
from apps.children.models import AGE_GROUP_MONTHS
from apps.games.selectors import published_games

from . import presenters
from .models import ContentStatus, LearningCategory
from .selectors import (
    active_categories,
    curriculum_sources,
    published_home_activities,
    published_lessons,
)

_ANY = OpenApiTypes.OBJECT
MAX_ITEMS_PER_CATEGORY = 100


class ChildAreaView(APIView):
    authentication_classes = [ChildJWTAuthentication]
    permission_classes = [IsChildSession]


class ChildCategoriesView(ChildAreaView):
    @extend_schema(tags=["child-area"], responses=_ANY, summary="Lĩnh vực hiển thị cho bé")
    def get(self, request):
        return Response([presenters.category_card(c) for c in active_categories()])


class ChildCategoryItemsView(ChildAreaView):
    @extend_schema(
        tags=["child-area"],
        responses=_ANY,
        summary="Bài học và trò chơi đã xuất bản trong lĩnh vực, phù hợp độ tuổi của bé",
    )
    def get(self, request, code):
        category = get_object_or_404(active_categories(), code=code)
        lo, hi = request.user.child.content_age_range()
        lessons = published_lessons(lo, hi).filter(skill__category=category)[
            :MAX_ITEMS_PER_CATEGORY
        ]
        games = published_games(lo, hi).filter(skill__category=category)[:MAX_ITEMS_PER_CATEGORY]
        cover_ids = [x.cover_image_id for x in [*lessons, *games]]
        from apps.progress.reports import completed_content_ids

        done_lessons, done_games = completed_content_ids(request.user.child)
        return Response(
            {
                "category": presenters.category_card(category),
                "lessons": [
                    {**presenters.lesson_card(x), "completed": str(x.pk) in done_lessons}
                    for x in lessons
                ],
                "games": [
                    {**presenters.game_card(x), "completed": str(x.pk) in done_games} for x in games
                ],
                "media": presenters.media_map(cover_ids),
            }
        )


class ChildLessonDetailView(ChildAreaView):
    @extend_schema(
        tags=["child-area"],
        responses=_ANY,
        summary="Bài học kèm các hoạt động (có đáp án để phản hồi tức thì) và media",
    )
    def get(self, request, lesson_id):
        lo, hi = request.user.child.content_age_range()
        lesson = get_object_or_404(
            published_lessons(lo, hi).prefetch_related("contents__skill"), pk=lesson_id
        )
        return Response(presenters.lesson_detail(lesson))


class IsParentOrTeacher(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.role in ("parent", "teacher"))


_HOME_FILTERS = [
    OpenApiParameter("skill", str, description="Mã kỹ năng"),
    OpenApiParameter("category", str, description="Mã lĩnh vực"),
    OpenApiParameter("age_group", str, enum=["3-4", "4-5", "5-6"]),
    OpenApiParameter("search", str),
]


class HomeActivityListView(generics.GenericAPIView):
    permission_classes = [IsParentOrTeacher]
    filter_backends = []

    def get_queryset(self):
        qs = published_home_activities()
        params = self.request.query_params
        if params.get("skill"):
            qs = qs.filter(skill__code=params["skill"])
        if params.get("category"):
            qs = qs.filter(skill__category__code=params["category"])
        if params.get("age_group") in AGE_GROUP_MONTHS:
            lo, hi = AGE_GROUP_MONTHS[params["age_group"]]
            qs = qs.filter(min_age_months__lte=hi, max_age_months__gte=lo)
        if params.get("search"):
            term = params["search"][:100]
            qs = qs.filter(Q(title__icontains=term) | Q(description__icontains=term))
        return qs.order_by("title")

    @extend_schema(
        tags=["home-activities"],
        parameters=_HOME_FILTERS,
        responses=_ANY,
        operation_id="home_activities_list",
        summary="Thư viện hoạt động tại nhà",
    )
    def get(self, request):
        page = self.paginate_queryset(self.get_queryset())
        return self.get_paginated_response(
            [presenters.home_activity_data(a, full=False) for a in page]
        )


class HomeActivityDetailView(APIView):
    permission_classes = [IsParentOrTeacher]

    @extend_schema(tags=["home-activities"], responses=_ANY, summary="Chi tiết hoạt động tại nhà")
    def get(self, request, activity_id):
        activity = get_object_or_404(published_home_activities(), pk=activity_id)
        return Response(presenters.home_activity_data(activity, full=True))


class PublicCategoriesView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    @extend_schema(tags=["public"], responses=_ANY, summary="Danh sách lĩnh vực (trang giới thiệu)")
    def get(self, request):
        return Response([presenters.category_card(c) for c in active_categories()])


class PublicStatsView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    @extend_schema(tags=["public"], responses=_ANY, summary="Số liệu nội dung đã xuất bản")
    def get(self, request):
        from apps.games.models import Game

        from .models import HomeActivity, Lesson

        published = Q(status=ContentStatus.PUBLISHED)
        return Response(
            {
                "categories": LearningCategory.objects.filter(is_active=True).count(),
                "lessons": Lesson.objects.filter(published, is_demo=False).count(),
                "games": Game.objects.filter(published, is_demo=False).count(),
                "home_activities": HomeActivity.objects.filter(published, is_demo=False).count(),
            }
        )


class PublicCurriculumView(APIView):
    """Official sources the learning content is grounded in, with the skills citing them."""

    authentication_classes = []
    permission_classes = [AllowAny]

    @extend_schema(
        tags=["public"],
        responses=_ANY,
        summary="Văn bản chương trình làm căn cứ cho kỹ năng và nội dung",
    )
    def get(self, request):
        return Response([presenters.curriculum_source(s) for s in curriculum_sources()])
