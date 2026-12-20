"""Fixtures shared with the module test-suites, so the flows build data the same way."""

from apps.classrooms.tests.test_classrooms import (  # noqa: F401
    classroom,
    tclient,
    verified_teacher,
)
from apps.progress.tests.test_progress import content  # noqa: F401
