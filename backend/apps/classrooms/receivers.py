from django.dispatch import receiver

from apps.accounts.models import ConsentType, ParentConsent
from apps.accounts.signals import consent_withdrawn
from apps.children.models import ChildProfile
from apps.children.signals import child_deleted

from . import services


@receiver(child_deleted, sender=ChildProfile)
def revoke_on_child_deleted(sender, child, request=None, **kwargs):
    services.on_child_deleted(child, request=request)


@receiver(consent_withdrawn, sender=ParentConsent)
def revoke_on_sharing_withdrawn(sender, consent, request=None, **kwargs):
    if consent.consent_type in (ConsentType.TEACHER_SHARING, ConsentType.CHILD_DATA_PROCESSING):
        child = consent.child if consent.child_id else None
        services.on_sharing_withdrawn(consent.parent, child=child, request=request)
