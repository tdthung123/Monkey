from django.db.models import Prefetch

from apps.learning.models import ContentStatus
from apps.learning.selectors import overlaps_age

from .models import Game, GameLevel


def published_games(lo: int, hi: int):
    return (
        Game.objects.filter(
            overlaps_age(lo, hi),
            status=ContentStatus.PUBLISHED,
            skill__category__is_active=True,
        )
        .select_related("skill", "skill__category", "cover_image", "instruction_audio")
        .prefetch_related(Prefetch("levels", queryset=GameLevel.objects.order_by("level_number")))
    )
