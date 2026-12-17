from django.dispatch import receiver

from apps.accounts.models import ConsentType, ParentConsent
from apps.accounts.signals import consent_withdrawn

from .services import pause_children_without_consent


@receiver(consent_withdrawn, sender=ParentConsent)
def on_consent_withdrawn(sender, consent, request=None, **kwargs):
    """Without consent to process children's data, every profile is paused: child mode
    stops immediately (child tokens require an active profile) and no new data is
    collected until the parent consents again."""
    if consent.consent_type == ConsentType.CHILD_DATA_PROCESSING and consent.child_id is None:
        pause_children_without_consent(consent.parent)
