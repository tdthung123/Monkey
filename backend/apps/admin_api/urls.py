from django.urls import path

from apps.recommendations import admin_views as ai

from . import views as v

urlpatterns = [
    path("dashboard", v.DashboardView.as_view(), name="admin-dashboard"),
    path("users", v.UserListView.as_view(), name="admin-users"),
    path("users/<uuid:user_id>", v.UserDetailView.as_view(), name="admin-user"),
    path(
        "teachers/<uuid:user_id>/verify",
        v.TeacherDecisionView.as_view(decision="verify"),
        name="admin-teacher-verify",
    ),
    path(
        "teachers/<uuid:user_id>/reject",
        v.TeacherDecisionView.as_view(decision="reject"),
        name="admin-teacher-reject",
    ),
    path("children", v.ChildListView.as_view(), name="admin-children"),
    path("children/<uuid:child_id>/access", v.ChildAccessView.as_view(), name="admin-child"),
    path("categories", v.CategoryListView.as_view(), name="admin-categories"),
    path("categories/<uuid:pk>", v.CategoryDetailView.as_view(), name="admin-category"),
    path("skills", v.SkillListView.as_view(), name="admin-skills"),
    path("skills/<uuid:pk>", v.SkillDetailView.as_view(), name="admin-skill"),
    path("lessons", v.LessonListView.as_view(), name="admin-lessons"),
    path("lessons/<uuid:pk>", v.LessonDetailView.as_view(), name="admin-lesson"),
    path(
        "lessons/<uuid:lesson_id>/contents",
        v.LessonContentListView.as_view(),
        name="admin-lesson-contents",
    ),
    path(
        "lessons/<uuid:lesson_id>/contents/<uuid:pk>",
        v.LessonContentDetailView.as_view(),
        name="admin-lesson-content",
    ),
    path("games", v.GameListView.as_view(), name="admin-games"),
    path("games/<uuid:pk>", v.GameDetailView.as_view(), name="admin-game"),
    path("games/<uuid:game_id>/levels", v.GameLevelListView.as_view(), name="admin-levels"),
    path(
        "games/<uuid:game_id>/levels/<uuid:pk>",
        v.GameLevelDetailView.as_view(),
        name="admin-level",
    ),
    path("emotions", v.EmotionListView.as_view(), name="admin-emotions"),
    path("emotions/<uuid:pk>", v.EmotionDetailView.as_view(), name="admin-emotion"),
    path(
        "emotion-activities",
        v.EmotionActivityListView.as_view(),
        name="admin-emotion-activities",
    ),
    path(
        "emotion-activities/<uuid:lesson_id>",
        v.EmotionActivityDetailView.as_view(),
        name="admin-emotion-activity",
    ),
    path("home-activities", v.HomeActivityListView.as_view(), name="admin-home-activities"),
    path(
        "home-activities/<uuid:pk>",
        v.HomeActivityDetailView.as_view(),
        name="admin-home-activity",
    ),
    path("ai/templates", ai.TemplateListView.as_view(), name="admin-ai-templates"),
    path(
        "ai/templates/<uuid:template_id>",
        ai.TemplateDetailView.as_view(),
        name="admin-ai-template",
    ),
    path(
        "ai/templates/<uuid:template_id>/<slug:action>",
        ai.TemplateActionView.as_view(),
        name="admin-ai-template-action",
    ),
    path("ai/settings", ai.SettingsView.as_view(), name="admin-ai-settings"),
    path("ai/preview", ai.PreviewView.as_view(), name="admin-ai-preview"),
    path(
        "<slug:kind>/<uuid:object_id>/<slug:action>",
        v.WorkflowView.as_view(),
        name="admin-workflow",
    ),
    path("media", v.MediaListView.as_view(), name="admin-media"),
    path("media/<uuid:media_id>", v.MediaDetailView.as_view(), name="admin-media-detail"),
    path("data-requests", v.DataRequestListView.as_view(), name="admin-data-requests"),
    path(
        "data-requests/<uuid:request_id>/process",
        v.DataRequestProcessView.as_view(),
        name="admin-data-request-process",
    ),
    path("audit-logs", v.AuditLogListView.as_view(), name="admin-audit-logs"),
    path("reports/usage", v.UsageReportView.as_view(), name="admin-usage"),
]
