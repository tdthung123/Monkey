from django.db import models
from django.db.models import Q

from apps.core.models import UUIDModel
from apps.learning.models import InteractionType, MediaAsset, PublishableContent, Skill


class GameType(models.TextChoices):
    JIGSAW = "jigsaw", "Ghép hình"
    FIND_CORRECT = "find_correct", "Tìm hình ảnh đúng"
    COUNTING = "counting", "Đếm số lượng"
    COLOR_RECOGNITION = "color_recognition", "Nhận diện màu sắc"
    SHAPE_RECOGNITION = "shape_recognition", "Nhận diện hình dạng"
    LETTER_PICTURE_MATCH = "letter_picture_match", "Ghép chữ với hình ảnh"
    SPOT_DIFFERENCE = "spot_difference", "Tìm điểm khác biệt"
    MEMORY = "memory", "Ghi nhớ hình ảnh"
    SORTING = "sorting", "Phân loại đồ vật"
    EMOTION_RECOGNITION = "emotion_recognition", "Nhận diện cảm xúc"


# Every game reuses one of the 8 shared interaction runners (doc 11).
GAME_INTERACTION = {
    GameType.JIGSAW: InteractionType.JIGSAW,
    GameType.FIND_CORRECT: InteractionType.CHOOSE_CORRECT,
    GameType.COUNTING: InteractionType.COUNTING,
    GameType.COLOR_RECOGNITION: InteractionType.CHOOSE_CORRECT,
    GameType.SHAPE_RECOGNITION: InteractionType.CHOOSE_CORRECT,
    GameType.LETTER_PICTURE_MATCH: InteractionType.DRAG_MATCH,
    GameType.SPOT_DIFFERENCE: InteractionType.SPOT_DIFFERENCE,
    GameType.MEMORY: InteractionType.MEMORY_FLIP,
    GameType.SORTING: InteractionType.SORTING,
    GameType.EMOTION_RECOGNITION: InteractionType.CHOOSE_CORRECT,
}


class Game(PublishableContent):
    skill = models.ForeignKey(Skill, on_delete=models.RESTRICT, related_name="games")
    game_type = models.CharField(max_length=24, choices=GameType.choices)
    instruction_audio = models.ForeignKey(
        MediaAsset, null=True, blank=True, on_delete=models.RESTRICT, related_name="+"
    )
    cover_image = models.ForeignKey(
        MediaAsset, null=True, blank=True, on_delete=models.RESTRICT, related_name="+"
    )

    class Meta:
        db_table = "games"
        ordering = ["title"]
        constraints = [
            *PublishableContent.content_constraints("game"),
            models.CheckConstraint(
                condition=Q(game_type__in=GameType.values), name="game_type_valid"
            ),
        ]
        indexes = [
            models.Index(fields=["status", "skill"], name="game_status_skill_ix"),
            models.Index(
                fields=["status", "min_age_months", "max_age_months"], name="game_status_age_ix"
            ),
        ]

    @property
    def interaction_type(self) -> str:
        return GAME_INTERACTION[self.game_type]


class GameLevel(UUIDModel):
    """`config` = {"items": [<config of the game's interaction type, with "id">, ...]}."""

    game = models.ForeignKey(Game, on_delete=models.CASCADE, related_name="levels")
    level_number = models.PositiveSmallIntegerField()
    difficulty = models.PositiveSmallIntegerField(default=1)
    items_count = models.PositiveSmallIntegerField()
    config = models.JSONField()

    class Meta:
        db_table = "game_levels"
        ordering = ["game", "level_number"]
        constraints = [
            models.UniqueConstraint(fields=["game", "level_number"], name="game_level_number_uq"),
            models.CheckConstraint(condition=Q(level_number__gte=1), name="game_level_number_min"),
            models.CheckConstraint(
                condition=Q(items_count__gte=1) & Q(items_count__lte=30),
                name="game_level_items_1_30",
            ),
            models.CheckConstraint(
                condition=Q(difficulty__gte=1) & Q(difficulty__lte=3),
                name="game_level_difficulty_1_3",
            ),
        ]

    def __str__(self):
        return f"{self.game_id} L{self.level_number}"

    def clean(self):
        from .services import validate_level_config

        validate_level_config(self.game.game_type, self.config, self.items_count)
