from django.conf import settings
from django.core.files.storage import default_storage
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiResponse, extend_schema
from rest_framework import generics, status
from rest_framework.exceptions import AuthenticationFailed, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.audit import log_action
from apps.core.exceptions import GoneError, error_body
from apps.core.permissions import IsAdmin, IsParent
from apps.core.throttling import (
    PasswordForgotEmailThrottle,
    ScopedThrottle,
    VerifyResendEmailThrottle,
)

from . import serializers as s
from .cookies import (
    CookieRequestGuard,
    clear_refresh_cookie,
    read_refresh_cookie,
    set_refresh_cookie,
)
from .models import (
    AuthSession,
    ConsentStatus,
    ConsentType,
    DataRequest,
    DataRequestType,
    ParentConsent,
    Role,
)
from .services import auth as auth_service
from .services import consents as consent_service
from .services import data_requests as data_request_service
from .services import mfa as mfa_service
from .services import sessions as session_service

ACCESS_LIFETIME_SECONDS = int(settings.SIMPLE_JWT["ACCESS_TOKEN_LIFETIME"].total_seconds())


def _current_session_id(request):
    token = getattr(request, "auth", None)
    return token.get("sid") if token is not None else None


def token_response(tokens: session_service.IssuedTokens, status_code=status.HTTP_200_OK):
    body = {
        "access": tokens.access,
        "access_expires_in": ACCESS_LIFETIME_SECONDS,
        "user": s.UserSerializer(tokens.session.user).data,
    }
    response = Response(body, status=status_code)
    set_refresh_cookie(response, tokens.refresh, tokens.refresh_expires_at)
    return response


class PublicAPIView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get_authenticate_header(self, request):
        # Keep 401 (not 403) for failed credentials on unauthenticated endpoints.
        return 'Bearer realm="api"'


# ---------------------------------------------------------------------------------------
# Registration & email verification
# ---------------------------------------------------------------------------------------
class ParentRegisterView(PublicAPIView):
    throttle_classes = [ScopedThrottle]
    throttle_scope = "register"

    @extend_schema(
        tags=["auth"],
        request=s.ParentRegisterSerializer,
        responses={201: s.UserSerializer},
        summary="Đăng ký tài khoản phụ huynh (UC-01)",
    )
    def post(self, request):
        serializer = s.ParentRegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        user = auth_service.register_user(
            role=Role.PARENT,
            email=data["email"],
            password=data["password"],
            full_name=data["full_name"],
            phone=data.get("phone"),
            locale=data["locale"],
            terms_version=data["terms_version"],
            privacy_version=data["privacy_policy_version"],
            request=request,
        )
        return Response(s.UserSerializer(user).data, status=status.HTTP_201_CREATED)


class VerifyEmailView(PublicAPIView):
    throttle_classes = [ScopedThrottle]
    throttle_scope = "sensitive"

    @extend_schema(
        tags=["auth"],
        request=s.TokenSerializer,
        responses={200: s.DetailSerializer},
        summary="Xác minh email (UC-03)",
    )
    def post(self, request):
        serializer = s.TokenSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        auth_service.verify_email(serializer.validated_data["token"], request=request)
        return Response({"detail": "Email đã được xác minh."})


class ResendVerificationView(PublicAPIView):
    throttle_classes = [VerifyResendEmailThrottle, ScopedThrottle]
    throttle_scope = "sensitive"

    @extend_schema(
        tags=["auth"],
        request=s.EmailSerializer,
        responses={202: s.DetailSerializer},
        summary="Gửi lại email xác minh",
    )
    def post(self, request):
        serializer = s.EmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        auth_service.resend_verification(serializer.validated_data["email"])
        return Response(
            {"detail": "Nếu email tồn tại và chưa xác minh, chúng tôi đã gửi lại liên kết."},
            status=status.HTTP_202_ACCEPTED,
        )


# ---------------------------------------------------------------------------------------
# Login / refresh / logout
# ---------------------------------------------------------------------------------------
class LoginView(PublicAPIView):
    throttle_classes = [ScopedThrottle]
    throttle_scope = "login"

    @extend_schema(
        tags=["auth"],
        request=s.LoginSerializer,
        responses={200: s.TokenResponseSerializer},
        summary="Đăng nhập (UC-04). Refresh token được đặt trong cookie HttpOnly.",
    )
    def post(self, request):
        serializer = s.LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = auth_service.login(
            serializer.validated_data["email"], serializer.validated_data["password"], request
        )
        if isinstance(result, auth_service.MFAChallenge):
            return Response({"mfa_required": True, "mfa_token": result.token})
        return token_response(result)


class LoginMFAView(PublicAPIView):
    throttle_classes = [ScopedThrottle]
    throttle_scope = "mfa"

    @extend_schema(
        tags=["auth"],
        request=s.LoginMFASerializer,
        responses={200: s.TokenResponseSerializer},
        summary="Bước 2 của đăng nhập quản trị: mã từ ứng dụng xác thực hoặc mã khôi phục.",
    )
    def post(self, request):
        serializer = s.LoginMFASerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            user = mfa_service.complete_login(
                serializer.validated_data["mfa_token"], serializer.validated_data["code"], request
            )
        except mfa_service.InvalidChallenge as exc:
            raise AuthenticationFailed(
                "Phiên đăng nhập đã hết hạn. Vui lòng nhập lại email và mật khẩu."
            ) from exc
        except mfa_service.InvalidCode as exc:
            raise ValidationError({"code": ["Mã không đúng hoặc đã hết hạn."]}) from exc
        return token_response(auth_service.start_session(user, request, mfa=True))


class RefreshView(PublicAPIView):
    permission_classes = [CookieRequestGuard]
    throttle_classes = [ScopedThrottle]
    throttle_scope = "refresh"

    @extend_schema(
        tags=["auth"],
        request=None,
        responses={200: s.TokenResponseSerializer},
        summary="Làm mới access token bằng cookie refresh (xoay vòng). "
        "Yêu cầu header X-Requested-With: XMLHttpRequest. "
        "Trả 409 (reason=child_mode_active) khi phiên đang mở chế độ trẻ.",
    )
    def post(self, request):
        raw = read_refresh_cookie(request)
        if not raw:
            raise AuthenticationFailed("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.")
        session = session_service.session_from_refresh(raw)
        if session is not None and session_service.child_mode_open(session.pk):
            # Child mode is open in this browser: parent tokens only come back via the PIN
            # gate (POST /auth/parent-gate).
            return Response(
                error_body(
                    "conflict",
                    "Đang ở chế độ trẻ. Nhập mã PIN phụ huynh để thoát.",
                    {"reason": "child_mode_active"},
                ),
                status=status.HTTP_409_CONFLICT,
            )
        try:
            tokens = session_service.rotate_refresh_token(raw, request)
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


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(tags=["auth"], request=None, responses={204: None}, summary="Đăng xuất")
    def post(self, request):
        session = AuthSession.objects.filter(
            pk=_current_session_id(request), user=request.user
        ).first()
        if session is not None:
            session_service.revoke_session(session, reason="logout")
            log_action("auth.logout", actor=request.user, request=request, target=session)
        response = Response(status=status.HTTP_204_NO_CONTENT)
        clear_refresh_cookie(response)
        return response


class LogoutAllView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["auth"], request=None, responses={204: None}, summary="Đăng xuất mọi thiết bị"
    )
    def post(self, request):
        revoked = session_service.revoke_all_sessions(request.user, reason="logout_all")
        log_action(
            "auth.logout_all",
            actor=request.user,
            request=request,
            target=request.user,
            metadata={"revoked_sessions": revoked},
        )
        response = Response(status=status.HTTP_204_NO_CONTENT)
        clear_refresh_cookie(response)
        return response


# ---------------------------------------------------------------------------------------
# Passwords
# ---------------------------------------------------------------------------------------
class PasswordForgotView(PublicAPIView):
    throttle_classes = [PasswordForgotEmailThrottle, ScopedThrottle]
    throttle_scope = "sensitive"

    @extend_schema(
        tags=["auth"],
        request=s.EmailSerializer,
        responses={202: s.DetailSerializer},
        summary="Quên mật khẩu (luôn trả 202)",
    )
    def post(self, request):
        serializer = s.EmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        auth_service.request_password_reset(serializer.validated_data["email"], request=request)
        return Response(
            {"detail": "Nếu email đã đăng ký, bạn sẽ nhận được hướng dẫn đặt lại mật khẩu."},
            status=status.HTTP_202_ACCEPTED,
        )


class PasswordResetView(PublicAPIView):
    throttle_classes = [ScopedThrottle]
    throttle_scope = "sensitive"

    @extend_schema(
        tags=["auth"],
        request=s.PasswordResetSerializer,
        responses={200: s.DetailSerializer},
        summary="Đặt lại mật khẩu bằng liên kết trong email",
    )
    def post(self, request):
        serializer = s.PasswordResetSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        auth_service.reset_password(data["uid"], data["token"], data["new_password"], request)
        return Response({"detail": "Mật khẩu đã được đặt lại. Vui lòng đăng nhập."})


class PasswordChangeView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedThrottle]
    throttle_scope = "sensitive"

    @extend_schema(
        tags=["auth"],
        request=s.PasswordChangeSerializer,
        responses={200: s.DetailSerializer},
        summary="Đổi mật khẩu (thu hồi các phiên khác)",
    )
    def post(self, request):
        serializer = s.PasswordChangeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        auth_service.change_password(
            request.user,
            serializer.validated_data["old_password"],
            serializer.validated_data["new_password"],
            _current_session_id(request),
            request,
        )
        return Response({"detail": "Đã đổi mật khẩu. Các thiết bị khác đã được đăng xuất."})


# ---------------------------------------------------------------------------------------
# Sessions
# ---------------------------------------------------------------------------------------
class SessionListView(generics.ListAPIView):
    serializer_class = s.AuthSessionSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = []

    def get_queryset(self):
        from django.utils import timezone

        return AuthSession.objects.filter(
            user=self.request.user, revoked_at__isnull=True, expires_at__gt=timezone.now()
        ).order_by("-last_used_at")

    def get_serializer_context(self):
        return {
            **super().get_serializer_context(),
            "current_session_id": _current_session_id(self.request),
        }

    @extend_schema(tags=["auth"], summary="Danh sách thiết bị đang đăng nhập")
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)


class SessionRevokeView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(tags=["auth"], responses={204: None}, summary="Thu hồi một phiên")
    def delete(self, request, session_id):
        session = get_object_or_404(AuthSession, pk=session_id, user=request.user)
        session_service.revoke_session(session, reason="revoked_by_user")
        log_action("auth.session_revoke", actor=request.user, request=request, target=session)
        return Response(status=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------------------------------
# Me
# ---------------------------------------------------------------------------------------
class MeView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(tags=["me"], responses=s.UserSerializer, summary="Thông tin cá nhân")
    def get(self, request):
        return Response(s.UserSerializer(request.user).data)

    @extend_schema(
        tags=["me"],
        request=s.MeUpdateSerializer,
        responses=s.UserSerializer,
        summary="Cập nhật thông tin cá nhân",
    )
    def patch(self, request):
        serializer = s.MeUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        log_action(
            "account.update",
            actor=user,
            request=request,
            target=user,
            metadata={"fields": sorted(serializer.validated_data)},
        )
        return Response(s.UserSerializer(user).data)

    @extend_schema(
        tags=["me"],
        request=s.AccountDeleteSerializer,
        responses={202: s.DataRequestSerializer},
        summary="Yêu cầu xóa tài khoản (ân hạn 30 ngày)",
    )
    def delete(self, request):
        serializer = s.AccountDeleteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data_request = data_request_service.create_request(
            request.user,
            DataRequestType.DELETE,
            password=serializer.validated_data["password"],
            request=request,
        )
        response = Response(
            s.DataRequestSerializer(data_request).data, status=status.HTTP_202_ACCEPTED
        )
        clear_refresh_cookie(response)
        return response


class ParentPinView(APIView):
    permission_classes = [IsParent]
    throttle_classes = [ScopedThrottle]
    throttle_scope = "sensitive"

    @extend_schema(
        tags=["me"],
        request=s.ParentPinSerializer,
        responses={200: s.DetailSerializer},
        summary="Đặt / đổi mã PIN cổng phụ huynh (yêu cầu mật khẩu)",
    )
    def put(self, request):
        serializer = s.ParentPinSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        auth_service.set_parent_pin(
            request.user,
            serializer.validated_data["password"],
            serializer.validated_data["pin"],
            request,
        )
        return Response({"detail": "Đã lưu mã PIN."})


# ---------------------------------------------------------------------------------------
# Consents & legal
# ---------------------------------------------------------------------------------------
class PoliciesView(PublicAPIView):
    @extend_schema(
        tags=["legal"], responses=s.PoliciesSerializer, summary="Phiên bản chính sách hiện hành"
    )
    def get(self, request):
        docs = consent_service.current_policy_documents()
        docs["consent_types"] = [
            {
                "code": value,
                "label": label,
                "policy_version": consent_service.required_version(value),
            }
            for value, label in ConsentType.choices
        ]
        docs["controller"] = {
            **settings.DATA_CONTROLLER,
            "processors": list(settings.DATA_CONTROLLER["processors"]),
        }
        return Response(docs)


class ConsentListCreateView(APIView):
    permission_classes = [IsParent]

    @extend_schema(
        tags=["consents"],
        responses=s.ConsentSerializer(many=True),
        summary="Danh sách đồng ý đang hiệu lực (?history=true để xem lịch sử)",
    )
    def get(self, request):
        qs = ParentConsent.objects.filter(parent=request.user).order_by("-granted_at")
        if request.query_params.get("history") != "true":
            qs = qs.filter(status=ConsentStatus.GRANTED)
        return Response(s.ConsentSerializer(qs, many=True).data)

    @extend_schema(
        tags=["consents"],
        request=s.ConsentGrantSerializer,
        responses={201: s.ConsentSerializer, 200: s.ConsentSerializer},
        summary="Cấp đồng ý cho một mục đích xử lý dữ liệu",
    )
    def post(self, request):
        serializer = s.ConsentGrantSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        child = None
        child_id = serializer.validated_data.get("child_id")
        if child_id is not None:
            from apps.children.selectors import children_of

            child = get_object_or_404(children_of(request.user), pk=child_id)
        consent, created = consent_service.grant_consent(
            request.user,
            serializer.validated_data["consent_type"],
            serializer.validated_data["policy_version"],
            request,
            child=child,
        )
        return Response(
            s.ConsentSerializer(consent).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class ConsentWithdrawView(APIView):
    permission_classes = [IsParent]

    @extend_schema(
        tags=["consents"], request=None, responses=s.ConsentSerializer, summary="Rút đồng ý"
    )
    def post(self, request, consent_id):
        consent = get_object_or_404(ParentConsent, pk=consent_id, parent=request.user)
        consent = consent_service.withdraw_consent(request.user, consent, request)
        return Response(s.ConsentSerializer(consent).data)


# ---------------------------------------------------------------------------------------
# Data requests
# ---------------------------------------------------------------------------------------
class DataRequestListCreateView(generics.ListAPIView):
    serializer_class = s.DataRequestSerializer
    permission_classes = [IsParent]
    filter_backends = []

    def get_queryset(self):
        return DataRequest.objects.filter(requested_by=self.request.user).order_by("-created_at")

    def get_throttles(self):
        if self.request.method == "POST":
            self.throttle_scope = "data_request"
            return [ScopedThrottle()]
        return super().get_throttles()

    @extend_schema(tags=["privacy"], summary="Danh sách yêu cầu xuất / xóa dữ liệu")
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        tags=["privacy"],
        request=s.DataRequestCreateSerializer,
        responses={201: s.DataRequestSerializer},
        summary="Tạo yêu cầu xuất dữ liệu, hoặc xóa toàn bộ tài khoản (cần mật khẩu)",
    )
    def post(self, request):
        serializer = s.DataRequestCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data_request = data_request_service.create_request(
            request.user,
            serializer.validated_data["request_type"],
            password=serializer.validated_data.get("password"),
            request=request,
        )
        data_request.refresh_from_db()
        return Response(s.DataRequestSerializer(data_request).data, status=status.HTTP_201_CREATED)


class DataRequestCancelView(APIView):
    permission_classes = [IsParent]

    @extend_schema(
        tags=["privacy"],
        request=None,
        responses=s.DataRequestSerializer,
        summary="Hủy yêu cầu xóa trong thời gian ân hạn",
    )
    def post(self, request, request_id):
        data_request = get_object_or_404(DataRequest, pk=request_id, requested_by=request.user)
        data_request = data_request_service.cancel_request(request.user, data_request, request)
        return Response(s.DataRequestSerializer(data_request).data)


class DataRequestDownloadView(APIView):
    permission_classes = [IsParent]

    @extend_schema(
        tags=["privacy"],
        responses={(200, "application/json"): OpenApiResponse(OpenApiTypes.BINARY)},
        summary="Tải tệp dữ liệu đã xuất (JSON, có hiệu lực 7 ngày)",
    )
    def get(self, request, request_id):
        data_request = get_object_or_404(
            DataRequest,
            pk=request_id,
            requested_by=request.user,
            request_type=DataRequestType.EXPORT,
        )
        if not data_request.download_available:
            raise GoneError("Tệp dữ liệu chưa sẵn sàng hoặc đã hết hạn tải xuống.")
        log_action(
            "data_request.download", actor=request.user, request=request, target=data_request
        )
        handle = default_storage.open(data_request.result_file_key, "rb")
        # Exports made before the ZIP format (JSON only) stay downloadable until they expire.
        is_zip = data_request.result_file_key.endswith(".zip")
        extension, content_type = (
            ("zip", "application/zip") if is_zip else ("json", "application/json")
        )
        filename = f"aikids-du-lieu-{data_request.created_at:%Y%m%d}.{extension}"
        response = FileResponse(
            handle, as_attachment=True, filename=filename, content_type=content_type
        )
        response["Cache-Control"] = "no-store"
        return response


# ---------------------------------------------------------------------------------------
# Admin two-factor authentication (FR-AUTH-13)
# ---------------------------------------------------------------------------------------
def _check_password(request, password):
    if not request.user.check_password(password):
        raise ValidationError({"password": ["Mật khẩu không đúng."]})


def _code_error():
    return ValidationError({"code": ["Mã không đúng hoặc đã hết hạn."]})


class MFAStatusView(APIView):
    permission_classes = [IsAdmin]

    @extend_schema(tags=["auth"], responses=s.MFAStatusSerializer, summary="Trạng thái 2FA")
    def get(self, request):
        return Response(mfa_service.status(request.user))


class MFASetupView(APIView):
    permission_classes = [IsAdmin]
    throttle_classes = [ScopedThrottle]
    throttle_scope = "sensitive"

    @extend_schema(
        tags=["auth"],
        request=s.PasswordOnlySerializer,
        responses=s.MFASetupSerializer,
        summary="Bắt đầu bật 2FA: trả khóa bí mật và mã QR để quét bằng ứng dụng xác thực",
    )
    def post(self, request):
        serializer = s.PasswordOnlySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        _check_password(request, serializer.validated_data["password"])
        setup = mfa_service.begin_setup(request.user, request)
        return Response(
            {
                "secret": setup.secret,
                "otpauth_uri": setup.otpauth_uri,
                "qr_data_uri": setup.qr_data_uri,
            }
        )


class MFAConfirmView(APIView):
    permission_classes = [IsAdmin]
    throttle_classes = [ScopedThrottle]
    throttle_scope = "mfa"

    @extend_schema(
        tags=["auth"],
        request=s.MFACodeSerializer,
        responses=s.RecoveryCodesSerializer,
        summary="Xác nhận mã đầu tiên để bật 2FA; trả 10 mã khôi phục (chỉ hiện một lần)",
    )
    def post(self, request):
        serializer = s.MFACodeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            codes = mfa_service.confirm_setup(
                request.user, serializer.validated_data["code"], request
            )
        except mfa_service.InvalidCode as exc:
            raise _code_error() from exc
        return Response({"recovery_codes": codes})


class MFARecoveryCodesView(APIView):
    permission_classes = [IsAdmin]
    throttle_classes = [ScopedThrottle]
    throttle_scope = "sensitive"

    @extend_schema(
        tags=["auth"],
        request=s.MFAPasswordCodeSerializer,
        responses=s.RecoveryCodesSerializer,
        summary="Tạo bộ mã khôi phục mới (bộ cũ hết hiệu lực)",
    )
    def post(self, request):
        serializer = s.MFAPasswordCodeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        _check_password(request, serializer.validated_data["password"])
        try:
            codes = mfa_service.regenerate_recovery_codes(
                request.user, serializer.validated_data["code"], request
            )
        except mfa_service.InvalidCode as exc:
            raise _code_error() from exc
        return Response({"recovery_codes": codes})


class MFADisableView(APIView):
    permission_classes = [IsAdmin]
    throttle_classes = [ScopedThrottle]
    throttle_scope = "sensitive"

    @extend_schema(
        tags=["auth"],
        request=s.MFAPasswordCodeSerializer,
        responses={204: None},
        summary="Tắt 2FA (bị từ chối khi hệ thống bắt buộc 2FA)",
    )
    def post(self, request):
        serializer = s.MFAPasswordCodeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        _check_password(request, serializer.validated_data["password"])
        try:
            mfa_service.disable(request.user, serializer.validated_data["code"], request)
        except mfa_service.InvalidCode as exc:
            raise _code_error() from exc
        return Response(status=status.HTTP_204_NO_CONTENT)
