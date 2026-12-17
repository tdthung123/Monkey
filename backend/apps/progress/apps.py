from django.apps import AppConfig


class ProgressConfig(AppConfig):
    name = "apps.progress"
    label = "progress"
    verbose_name = "Tiến độ học tập"

    def ready(self):
        from apps.accounts.services.data_requests import register_exporter

        from .exporters import export_learning

        register_exporter("learning", export_learning)
