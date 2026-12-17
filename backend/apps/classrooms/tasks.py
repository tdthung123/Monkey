from celery import shared_task


@shared_task(name="classrooms.expire_invitations")
def expire_invitations() -> int:
    from .services import expire_invitations as run

    return run()
