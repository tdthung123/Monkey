from django.db import transaction

from apps.accounts.models import Role, User
from apps.accounts.services import auth as auth_service
from apps.core.audit import log_action

from .models import TeacherProfile, VerificationStatus


@transaction.atomic
def register_teacher(*, school_name: str, province: str = "", request=None, **user_fields) -> User:
    """Create a teacher account; it stays `pending` until an admin verifies it (UC-02)."""
    user = auth_service.register_user(role=Role.TEACHER, request=request, **user_fields)
    TeacherProfile.objects.create(user=user, school_name=school_name, province=province)
    return user


@transaction.atomic
def update_profile(profile: TeacherProfile, data: dict, request=None) -> TeacherProfile:
    """Changing the school of a verified teacher requires verification again."""
    profile = TeacherProfile.objects.select_for_update().get(pk=profile.pk)
    school_changed = "school_name" in data and data["school_name"] != profile.school_name
    for field, value in data.items():
        setattr(profile, field, value)
    if school_changed and profile.verification_status == VerificationStatus.VERIFIED:
        profile.verification_status = VerificationStatus.PENDING
        profile.verified_by = None
        profile.verified_at = None
    profile.save()
    log_action(
        "teacher.profile_update",
        actor=profile.user,
        request=request,
        target=profile,
        metadata={"fields": sorted(data), "reverification": school_changed},
    )
    return profile


def export_teacher_profile(user: User):
    profile = TeacherProfile.objects.filter(user=user).first()
    if profile is None:
        return None
    return {
        "school_name": profile.school_name,
        "province": profile.province,
        "verification_status": profile.verification_status,
        "verified_at": profile.verified_at,
    }
