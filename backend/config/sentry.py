"""Error reporting to Sentry or a self-hosted GlitchTip (same SDK, doc 09).

Off unless SENTRY_DSN is set. Children's data must not leave the system through error reports
(Law 91/2025/QH15, doc 08), so the SDK is configured to send as little as possible:
no request bodies, no cookies or headers, no user/IP, no local variables, and the event is
scrubbed again in `scrub_event` before it is sent.
"""

from __future__ import annotations

from typing import Any

KEEP_REQUEST_KEYS = {"method", "url"}
SCRUBBED_USER_KEYS = ("email", "ip_address", "username")


def scrub_event(event: dict[str, Any], hint: dict[str, Any] | None = None) -> dict[str, Any]:
    request = event.get("request")
    if isinstance(request, dict):
        url = request.get("url")
        kept = {k: v for k, v in request.items() if k in KEEP_REQUEST_KEYS}
        if isinstance(url, str):
            kept["url"] = url.split("?", 1)[0]  # query strings can carry tokens
        event["request"] = kept
    user = event.get("user")
    if isinstance(user, dict):
        event["user"] = {k: v for k, v in user.items() if k not in SCRUBBED_USER_KEYS}
    for frame_holder in (event.get("exception") or {}).get("values") or []:
        for frame in (frame_holder.get("stacktrace") or {}).get("frames") or []:
            frame.pop("vars", None)
    event.pop("server_name", None)
    return event


def init_sentry(*, dsn: str, environment: str, release: str, traces_sample_rate: float) -> bool:
    if not dsn:
        return False
    import sentry_sdk
    from sentry_sdk.integrations.celery import CeleryIntegration
    from sentry_sdk.integrations.django import DjangoIntegration

    sentry_sdk.init(
        dsn=dsn,
        environment=environment,
        release=release,
        integrations=[DjangoIntegration(), CeleryIntegration()],
        send_default_pii=False,
        include_local_variables=False,
        max_request_body_size="never",
        traces_sample_rate=traces_sample_rate,
        before_send=scrub_event,
    )
    return True
