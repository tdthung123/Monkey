import hashlib
import hmac

from django.conf import settings


def get_client_ip(request) -> str:
    """Client IP honouring only the configured number of trusted proxies."""
    remote = request.META.get("REMOTE_ADDR", "")
    num_proxies = settings.NUM_PROXIES
    xff = request.META.get("HTTP_X_FORWARDED_FOR")
    if num_proxies and xff:
        addrs = [a.strip() for a in xff.split(",") if a.strip()]
        if addrs:
            return addrs[-min(num_proxies, len(addrs))]
    return remote


def hash_value(value: str) -> str:
    """Keyed SHA-256 so stored identifiers (IP, email) cannot be reversed by lookup tables."""
    if not value:
        return ""
    return hmac.new(
        settings.IP_HASH_SALT.encode(), value.strip().lower().encode(), hashlib.sha256
    ).hexdigest()


def hash_ip(request) -> str:
    return hash_value(get_client_ip(request))


def user_agent(request) -> str:
    return (request.META.get("HTTP_USER_AGENT") or "")[:255]
