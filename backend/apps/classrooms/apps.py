from django.apps import AppConfig


class ClassroomsConfig(AppConfig):
    name = "apps.classrooms"
    label = "classrooms"
    verbose_name = "Lớp học"

    def ready(self):
        from apps.accounts.services.data_requests import register_exporter

        from . import receivers  # noqa: F401 - BR-04 revocations
        from .exporters import export_classrooms

        register_exporter("classrooms", export_classrooms)
