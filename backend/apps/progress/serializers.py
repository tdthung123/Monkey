from rest_framework import serializers

from .models import ResultStatus

MAX_ITEMS = 50


class GameSessionCreateSerializer(serializers.Serializer):
    game_id = serializers.UUIDField()
    level_id = serializers.UUIDField()
    client_meta = serializers.DictField(required=False, default=dict)

    def validate_client_meta(self, value):
        if len(str(value)) > 500:
            raise serializers.ValidationError("client_meta quá lớn (tối đa 500 ký tự).")
        return value


class GameSessionUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=["abandoned"])


class GameSessionSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    game_id = serializers.UUIDField()
    level_id = serializers.UUIDField()
    status = serializers.CharField()
    started_at = serializers.DateTimeField()
    ended_at = serializers.DateTimeField(allow_null=True)


class AttemptItemSerializer(serializers.Serializer):
    content_ref = serializers.CharField(max_length=64)
    answer = serializers.JSONField()
    tries = serializers.IntegerField(min_value=1, max_value=20)
    hint_used = serializers.BooleanField(default=False)
    ms = serializers.IntegerField(min_value=0, max_value=600_000)


class AttemptSerializer(serializers.Serializer):
    client_attempt_id = serializers.UUIDField()
    lesson_id = serializers.UUIDField(required=False, allow_null=True)
    game_id = serializers.UUIDField(required=False, allow_null=True)
    game_session_id = serializers.UUIDField(required=False, allow_null=True)
    assignment_id = serializers.UUIDField(required=False, allow_null=True)
    status = serializers.ChoiceField(choices=ResultStatus.choices)
    started_at = serializers.DateTimeField()
    completed_at = serializers.DateTimeField()
    items = AttemptItemSerializer(many=True, min_length=1, max_length=MAX_ITEMS)

    def validate(self, attrs):
        if bool(attrs.get("lesson_id")) == bool(attrs.get("game_session_id")):
            raise serializers.ValidationError(
                "Gửi đúng một trong hai: lesson_id (bài học) hoặc game_session_id (trò chơi)."
            )
        return attrs


class AttemptResponseSerializer(serializers.Serializer):
    result_id = serializers.IntegerField()
    status = serializers.CharField()
    participation_only = serializers.BooleanField()
    total_items = serializers.IntegerField()
    correct_items = serializers.IntegerField(allow_null=True)
    sticker = serializers.DictField(allow_null=True)
    next = serializers.DictField(allow_null=True)


PERIODS = ("day", "week", "month")


class RangeSerializer(serializers.Serializer):
    # "from" is a Python keyword, so the field is declared through the class namespace.
    vars()["from"] = serializers.DateField(required=False)
    to = serializers.DateField(required=False)


class TimeseriesQuerySerializer(RangeSerializer):
    period = serializers.ChoiceField(choices=PERIODS, default="day")
    skill = serializers.CharField(required=False, max_length=50)


class ResultsQuerySerializer(RangeSerializer):
    type = serializers.ChoiceField(choices=["lesson", "game"], required=False)
    category = serializers.CharField(required=False, max_length=30)
