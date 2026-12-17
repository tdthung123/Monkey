from django.apps import AppConfig


class TeachersConfig(AppConfig):
    name = "apps.teachers"
    label = "teachers"
    verbose_name = "Giáo viên"

    def ready(self):
        from apps.accounts.services.data_requests import register_exporter

        from .services import export_teacher_profile

        register_exporter("teacher_profile", export_teacher_profile)
