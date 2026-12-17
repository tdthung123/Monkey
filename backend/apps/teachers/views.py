from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.serializers import UserSerializer
from apps.core.permissions import IsTeacher
from apps.core.throttling import ScopedThrottle

from . import services
from .models import TeacherProfile
from .serializers import TeacherProfileSerializer, TeacherRegisterSerializer


class TeacherRegisterView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedThrottle]
    throttle_scope = "register"

    @extend_schema(
        tags=["auth"],
        request=TeacherRegisterSerializer,
        responses={201: UserSerializer},
        summary="Đăng ký tài khoản giáo viên (chờ Admin xác minh, UC-02)",
    )
    def post(self, request):
        serializer = TeacherRegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        user = services.register_teacher(
            school_name=data["school_name"],
            province=data.get("province", ""),
            request=request,
            email=data["email"],
            password=data["password"],
            full_name=data["full_name"],
            locale=data["locale"],
            terms_version=data["terms_version"],
            privacy_version=data["privacy_policy_version"],
        )
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


class TeacherProfileView(APIView):
    """Available to teachers before verification too (doc 10, #56)."""

    permission_classes = [IsTeacher]

    def _profile(self, request):
        return get_object_or_404(TeacherProfile.objects.select_related("user"), user=request.user)

    @extend_schema(tags=["teacher"], responses=TeacherProfileSerializer, summary="Hồ sơ giáo viên")
    def get(self, request):
        return Response(TeacherProfileSerializer(self._profile(request)).data)

    @extend_schema(
        tags=["teacher"],
        request=TeacherProfileSerializer,
        responses=TeacherProfileSerializer,
        summary="Cập nhật hồ sơ giáo viên (đổi trường cần xác minh lại)",
    )
    def patch(self, request):
        profile = self._profile(request)
        serializer = TeacherProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        profile = services.update_profile(profile, serializer.validated_data, request)
        return Response(TeacherProfileSerializer(profile).data)
