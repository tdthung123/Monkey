from django.urls import path

from . import views

urlpatterns = [
    path("children", views.ChildListCreateView.as_view(), name="children"),
    path("children/<uuid:child_id>", views.ChildDetailView.as_view(), name="child-detail"),
    path(
        "children/<uuid:child_id>/restore", views.ChildRestoreView.as_view(), name="child-restore"
    ),
    path("children/<uuid:child_id>/goals", views.ChildGoalsView.as_view(), name="child-goals"),
    path("avatars", views.AvatarListView.as_view(), name="avatars"),
    path("child-sessions", views.ChildSessionCreateView.as_view(), name="child-sessions"),
    path("auth/parent-gate", views.ParentGateView.as_view(), name="parent-gate"),
    path("child/me", views.ChildMeView.as_view(), name="child-me"),
]
