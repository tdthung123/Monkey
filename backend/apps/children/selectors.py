"""Every child-profile lookup goes through these selectors (doc 09, 9.4): a profile
that is not visible to the user is reported as 404, never 403 (FR-CHILD-08)."""

from .models import ChildProfile, ChildStatus


def children_of(parent, *, include_deleted: bool = False):
    qs = ChildProfile.objects.filter(parent=parent)
    if not include_deleted:
        qs = qs.filter(deleted_at__isnull=True)
    return qs


def active_children_of(parent):
    return children_of(parent).filter(status=ChildStatus.ACTIVE)
