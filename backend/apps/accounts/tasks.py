import logging

from celery import shared_task
from django.conf import settings
from django.core.mail import EmailMultiAlternatives

logger = logging.getLogger("aikids.tasks")


@shared_task(
    name="accounts.send_email",
    autoretry_for=(OSError,),
    retry_backoff=True,
    max_retries=5,
)
def send_email(to: str, subject: str, text_body: str, html_body: str | None = None) -> None:
    message = EmailMultiAlternatives(subject, text_body, settings.DEFAULT_FROM_EMAIL, [to])
    if html_body:
        message.attach_alternative(html_body, "text/html")
    message.send()


@shared_task(name="accounts.process_data_request")
def process_data_request(request_id: str) -> None:
    from .services.data_requests import process_request_by_id

    process_request_by_id(request_id)


@shared_task(name="accounts.process_due_data_requests")
def process_due_data_requests() -> int:
    from .services.data_requests import process_due_requests

    return process_due_requests()


@shared_task(name="accounts.cleanup_auth_sessions")
def cleanup_auth_sessions() -> int:
    from .services.data_requests import purge_expired_exports
    from .services.sessions import cleanup_sessions

    purge_expired_exports()
    return cleanup_sessions(settings.AUTH_SESSION_RETENTION_DAYS)
