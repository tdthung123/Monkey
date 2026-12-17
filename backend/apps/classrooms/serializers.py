from rest_framework import serializers

from apps.children.models import AgeGroup

from .models import Assignment, Classroom, ClassroomInvitation, TeacherChildPermission


class ClassroomSerializer(serializers.ModelSerializer):
    active_members = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Classroom
        fields = [
            "id",
            "name",
            "school_year",
            "age_group",
            "join_code",
            "join_code_enabled",
            "status",
            "active_members",
            "created_at",
        ]
        read_only_fields = ["id", "join_code", "join_code_enabled", "status", "created_at"]


class ClassroomWriteSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=80)
    school_year = serializers.RegexField(r"^\d{4}-\d{4}$", required=False, allow_blank=True)
    age_group = serializers.ChoiceField(choices=AgeGroup.choices, required=False, allow_blank=True)


class JoinCodeSerializer(serializers.Serializer):
    enabled = serializers.BooleanField(required=False)


class InvitationCreateSerializer(serializers.Serializer):
    parent_email = serializers.EmailField(max_length=254)
    child_hint = serializers.CharField(max_length=30, required=False, allow_blank=True)


class InvitationSerializer(serializers.ModelSerializer):
    class Meta:
        model = ClassroomInvitation
        fields = ["id", "parent_email", "child_hint", "status", "expires_at", "created_at"]


class ScopesSerializer(serializers.Serializer):
    can_view_progress = serializers.BooleanField(default=False)
    can_view_details = serializers.BooleanField(default=False)
    can_assign = serializers.BooleanField(default=False)


class ScopesUpdateSerializer(serializers.Serializer):
    can_view_progress = serializers.BooleanField(required=False)
    can_view_details = serializers.BooleanField(required=False)
    can_assign = serializers.BooleanField(required=False)


class ConnectSerializer(serializers.Serializer):
    child_id = serializers.UUIDField()
    scopes = ScopesSerializer()
    display_name_in_class = serializers.CharField(max_length=30, required=False, allow_blank=True)


class JoinSerializer(serializers.Serializer):
    code = serializers.RegexField(r"^[A-Za-z0-9]{8}$")


class JoinConfirmSerializer(ConnectSerializer):
    code = serializers.RegexField(r"^[A-Za-z0-9]{8}$")


class PermissionSerializer(serializers.ModelSerializer):
    teacher_name = serializers.CharField(source="teacher.full_name")
    school_name = serializers.SerializerMethodField()
    classrooms = serializers.SerializerMethodField()

    class Meta:
        model = TeacherChildPermission
        fields = [
            "id",
            "child_id",
            "teacher_name",
            "school_name",
            "classrooms",
            "can_view_progress",
            "can_view_details",
            "can_assign",
            "status",
            "granted_at",
        ]

    def get_school_name(self, obj) -> str:
        profile = getattr(obj.teacher, "teacher_profile", None)
        return profile.school_name if profile else ""

    def get_classrooms(self, obj) -> list[dict]:
        return [
            {"id": str(m.classroom_id), "name": m.classroom.name}
            for m in obj.memberships.all()
            if m.status == "active"
        ]


class AssignmentWriteSerializer(serializers.Serializer):
    lesson_id = serializers.UUIDField(required=False, allow_null=True)
    game_id = serializers.UUIDField(required=False, allow_null=True)
    note = serializers.CharField(max_length=200, required=False, allow_blank=True)
    available_from = serializers.DateField(required=False)
    due_date = serializers.DateField(required=False, allow_null=True)
    child_ids = serializers.ListField(child=serializers.UUIDField(), required=False, max_length=60)

    def validate(self, attrs):
        if bool(attrs.get("lesson_id")) == bool(attrs.get("game_id")):
            raise serializers.ValidationError("Chọn đúng một bài học hoặc một trò chơi.")
        return attrs


class AssignmentUpdateSerializer(serializers.Serializer):
    note = serializers.CharField(max_length=200, required=False, allow_blank=True)
    due_date = serializers.DateField(required=False, allow_null=True)
    status = serializers.ChoiceField(choices=["closed"], required=False)


class AssignmentSerializer(serializers.ModelSerializer):
    target = serializers.SerializerMethodField()
    child_ids = serializers.SerializerMethodField()

    class Meta:
        model = Assignment
        fields = [
            "id",
            "classroom_id",
            "target",
            "note",
            "available_from",
            "due_date",
            "status",
            "child_ids",
            "created_at",
        ]

    def get_target(self, obj) -> dict:
        target = obj.target
        return {
            "type": "lesson" if obj.lesson_id else "game",
            "id": str(target.pk),
            "title": target.title,
        }

    def get_child_ids(self, obj) -> list[str]:
        return [str(t.child_id) for t in obj.targets.all()]
