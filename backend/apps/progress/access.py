"""Who may read a child's progress (doc 10, 10.5). Unknown or not-allowed → 404.

Teacher permissions are read on every request and never cached (FR-TEA-06); each
teacher read is written to the audit log (`teacher.view_child`).
"""

from django.http import Http404
from django.shortcuts import get_object_or_404

from apps.children.models import ChildProfile
from apps.children.selectors import children_of
from apps.core.audit import log_action

# Scopes a teacher permission can grant (doc 08, table 20).
VIEW_PROGRESS = "can_view_progress"
VIEW_DETAILS = "can_view_details"


def viewable_child(user, child_id, scope: str, request=None) -> ChildProfile:
    if user.role == "parent":
        return get_object_or_404(children_of(user), pk=child_id)
    if user.role == "teacher":
        from apps.classrooms.services import teacher_permission_for

        permission = teacher_permission_for(user, child_id, scope)
        if permission is not None:
            log_action(
                "teacher.view_child",
                actor=user,
                request=request,
                target=permission,
                child_id=permission.child_id,
                metadata={"scope": scope},
            )
            return permission.child
    raise Http404
