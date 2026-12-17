from django.urls import path

from . import views

urlpatterns = [
    path(
        "children/<uuid:child_id>/recommendations",
        views.RecommendationListView.as_view(),
        name="recommendations",
    ),
    path(
        "children/<uuid:child_id>/recommendations/refresh",
        views.RecommendationRefreshView.as_view(),
        name="recommendations-refresh",
    ),
    path(
        "children/<uuid:child_id>/recommendations/<uuid:rec_id>",
        views.RecommendationDetailView.as_view(),
        name="recommendation-detail",
    ),
    path("child/home", views.ChildHomeView.as_view(), name="child-home"),
]
