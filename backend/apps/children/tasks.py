from celery import shared_task


@shared_task(name="children.purge_deleted_children")
def purge_deleted_children() -> int:
    from .services import purge_deleted_children as purge

    return purge()
