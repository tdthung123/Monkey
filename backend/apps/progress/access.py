"""Who may read a child's progress (doc 10, 10.5). Unknown or not-allowed → 404.

Permissions are checked on every request and never cached (FR-TEA-06)."""

from django.http import Http404
from django.shortcuts import get_object_or_404

from apps.children.models import ChildProfile
from apps.children.selectors import children_of

# Scopes a teacher permission can grant.
VIEW_PROGRESS = "view_progress"
VIEW_DETAILS = "view_details"


def viewable_child(user, child_id, scope: str) -> ChildProfile:
    if user.role == "parent":
        return get_object_or_404(children_of(user), pk=child_id)
    raise Http404
