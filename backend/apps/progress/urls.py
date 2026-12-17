from django.urls import path

from . import views

urlpatterns = [
    path(
        "child/game-sessions",
        views.ChildGameSessionCreateView.as_view(),
        name="child-game-sessions",
    ),
    path(
        "child/game-sessions/<uuid:session_id>",
        views.ChildGameSessionDetailView.as_view(),
        name="child-session-detail",
    ),
    path("child/attempts", views.ChildAttemptView.as_view(), name="child-attempts"),
    path("child/achievements", views.ChildAchievementsView.as_view(), name="child-achievements"),
    path(
        "children/<uuid:child_id>/progress/summary",
        views.ProgressSummaryView.as_view(),
        name="progress-summary",
    ),
    path(
        "children/<uuid:child_id>/progress/skills",
        views.ProgressSkillsView.as_view(),
        name="progress-skills",
    ),
    path(
        "children/<uuid:child_id>/progress/timeseries",
        views.ProgressTimeseriesView.as_view(),
        name="progress-timeseries",
    ),
    path("children/<uuid:child_id>/results", views.ResultListView.as_view(), name="results"),
    path(
        "children/<uuid:child_id>/results/<int:result_id>",
        views.ResultDetailView.as_view(),
        name="result-detail",
    ),
]
