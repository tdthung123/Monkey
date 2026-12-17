"""Domain signals other apps subscribe to.

- `consent_withdrawn(sender, consent, request)`: e.g. `classrooms` revokes teacher
  permissions when `teacher_sharing` is withdrawn (BR-04), `recommendations` stops AI
  analysis when `ai_analysis` is withdrawn (FR-AI-11).
- `user_deleting(sender, user)`: sent right before an account is hard-deleted.
"""

from django.dispatch import Signal

consent_granted = Signal()
consent_withdrawn = Signal()
user_deleting = Signal()
