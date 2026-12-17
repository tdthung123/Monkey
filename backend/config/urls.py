from django.conf import settings
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework.permissions import AllowAny

from apps.core.permissions import IsAdminRoleUser
from apps.core.views import LiveView, ReadyView

docs_permission = [AllowAny] if settings.API_DOCS_PUBLIC else [IsAdminRoleUser]

api_v1 = [
    path("", include("apps.accounts.urls")),
    path("", include("apps.teachers.urls")),
    path("", include("apps.children.urls")),
    path("", include("apps.learning.urls")),
    path("", include("apps.games.urls")),
    path("", include("apps.emotions.urls")),
    path("", include("apps.progress.urls")),
    path("", include("apps.classrooms.urls")),
    path("", include("apps.notifications.urls")),
    path("", include("apps.recommendations.urls")),
    path("admin-api/", include("apps.admin_api.urls")),
    path(
        "schema/",
        SpectacularAPIView.as_view(permission_classes=docs_permission),
        name="schema",
    ),
    path(
        "docs/",
        SpectacularSwaggerView.as_view(url_name="schema", permission_classes=docs_permission),
        name="swagger-ui",
    ),
]

urlpatterns = [
    path("api/v1/", include(api_v1)),
    path("health/live", LiveView.as_view(), name="health-live"),
    path("health/ready", ReadyView.as_view(), name="health-ready"),
    path(settings.DJANGO_ADMIN_URL, admin.site.urls),
]

if settings.DEBUG and not settings.USE_S3:
    from django.conf.urls.static import static

    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

handler404 = "apps.core.exceptions.handler404"
handler500 = "apps.core.exceptions.handler500"
