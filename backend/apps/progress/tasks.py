from celery import shared_task


@shared_task(name="progress.abandon_stale_sessions")
def abandon_stale_sessions() -> int:
    from .services import abandon_stale_sessions as run

    return run()


@shared_task(name="progress.recompute_skill_progress")
def recompute_skill_progress() -> int:
    """Nightly: the 30-day window moves even when a child does not play."""
    from apps.children.models import ChildProfile

    from .models import SkillProgress
    from .services import recompute_all

    child_ids = SkillProgress.objects.values_list("child_id", flat=True).distinct()
    count = 0
    for child in ChildProfile.objects.filter(pk__in=child_ids, deleted_at__isnull=True):
        recompute_all(child)
        count += 1
    return count
