"""Curriculum sources: seeded catalogue, publishing rule, public endpoint."""

import datetime

import pytest
from django.core.exceptions import ValidationError
from django.core.management import call_command

from apps.accounts.models import Role
from apps.emotions.models import Emotion
from apps.learning import services
from apps.learning.models import (
    CurriculumItem,
    CurriculumSource,
    HomeActivity,
    LearningCategory,
    Skill,
    SourceStatus,
)

pytestmark = pytest.mark.django_db


def test_seeded_source_is_the_in_force_consolidated_curriculum():
    source = CurriculumSource.objects.get(code="gdmn_vbhn_01_2021")
    assert source.document_number == "01/VBHN-BGDĐT"
    assert source.issued_on == datetime.date(2021, 4, 13)
    assert source.status == SourceStatus.IN_FORCE
    assert source.items.count() == 26
    assert set(source.items.values_list("domain", flat=True)) == {
        "physical",
        "cognitive",
        "language",
        "socio_emotional",
        "aesthetic",
    }
    # The preschool (mẫu giáo) programme covers 3–6 years.
    assert all(36 <= i.min_age_months <= i.max_age_months <= 72 for i in source.items.all())


def test_every_catalogue_skill_cites_the_curriculum():
    skills = Skill.objects.filter(is_demo=False)
    assert skills.count() == 21
    assert set(skills.values_list("category__code", flat=True)) == {
        c.code for c in LearningCategory.objects.all()
    }
    for skill in skills:
        assert skill.curriculum_items.exists(), skill.code
    assert not Skill.objects.filter(category__code="emotions", is_assessable=True).exists()


def test_emotions_match_the_curriculum():
    codes = set(Emotion.objects.values_list("code", flat=True))
    assert codes == {"happy", "sad", "angry", "scared", "surprised"}


@pytest.fixture
def editor(make_user):
    return make_user(Role.ADMIN, email="editor@example.com")


def _activity(skill):
    return HomeActivity.objects.create(
        skill=skill, title="Đếm thìa", steps=["Đếm 3 cái thìa."], safety_note="Có người lớn."
    )


def test_content_for_unsourced_skill_cannot_be_reviewed(editor):
    skill = Skill.objects.create(
        category=LearningCategory.objects.get(code="math"), code="no_source", name="Không nguồn"
    )
    with pytest.raises(ValidationError, match="chưa gắn mục nào"):
        services.submit_for_review(_activity(skill), editor)


def test_repealed_source_is_not_enough(editor):
    old = CurriculumSource.objects.create(
        code="old",
        title="Văn bản cũ",
        document_number="23/2010/TT-BGDĐT",
        issuer="Bộ Giáo dục và Đào tạo",
        issued_on=datetime.date(2010, 7, 22),
        status=SourceStatus.REPEALED,
        url="https://example.org/old",
        accessed_on=datetime.date(2026, 12, 17),
    )
    item = CurriculumItem.objects.create(
        source=old, code="old_1", domain="cognitive", section_ref="Chuẩn 23", title="Số"
    )
    skill = Skill.objects.create(
        category=LearningCategory.objects.get(code="math"), code="old_skill", name="Cũ"
    )
    skill.curriculum_items.add(item)
    with pytest.raises(ValidationError, match="chưa gắn mục nào"):
        services.submit_for_review(_activity(skill), editor)


def test_sourced_skill_can_be_reviewed(editor):
    activity = _activity(Skill.objects.get(code="math_counting"))
    services.submit_for_review(activity, editor)
    activity.refresh_from_db()
    assert activity.status == "in_review"


def test_public_curriculum_endpoint(api):
    call_command("seed_demo_content", verbosity=0)
    response = api.get("/api/v1/public/curriculum")
    assert response.status_code == 200
    [source] = response.data
    assert source["document_number"] == "01/VBHN-BGDĐT"
    assert source["status"] == "in_force"
    items = {i["code"]: i for i in source["items"]}
    counting = items["gdmn_mg_2b_so_luong_dem"]
    assert counting["domain_name"] == "Phát triển nhận thức"
    assert "Tập hợp, số lượng" in counting["title"]
    skill_codes = [s["code"] for s in counting["skills"]]
    # Demo skills are never shown as curriculum-backed catalogue.
    assert skill_codes == ["math_counting"]
