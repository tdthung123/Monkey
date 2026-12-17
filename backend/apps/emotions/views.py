from django.db.models import Prefetch
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework.response import Response

from apps.core.i18n import localized
from apps.learning import presenters
from apps.learning.selectors import published_lessons
from apps.learning.views import ChildAreaView

from .content import NON_DIAGNOSTIC_NOTICE
from .models import Emotion, EmotionActivity


class ChildEmotionsView(ChildAreaView):
    @extend_schema(
        tags=["child-area"],
        responses=OpenApiTypes.OBJECT,
        summary="6 cảm xúc và các hoạt động đã xuất bản phù hợp độ tuổi",
    )
    def get(self, request):
        lo, hi = request.user.child.content_age_range()
        lessons = published_lessons(lo, hi)
        activities = EmotionActivity.objects.filter(lesson__in=lessons).select_related(
            "lesson", "lesson__skill"
        )
        emotions = Emotion.objects.prefetch_related(
            Prefetch("activities", queryset=activities, to_attr="visible_activities")
        )
        referenced = set()
        data = []
        for emotion in emotions:
            referenced |= {emotion.image_id, emotion.audio_id}
            items = []
            for activity in emotion.visible_activities:
                referenced.add(activity.lesson.cover_image_id)
                items.append(
                    {
                        **presenters.lesson_card(activity.lesson),
                        "activity_kind": activity.activity_kind,
                        "positive_behavior_tip": activity.positive_behavior_tip,
                    }
                )
            data.append(
                {
                    "code": emotion.code,
                    "name": localized(emotion, "name"),
                    "description": localized(emotion, "description"),
                    "image_id": str(emotion.image_id) if emotion.image_id else None,
                    "audio_id": str(emotion.audio_id) if emotion.audio_id else None,
                    "activities": items,
                }
            )
        return Response(
            {
                "notice": NON_DIAGNOSTIC_NOTICE,
                "emotions": data,
                "media": presenters.media_map(referenced),
            }
        )
