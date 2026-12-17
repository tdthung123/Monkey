"""Admin "Cấu hình AI" (doc 10, #95–97; FR-ADM-06): templates, rule settings, preview."""

from dataclasses import replace

from django.db import IntegrityError, transaction
from django.db.models import Max
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from ai_engine import engine, explanation, rules, scenarios
from ai_engine.settings import KEYS, RuleSettings, check_consistency, validate_value
from apps.admin_api.groups import EDITOR, REVIEWER
from apps.admin_api.views import AdminView, _by_method
from apps.core.audit import log_action
from apps.core.exceptions import ConflictError

from . import settings_store
from .models import AIExplanationTemplate, AIRuleSetting, Audience, TemplateStatus

_ANY = OpenApiTypes.OBJECT

REASON_LABELS = {
    rules.PRACTICE_MORE: "Đang làm quen – nên luyện thêm",
    rules.KEEP_GOING: "Đang tiến bộ – tiếp tục",
    rules.LEVEL_UP: "Đã thành thạo – sang kỹ năng tiếp theo",
    rules.REFRESH: "Lâu chưa luyện – ôn lại nhẹ",
    rules.GOAL_FOCUS: "Lĩnh vực phụ huynh ưu tiên, bé luyện ít",
    rules.EXPLORE_NEW: "Lĩnh vực bé chưa thử",
    rules.INSUFFICIENT_DATA: "Chưa đủ dữ liệu – không nhận xét",
    rules.AGE_PATH: "Chưa bật phân tích AI – gợi ý theo tuổi",
}

SETTING_LABELS = {
    "window_days": "Cửa sổ phân tích (ngày)",
    "half_life_days": "Nửa đời trọng số thời gian (ngày)",
    "min_attempts": "Số lượt tối thiểu để nhận xét",
    "min_items": "Số câu tối thiểu để nhận xét",
    "exploring_below": "Dưới tỷ lệ đúng này là 'Đang làm quen'",
    "mastery_threshold": "Từ tỷ lệ đúng này có thể là 'Đã thành thạo'",
    "mastery_first_try_rate": "Tỷ lệ đúng ngay lần đầu để 'Đã thành thạo'",
    "mastery_min_days": "Số ngày luyện khác nhau để 'Đã thành thạo'",
    "refresh_after_days": "Sau số ngày này không luyện thì gợi ý ôn lại",
    "recent_exclude_hours": "Không gợi ý lại bài vừa làm trong (giờ)",
    "max_per_category": "Tối đa đề xuất cùng lĩnh vực",
    "child_count": "Số gợi ý trên màn hình của bé",
    "parent_count": "Số gợi ý cho phụ huynh",
    "weights": "Trọng số xếp hạng (need, goal, staleness, novelty; tổng = 1)",
    "banned_terms": "Từ ngữ cấm",
}


def template_data(t: AIExplanationTemplate) -> dict:
    return {
        "id": str(t.pk),
        "reason_code": t.reason_code,
        "audience": t.audience,
        "locale": t.locale,
        "template_text": t.template_text,
        "version": t.version,
        "status": t.status,
        "created_by": str(t.created_by_id) if t.created_by_id else None,
        "approved_by": str(t.approved_by_id) if t.approved_by_id else None,
        "approved_at": t.approved_at,
        "created_at": t.created_at,
        "updated_at": t.updated_at,
    }


def _check_text(text: str) -> None:
    problems = explanation.validate_template(text, settings_store.active_settings()[0].banned_terms)
    if problems:
        raise ValidationError({"template_text": problems})


class TemplateSerializer(serializers.Serializer):
    reason_code = serializers.ChoiceField(choices=rules.REASON_CODES)
    audience = serializers.ChoiceField(choices=Audience.values)
    locale = serializers.ChoiceField(choices=["vi", "en"], default="vi")
    template_text = serializers.CharField(max_length=600, trim_whitespace=True)


class TemplateTextSerializer(serializers.Serializer):
    template_text = serializers.CharField(max_length=600, trim_whitespace=True)


class TemplateListView(AdminView):
    admin_groups_by_method = _by_method((EDITOR, REVIEWER), (EDITOR,))

    @extend_schema(tags=["admin-ai"], responses=_ANY, summary="Mẫu câu giải thích AI")
    def get(self, request):
        rows = AIExplanationTemplate.objects.select_related(None)
        return Response(
            {
                "reasons": [{"code": c, "label": REASON_LABELS[c]} for c in rules.REASON_CODES],
                "variables": [{"name": k, "label": v} for k, v in explanation.VARIABLES.items()],
                "results": [template_data(t) for t in rows],
            }
        )

    @extend_schema(
        tags=["admin-ai"],
        request=TemplateSerializer,
        responses={201: _ANY},
        summary="Tạo phiên bản nháp mới của một mẫu câu",
    )
    def post(self, request):
        serializer = TemplateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        _check_text(data["template_text"])
        with transaction.atomic():
            last = (
                AIExplanationTemplate.objects.select_for_update()
                .filter(
                    reason_code=data["reason_code"],
                    audience=data["audience"],
                    locale=data["locale"],
                )
                .aggregate(v=Max("version"))["v"]
            )
            template = AIExplanationTemplate.objects.create(
                **data, version=(last or 0) + 1, created_by=request.user
            )
        log_action("ai_template.create", actor=request.user, request=request, target=template)
        return Response(template_data(template), status=status.HTTP_201_CREATED)


class TemplateDetailView(AdminView):
    admin_groups_by_method = _by_method((EDITOR, REVIEWER), (EDITOR,))

    @extend_schema(
        tags=["admin-ai"],
        request=TemplateTextSerializer,
        responses=_ANY,
        summary="Sửa bản nháp (bản đã duyệt thì tạo phiên bản mới)",
    )
    def patch(self, request, template_id):
        template = get_object_or_404(AIExplanationTemplate, pk=template_id)
        if template.status != TemplateStatus.DRAFT:
            raise ConflictError("Chỉ sửa được bản nháp. Hãy tạo phiên bản mới.")
        serializer = TemplateTextSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        _check_text(serializer.validated_data["template_text"])
        template.template_text = serializer.validated_data["template_text"]
        template.save(update_fields=["template_text", "updated_at"])
        log_action("ai_template.update", actor=request.user, request=request, target=template)
        return Response(template_data(template))

    @extend_schema(tags=["admin-ai"], responses={204: None}, summary="Xóa bản nháp")
    def delete(self, request, template_id):
        template = get_object_or_404(AIExplanationTemplate, pk=template_id)
        if template.status != TemplateStatus.DRAFT:
            raise ConflictError("Chỉ xóa được bản nháp.")
        log_action("ai_template.delete", actor=request.user, request=request, target=template)
        template.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class TemplateActionView(AdminView):
    admin_groups = (REVIEWER,)

    @extend_schema(
        tags=["admin-ai"],
        request=None,
        responses=_ANY,
        operation_id="admin_ai_template_action",
        summary="Duyệt (thay bản đang dùng) hoặc ngừng dùng một mẫu câu",
    )
    def post(self, request, template_id, action):
        template = get_object_or_404(AIExplanationTemplate, pk=template_id)
        now = timezone.now()
        if action == "approve":
            if template.status != TemplateStatus.DRAFT:
                raise ConflictError("Chỉ duyệt được bản nháp.")
            _check_text(template.template_text)
            with transaction.atomic():
                AIExplanationTemplate.objects.filter(
                    reason_code=template.reason_code,
                    audience=template.audience,
                    locale=template.locale,
                    status=TemplateStatus.APPROVED,
                ).update(status=TemplateStatus.RETIRED, updated_at=now)
                template.status = TemplateStatus.APPROVED
                template.approved_by = request.user
                template.approved_at = now
                try:
                    template.save()
                except IntegrityError as exc:  # pragma: no cover - concurrent approval
                    raise ConflictError("Mẫu câu vừa được người khác duyệt.") from exc
        elif action == "retire":
            if template.status != TemplateStatus.APPROVED:
                raise ConflictError("Chỉ ngừng dùng được bản đang dùng.")
            template.status = TemplateStatus.RETIRED
            template.save(update_fields=["status", "updated_at"])
        else:
            raise ValidationError({"action": ["Hành động không hợp lệ."]})
        settings_store.clear()
        log_action(f"ai_template.{action}", actor=request.user, request=request, target=template)
        return Response(template_data(template))


def _settings_rows():
    settings, versions = settings_store.active_settings()
    current = settings.as_dict()
    default = RuleSettings().as_dict()
    active = {
        r.key: r for r in AIRuleSetting.objects.filter(is_active=True).select_related("updated_by")
    }
    out = []
    for key in KEYS:
        row = active.get(key)
        out.append(
            {
                "key": key,
                "label": SETTING_LABELS[key],
                "value": current[key],
                "default": default[key],
                "version": versions.get(key, 0),
                "updated_at": row.created_at if row else None,
                "updated_by": row.updated_by.full_name if row and row.updated_by else None,
            }
        )
    return out


class SettingSerializer(serializers.Serializer):
    key = serializers.ChoiceField(choices=KEYS)
    value = serializers.JSONField()


class SettingsView(AdminView):
    admin_groups = ()  # Super Admin only

    @extend_schema(tags=["admin-ai"], responses=_ANY, summary="Ngưỡng, trọng số, từ cấm")
    def get(self, request):
        return Response({"results": _settings_rows()})

    @extend_schema(
        tags=["admin-ai"],
        request=SettingSerializer,
        responses=_ANY,
        summary="Đổi một tham số (tạo phiên bản mới, áp dụng ngay)",
    )
    def post(self, request):
        serializer = SettingSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        key = serializer.validated_data["key"]
        try:
            value = validate_value(key, serializer.validated_data["value"])
            current = settings_store.active_settings()[0]
            check_consistency(
                replace(current, **{key: tuple(value) if key == "banned_terms" else value})
            )
        except ValueError as exc:
            raise ValidationError({"value": [str(exc)]}) from exc
        with transaction.atomic():
            rows = AIRuleSetting.objects.select_for_update().filter(key=key)
            last = rows.aggregate(v=Max("version"))["v"] or 0
            previous = rows.filter(is_active=True).first()
            rows.filter(is_active=True).update(is_active=False)
            row = AIRuleSetting.objects.create(
                key=key, value=value, version=last + 1, is_active=True, updated_by=request.user
            )
        settings_store.clear()
        log_action(
            "ai_settings.update",
            actor=request.user,
            request=request,
            target=row,
            metadata={
                "key": key,
                "version": row.version,
                "previous": previous.value if previous else None,
                "value": value,
            },
        )
        return Response({"results": _settings_rows()})


class PreviewSerializer(serializers.Serializer):
    settings = serializers.DictField(required=False, default=dict)
    template_id = serializers.UUIDField(required=False)


def _rec_data(rec) -> dict:
    return {
        "rec_type": rec.rec_type,
        "target_id": rec.target_id,
        "target_title": rec.target_title,
        "reason_code": rec.reason_code,
        "priority": rec.priority,
        "data_sufficiency": rec.data_sufficiency,
        "explanation": rec.explanation,
        "explanation_source": rec.explanation_source,
    }


class PreviewView(AdminView):
    admin_groups = ()  # Super Admin only

    @extend_schema(
        tags=["admin-ai"],
        request=PreviewSerializer,
        responses=_ANY,
        summary="Chạy thử quy tắc trên bộ kịch bản cố định (không ghi CSDL)",
    )
    def post(self, request):
        serializer = PreviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        settings = settings_store.active_settings()[0]
        overrides = {}
        try:
            for key, value in serializer.validated_data["settings"].items():
                value = validate_value(key, value)
                overrides[key] = tuple(value) if key == "banned_terms" else value
            settings = replace(settings, **overrides)
            check_consistency(settings)
        except ValueError as exc:
            raise ValidationError({"settings": [str(exc)]}) from exc
        templates = {k: v[0] for k, v in settings_store.approved_templates("vi").items()}
        draft = None
        if serializer.validated_data.get("template_id"):
            draft = get_object_or_404(
                AIExplanationTemplate, pk=serializer.validated_data["template_id"]
            )
            templates[(draft.reason_code, draft.audience)] = draft.template_text
        results = []
        for scenario in scenarios.SCENARIOS:
            result = engine.run(scenario.ctx, settings, templates)
            problems = scenarios.check(scenario, result, settings)
            results.append(
                {
                    "key": scenario.key,
                    "title": scenario.title,
                    "passed": not problems,
                    "problems": problems,
                    "parent": [_rec_data(r) for r in result["parent"]],
                    "child": [_rec_data(r) for r in result["child"]],
                }
            )
        return Response(
            {
                "passed": all(r["passed"] for r in results),
                "template": template_data(draft) if draft else None,
                "scenarios": results,
            }
        )
