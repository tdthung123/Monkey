from django.apps import AppConfig


class AccountsConfig(AppConfig):
    name = "apps.accounts"
    label = "accounts"
    verbose_name = "Tài khoản"

    def ready(self):
        from . import exporters, schema  # noqa: F401 - registers the OpenAPI extension
        from .services.data_requests import register_exporter

        register_exporter("account", exporters.export_account)
        register_exporter("consents", exporters.export_consents)
        register_exporter("login_sessions", exporters.export_sessions)
        register_exporter("data_requests", exporters.export_data_requests)
