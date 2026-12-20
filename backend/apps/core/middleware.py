import re

from .context import request_id_var
from .uuid7 import uuid7

_VALID_REQUEST_ID = re.compile(r"^[A-Za-z0-9\-_.]{8,64}$")


class RequestIDMiddleware:
    """Attach a request id to every request/response and to log records.

    An incoming `X-Request-ID` from the reverse proxy is reused when well formed,
    otherwise a new UUIDv7 is generated.
    """

    header = "HTTP_X_REQUEST_ID"

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        incoming = request.META.get(self.header, "")
        request_id = incoming if _VALID_REQUEST_ID.match(incoming) else uuid7().hex
        request.request_id = request_id
        token = request_id_var.set(request_id)
        try:
            response = self.get_response(request)
        finally:
            request_id_var.reset(token)
        response["X-Request-ID"] = request_id
        return response


class ApiSecurityHeadersMiddleware:
    """Headers for JSON API responses (OWASP ASVS V14.4).

    - `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`: an API answer is
      never a page, so a browser must not run or embed anything from it.
    - `Cache-Control: no-store` on answers to signed-in requests: children's data must not stay
      in shared or browser caches.
    The Swagger page and Django admin are left alone because they are real pages.
    """

    csp = "default-src 'none'; frame-ancestors 'none'"

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        if request.path.startswith("/api/") and not request.path.startswith("/api/v1/docs"):
            response.setdefault("Content-Security-Policy", self.csp)
            response.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
            if "HTTP_AUTHORIZATION" in request.META or request.COOKIES:
                response["Cache-Control"] = "no-store"
        return response
