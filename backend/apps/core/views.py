from django.core.cache import cache
from django.db import connection
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

_health = inline_serializer(
    "Health", {"status": serializers.CharField(), "checks": serializers.DictField()}
)


class LiveView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = []

    @extend_schema(responses=_health, tags=["health"])
    def get(self, request):
        return Response({"status": "ok", "checks": {}})


class ReadyView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = []

    @extend_schema(responses={200: _health, 503: _health}, tags=["health"])
    def get(self, request):
        checks = {}
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
            checks["database"] = "ok"
        except Exception:  # noqa: BLE001
            checks["database"] = "error"
        try:
            cache.set("health:ping", "1", 5)
            checks["cache"] = "ok" if cache.get("health:ping") == "1" else "error"
        except Exception:  # noqa: BLE001
            checks["cache"] = "error"
        ok = all(v == "ok" for v in checks.values())
        return Response(
            {"status": "ok" if ok else "error", "checks": checks}, status=200 if ok else 503
        )
