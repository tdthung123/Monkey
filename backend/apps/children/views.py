from django.conf import settings
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.cookies import CookieRequestGuard, clear_refresh_cookie, read_refresh_cookie
from apps.accounts.serializers import TokenResponseSerializer
from apps.accounts.services import sessions as session_service
from apps.accounts.views import PublicAPIView, token_response
from apps.core.exceptions import error_body
from apps.core.permissions import IsParent
from apps.core.throttling import ScopedThrottle

from . import serializers as s
from . import services
from .auth import ChildJWTAuthentication, IsChildSession
from .selectors import children_of


def _owned_child(request, child_id, *, include_deleted=False):
    qs = children_of(request.user, include_deleted=include_deleted).prefetch_related(
        "goals__category"
    )
    return get_object_or_404(qs, pk=child_id)


def _child_data(child):
    child = type(child).objects.prefetch_related("goals__category").get(pk=child.pk)
    return s.ChildProfileSerializer(child).data


class ChildListCreateView(generics.ListAPIView):
    permission_classes = [IsParent]
    serializer_class = s.ChildProfileSerializer
    filter_backends = []
    pagination_class = None  # at most 6 profiles per parent

    def get_queryset(self):
        include_deleted = self.request.query_params.get("include_deleted") == "true"
        return children_of(self.request.user, include_deleted=include_deleted).prefetch_related(
            "goals__category"
        )

    @extend_schema(
        tags=["children"],
        parameters=[
            OpenApiParameter(
                "include_deleted", bool, description="Kèm hồ sơ đã xóa (khôi phục được)"
            )
        ],
        summary="Danh sách hồ sơ trẻ của tôi",
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        tags=["children"],
        request=s.ChildCreateSerializer,
        responses={201: s.ChildProfileSerializer},
        summary="Tạo hồ sơ trẻ (cần email đã xác minh và đồng ý child_data_processing)",
    )
    def post(self, request):
        serializer = s.ChildCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        child = services.create_child(request.user, serializer.validated_data, request)
        return Response(_child_data(child), status=status.HTTP_201_CREATED)


class ChildDetailView(APIView):
    permission_classes = [IsParent]

    @extend_schema(
        tags=["children"], responses=s.ChildProfileSerializer, summary="Chi tiết hồ sơ trẻ"
    )
    def get(self, request, child_id):
        return Response(s.ChildProfileSerializer(_owned_child(request, child_id)).data)

    @extend_schema(
        tags=["children"],
        request=s.ChildUpdateSerializer,
        responses=s.ChildProfileSerializer,
        summary="Cập nhật hồ sơ trẻ",
    )
    def patch(self, request, child_id):
        child = _owned_child(request, child_id)
        serializer = s.ChildUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        child = services.update_child(child, serializer.validated_data, request)
        return Response(_child_data(child))

    @extend_schema(
        tags=["children"],
        parameters=[OpenApiParameter("permanent", bool, description="Xóa vĩnh viễn ngay")],
        responses={204: None},
        summary="Xóa hồ sơ trẻ (mặc định xóa mềm, khôi phục được trong 30 ngày)",
    )
    def delete(self, request, child_id):
        permanent = request.query_params.get("permanent") == "true"
        child = _owned_child(request, child_id, include_deleted=permanent)
        services.delete_child(child, permanent=permanent, request=request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class ChildRestoreView(APIView):
    permission_classes = [IsParent]

    @extend_schema(
        tags=["children"],
        request=None,
        responses=s.ChildProfileSerializer,
        summary="Khôi phục hồ sơ đã xóa (trong 30 ngày)",
    )
    def post(self, request, child_id):
        child = _owned_child(request, child_id, include_deleted=True)
        child = services.restore_child(child, request)
        return Response(_child_data(child))


class ChildGoalsView(APIView):
    permission_classes = [IsParent]

    @extend_schema(
        tags=["children"],
        request=s.GoalsSerializer,
        responses=s.ChildProfileSerializer,
        summary="Thiết lập lĩnh vực mục tiêu (thứ tự = ưu tiên)",
    )
    def put(self, request, child_id):
        child = _owned_child(request, child_id)
        serializer = s.GoalsSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        services.set_goals(child, serializer.validated_data["category_codes"], request)
        return Response(_child_data(child))


class AvatarListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["children"], responses=s.AvatarSerializer(many=True), summary="Bộ avatar có sẵn"
    )
    def get(self, request):
        return Response(s.AVATAR_LIST)


class ChildSessionCreateView(APIView):
    permission_classes = [IsParent]

    @extend_schema(
        tags=["child-mode"],
        request=s.ChildSessionCreateSerializer,
        responses={201: s.ChildSessionSerializer},
        summary="Mở chế độ trẻ: trả child token 4 giờ (cần đã đặt PIN phụ huynh)",
    )
    def post(self, request):
        serializer = s.ChildSessionCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        child = _owned_child(request, serializer.validated_data["child_id"])
        token = services.open_child_mode(request.user, child, request.auth.get("sid"), request)
        return Response(
            {
                "child_token": str(token),
                "expires_in": settings.CHILD_TOKEN_HOURS * 3600,
                "child": s.ChildProfileSerializer(child).data,
            },
            status=status.HTTP_201_CREATED,
        )


class ParentGateView(PublicAPIView):
    """Exit child mode with the parent PIN (+ refresh cookie)."""

    permission_classes = [CookieRequestGuard]
    throttle_classes = [ScopedThrottle]
    throttle_scope = "sensitive"

    @extend_schema(
        tags=["child-mode"],
        request=s.ParentGateSerializer,
        responses={200: TokenResponseSerializer},
        summary="Thoát chế độ trẻ bằng PIN; nhận lại access token phụ huynh",
    )
    def post(self, request):
        serializer = s.ParentGateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        raw = read_refresh_cookie(request)
        try:
            if not raw:
                raise session_service.RefreshRejected("missing")
            tokens = services.pass_parent_gate(raw, serializer.validated_data["pin"], request)
        except session_service.RefreshRejected:
            response = Response(
                error_body(
                    "not_authenticated", "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
                ),
                status=status.HTTP_401_UNAUTHORIZED,
            )
            clear_refresh_cookie(response)
            return response
        return token_response(tokens)


class ChildMeView(APIView):
    authentication_classes = [ChildJWTAuthentication]
    permission_classes = [IsChildSession]

    @extend_schema(tags=["child-area"], responses=s.ChildMeSerializer, summary="Thông tin của bé")
    def get(self, request):
        from apps.progress.reports import minutes_today

        child = request.user.child
        return Response(
            {
                "id": child.pk,
                "display_name": child.display_name,
                "avatar_key": child.avatar_key,
                "age_group": child.effective_age_group,
                "daily_minutes_limit": child.daily_minutes_limit,
                "minutes_today": minutes_today(child),
            }
        )
