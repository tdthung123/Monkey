from django.urls import path

from . import views

urlpatterns = [
    path("child/games/<uuid:game_id>", views.ChildGameDetailView.as_view(), name="child-game"),
]
