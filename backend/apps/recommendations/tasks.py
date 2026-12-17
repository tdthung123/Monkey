from celery import shared_task


@shared_task(name="recommendations.analyze_child")
def analyze_child(child_id: str) -> int:
    """After each completed attempt (FR-AI-07)."""
    from apps.children.models import ChildProfile

    from .services import analyze_child as run

    child = ChildProfile.objects.filter(pk=child_id, deleted_at__isnull=True).first()
    if child is None:
        return 0
    return sum(map(len, run(child).values()))


@shared_task(name="recommendations.analyze_children_of")
def analyze_children_of(parent_id: str, child_id: str | None = None) -> int:
    from apps.children.models import ChildProfile

    from .services import analyze_child as run

    children = ChildProfile.objects.filter(parent_id=parent_id, deleted_at__isnull=True)
    if child_id:
        children = children.filter(pk=child_id)
    for child in children:
        run(child)
    return children.count()


@shared_task(name="recommendations.analyze_all")
def analyze_all() -> int:
    """Nightly (FR-AI-07): the window moves and new content appears even without play."""
    from apps.children.models import ChildProfile, ChildStatus

    from .services import analyze_child as run
    from .services import expire_and_purge

    expire_and_purge()
    count = 0
    for child in ChildProfile.objects.filter(
        deleted_at__isnull=True, status=ChildStatus.ACTIVE
    ).iterator():
        run(child)
        count += 1
    return count
