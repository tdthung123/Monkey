from django.urls import path

from . import views

urlpatterns = [
    # Auth
    path("auth/register/parent", views.ParentRegisterView.as_view(), name="register-parent"),
    path("auth/verify-email", views.VerifyEmailView.as_view(), name="verify-email"),
    path(
        "auth/verify-email/resend",
        views.ResendVerificationView.as_view(),
        name="verify-email-resend",
    ),
    path("auth/login", views.LoginView.as_view(), name="login"),
    path("auth/login/mfa", views.LoginMFAView.as_view(), name="login-mfa"),
    path("me/mfa", views.MFAStatusView.as_view(), name="mfa-status"),
    path("me/mfa/setup", views.MFASetupView.as_view(), name="mfa-setup"),
    path("me/mfa/confirm", views.MFAConfirmView.as_view(), name="mfa-confirm"),
    path("me/mfa/recovery-codes", views.MFARecoveryCodesView.as_view(), name="mfa-recovery-codes"),
    path("me/mfa/disable", views.MFADisableView.as_view(), name="mfa-disable"),
    path("auth/refresh", views.RefreshView.as_view(), name="refresh"),
    path("auth/logout", views.LogoutView.as_view(), name="logout"),
    path("auth/logout-all", views.LogoutAllView.as_view(), name="logout-all"),
    path("auth/password/forgot", views.PasswordForgotView.as_view(), name="password-forgot"),
    path("auth/password/reset", views.PasswordResetView.as_view(), name="password-reset"),
    path("auth/password/change", views.PasswordChangeView.as_view(), name="password-change"),
    path("auth/sessions", views.SessionListView.as_view(), name="sessions"),
    path(
        "auth/sessions/<uuid:session_id>",
        views.SessionRevokeView.as_view(),
        name="session-revoke",
    ),
    # Me
    path("me", views.MeView.as_view(), name="me"),
    path("me/parent-pin", views.ParentPinView.as_view(), name="parent-pin"),
    path("me/consents", views.ConsentListCreateView.as_view(), name="consents"),
    path(
        "me/consents/<uuid:consent_id>/withdraw",
        views.ConsentWithdrawView.as_view(),
        name="consent-withdraw",
    ),
    path("me/data-requests", views.DataRequestListCreateView.as_view(), name="data-requests"),
    path(
        "me/data-requests/<uuid:request_id>/cancel",
        views.DataRequestCancelView.as_view(),
        name="data-request-cancel",
    ),
    path(
        "me/data-requests/<uuid:request_id>/download",
        views.DataRequestDownloadView.as_view(),
        name="data-request-download",
    ),
    # Legal
    path("legal/policies/current", views.PoliciesView.as_view(), name="policies-current"),
]
