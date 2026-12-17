from celery import shared_task


@shared_task(name="notifications.purge_read")
def purge_read() -> int:
    from .services import purge_read as run

    return run()
