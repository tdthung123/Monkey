from django.urls import path

from . import views

urlpatterns = [
    path("child/emotions", views.ChildEmotionsView.as_view(), name="child-emotions"),
]
