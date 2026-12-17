"""Teacher views over class data: aggregated, never a public ranking of children (FR-TEA-08)."""

from collections import Counter, defaultdict
from datetime import timedelta

from django.utils import timezone

from apps.progress.models import LearningResult, ResultStatus, SkillLevel, SkillProgress
from apps.progress.reports import _bucket, _local_date, day_bounds

from .models import AssignmentStatus, MemberStatus, PermissionStatus
from .services import eligible_children

ACTIVE_WINDOW_DAYS = 30
WEEKS_IN_REPORT = 8


def assignment_results(assignment) -> list[dict]:
    rows = []
    for member in eligible_children(assignment):
        results = LearningResult.objects.filter(
            child=member.child, assignment=assignment, status=ResultStatus.COMPLETED
        ).order_by("-completed_at")
        latest = results.first()
        row = {
            "member_id": str(member.pk),
            "display_name": member.display_name_in_class,
            "completed": latest is not None,
            "completed_at": latest.completed_at if latest else None,
        }
        if member.permission.can_view_details and latest is not None:
            row.update(correct_items=latest.correct_items, total_items=latest.total_items)
        rows.append(row)
    return rows


def classroom_report(classroom) -> dict:
    members = list(
        classroom.members.filter(
            status=MemberStatus.ACTIVE, permission__status=PermissionStatus.APPROVED
        ).select_related("permission")
    )
    progress_ids = [m.child_id for m in members if m.permission.can_view_progress]
    since = timezone.now() - timedelta(days=ACTIVE_WINDOW_DAYS)
    active = set(
        LearningResult.objects.filter(
            child_id__in=progress_ids, completed_at__gte=since, status=ResultStatus.COMPLETED
        ).values_list("child_id", flat=True)
    )
    assignments = []
    for assignment in classroom.assignments.filter(status=AssignmentStatus.ACTIVE):
        eligible = eligible_children(assignment)
        done = set(
            LearningResult.objects.filter(
                assignment=assignment, status=ResultStatus.COMPLETED
            ).values_list("child_id", flat=True)
        )
        assignments.append(
            {
                "id": str(assignment.pk),
                "title": assignment.target.title,
                "due_date": assignment.due_date,
                "eligible": len(eligible),
                "completed": len({m.child_id for m in eligible} & done),
            }
        )
    levels: dict[str, Counter] = defaultdict(Counter)
    names = {}
    for row in SkillProgress.objects.filter(child_id__in=progress_ids).select_related("skill"):
        levels[row.skill.code][row.level] += 1
        names[row.skill.code] = row.skill.name
    skills = [
        {
            "skill": {"code": code, "name": names[code]},
            "children_by_level": {level: counts.get(level, 0) for level in SkillLevel.values},
        }
        for code, counts in sorted(
            levels.items(), key=lambda kv: (-kv[1].get(SkillLevel.EXPLORING, 0), kv[0])
        )
    ]
    return {
        "classroom_id": str(classroom.pk),
        "weekly": _weekly_participation(progress_ids),
        "members": len(members),
        "members_sharing_progress": len(progress_ids),
        "active_last_30_days": len(active),
        "assignments": assignments,
        # Counts per level only: no child is named or ranked here.
        "skills_to_practice": skills,
    }


def _weekly_participation(child_ids: list) -> list[dict]:
    """Children active and lessons/games completed per week (Monday start), class totals only."""
    this_week = _bucket(timezone.localdate(), "week")
    weeks = [this_week - timedelta(weeks=n) for n in range(WEEKS_IN_REPORT - 1, -1, -1)]
    start, end = day_bounds(weeks[0], timezone.localdate())
    rows = {w: {"children": set(), "results": 0} for w in weeks}
    for child_id, completed_at in LearningResult.objects.filter(
        child_id__in=child_ids,
        status=ResultStatus.COMPLETED,
        completed_at__gte=start,
        completed_at__lt=end,
    ).values_list("child_id", "completed_at"):
        row = rows[_bucket(_local_date(completed_at), "week")]
        row["children"].add(child_id)
        row["results"] += 1
    return [
        {
            "week_start": week.isoformat(),
            "active_children": len(rows[week]["children"]),
            "results": rows[week]["results"],
        }
        for week in weeks
    ]
