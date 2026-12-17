from django.shortcuts import get_object_or_404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.pagination import StandardPagination

from . import services
from .models import Notification


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ["id", "kind", "title", "body", "payload", "read_at", "created_at"]


class NotificationListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["notifications"],
        parameters=[OpenApiParameter("unread", OpenApiTypes.BOOL)],
        responses=NotificationSerializer(many=True),
        summary="Thông báo của tôi (mới nhất trước)",
    )
    def get(self, request):
        qs = Notification.objects.filter(recipient=request.user).order_by("-created_at")
        if request.query_params.get("unread") in ("true", "1"):
            qs = qs.filter(read_at__isnull=True)
        paginator = StandardPagination()
        page = paginator.paginate_queryset(qs, request, view=self)
        response = paginator.get_paginated_response(NotificationSerializer(page, many=True).data)
        response.data["unread_count"] = Notification.objects.filter(
            recipient=request.user, read_at__isnull=True
        ).count()
        return response


class NotificationReadView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["notifications"],
        request=None,
        responses=NotificationSerializer,
        summary="Đánh dấu đã đọc",
    )
    def post(self, request, notification_id):
        notification = get_object_or_404(Notification, pk=notification_id, recipient=request.user)
        return Response(NotificationSerializer(services.mark_read(notification)).data)


class NotificationReadAllView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["notifications"],
        request=None,
        responses=OpenApiTypes.OBJECT,
        summary="Đánh dấu tất cả đã đọc",
    )
    def post(self, request):
        return Response({"updated": services.mark_all_read(request.user)})
