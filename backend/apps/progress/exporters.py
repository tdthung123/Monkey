"""Learning data of a parent's children for the personal data export (FR-PAR-07)."""

from .models import GameSession, LearningResult, SkillProgress


def export_learning(user) -> list:
    data = []
    for child_id in user.children.values_list("pk", flat=True):
        data.append(
            {
                "child_id": str(child_id),
                "results": list(
                    LearningResult.objects.filter(child_id=child_id)
                    .order_by("completed_at")
                    .values(
                        "id",
                        "lesson_id",
                        "game_id",
                        "status",
                        "total_items",
                        "correct_items",
                        "total_tries",
                        "hints_used",
                        "duration_ms",
                        "item_details",
                        "started_at",
                        "completed_at",
                    )
                ),
                "game_sessions": list(
                    GameSession.objects.filter(child_id=child_id)
                    .order_by("started_at")
                    .values("id", "game_id", "level_id", "status", "started_at", "ended_at")
                ),
                "skill_progress": list(
                    SkillProgress.objects.filter(child_id=child_id)
                    .order_by("skill__code")
                    .values(
                        "skill__code",
                        "level",
                        "attempts_count",
                        "items_total",
                        "items_correct",
                        "recent_accuracy",
                        "last_practiced_at",
                    )
                ),
            }
        )
    return data
