from django.urls import path

from . import views

urlpatterns = [
    path("child/categories", views.ChildCategoriesView.as_view(), name="child-categories"),
    path(
        "child/categories/<slug:code>/items",
        views.ChildCategoryItemsView.as_view(),
        name="child-category-items",
    ),
    path(
        "child/lessons/<uuid:lesson_id>", views.ChildLessonDetailView.as_view(), name="child-lesson"
    ),
    path("home-activities", views.HomeActivityListView.as_view(), name="home-activities"),
    path(
        "home-activities/<uuid:activity_id>",
        views.HomeActivityDetailView.as_view(),
        name="home-activity-detail",
    ),
    path("public/categories", views.PublicCategoriesView.as_view(), name="public-categories"),
    path("public/stats", views.PublicStatsView.as_view(), name="public-stats"),
    path("public/curriculum", views.PublicCurriculumView.as_view(), name="public-curriculum"),
]
