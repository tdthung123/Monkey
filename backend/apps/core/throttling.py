from rest_framework.throttling import ScopedRateThrottle, SimpleRateThrottle

from .utils import hash_value


class EmailRateThrottle(SimpleRateThrottle):
    """Throttle keyed on the email in the request body (plus scope), e.g. 3/hour/email."""

    scope = ""

    def get_cache_key(self, request, view):
        email = request.data.get("email") if hasattr(request, "data") else None
        if not isinstance(email, str) or not email.strip():
            return None
        return self.cache_format % {"scope": self.scope, "ident": hash_value(email)}


class PasswordForgotEmailThrottle(EmailRateThrottle):
    scope = "password_forgot"


class VerifyResendEmailThrottle(EmailRateThrottle):
    scope = "verify_resend"


class ScopedThrottle(ScopedRateThrottle):
    """Scoped throttle (scope from view.throttle_scope)."""
