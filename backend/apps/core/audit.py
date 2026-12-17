"""Audit logging service (doc 08, section 8.3)."""

import logging

from .context import get_request_id
from .models import AuditLog
from .utils import hash_ip, user_agent

logger = logging.getLogger("aikids.audit")


def log_action(
    action: str,
    *,
    actor=None,
    request=None,
    target=None,
    target_type: str = "",
    target_id: str = "",
    child_id=None,
    metadata: dict | None = None,
) -> AuditLog:
    if target is not None:
        target_type = target_type or target._meta.model_name
        target_id = target_id or str(target.pk)
    if actor is not None and not getattr(actor, "is_authenticated", False):
        actor = None
    entry = AuditLog.objects.create(
        actor=actor,
        actor_role=getattr(actor, "role", "") if actor else "",
        action=action,
        target_type=target_type,
        target_id=target_id,
        child_id=child_id,
        ip_hash=hash_ip(request) if request is not None else "",
        user_agent=user_agent(request) if request is not None else "",
        request_id=getattr(request, "request_id", "") or get_request_id(),
        metadata=metadata or {},
    )
    logger.info("audit %s", action, extra={"data": {"target_type": target_type}})
    return entry
