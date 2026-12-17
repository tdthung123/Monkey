from django.urls import path

from . import views

urlpatterns = [
    path("auth/register/teacher", views.TeacherRegisterView.as_view(), name="register-teacher"),
    path("teacher/profile", views.TeacherProfileView.as_view(), name="teacher-profile"),
]
