from django.db import transaction
from django.dispatch import receiver

from apps.accounts.models import ConsentType, ParentConsent
from apps.accounts.signals import consent_granted, consent_withdrawn

from . import services


@receiver(consent_withdrawn, sender=ParentConsent)
def on_ai_withdrawn(sender, consent, request=None, **kwargs):
    if consent.consent_type == ConsentType.AI_ANALYSIS:
        services.forget_analysis(consent.parent, child=consent.child if consent.child_id else None)


@receiver(consent_granted, sender=ParentConsent)
def on_ai_granted(sender, consent, request=None, **kwargs):
    """Personal suggestions replace the age path as soon as the parent turns AI on."""
    if consent.consent_type == ConsentType.AI_ANALYSIS:
        from .tasks import analyze_children_of

        parent_id, child_id = consent.parent_id, consent.child_id
        transaction.on_commit(
            lambda: analyze_children_of.delay(str(parent_id), str(child_id) if child_id else None)
        )
