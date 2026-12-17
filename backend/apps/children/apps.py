from django.apps import AppConfig


class ChildrenConfig(AppConfig):
    name = "apps.children"
    label = "children"
    verbose_name = "Hồ sơ trẻ"

    def ready(self):
        from apps.accounts.services.data_requests import register_exporter

        from . import receivers, schema  # noqa: F401 - signal receivers, OpenAPI extension
        from .services import export_children

        register_exporter("children", export_children)
