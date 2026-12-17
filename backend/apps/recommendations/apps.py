from django.apps import AppConfig


class RecommendationsConfig(AppConfig):
    name = "apps.recommendations"
    label = "recommendations"
    verbose_name = "Đề xuất AI"

    def ready(self):
        from apps.accounts.services.data_requests import register_exporter

        from . import receivers  # noqa: F401
        from .services import export_recommendations

        register_exporter("ai_recommendations", export_recommendations)
