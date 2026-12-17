"""`child_deleted(sender, child, request)`: sent inside the deleting transaction so that
e.g. teacher permissions are revoked atomically (BR-04, Sprint 3)."""

from django.dispatch import Signal

child_deleted = Signal()
