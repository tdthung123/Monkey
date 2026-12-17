from drf_spectacular.extensions import OpenApiAuthenticationExtension


class ChildJWTScheme(OpenApiAuthenticationExtension):
    target_class = "apps.children.auth.ChildJWTAuthentication"
    name = "childJwtAuth"

    def get_security_definition(self, auto_schema):
        return {
            "type": "http",
            "scheme": "bearer",
            "bearerFormat": "JWT",
            "description": "Child token (4 giờ) nhận từ POST /child-sessions.",
        }
