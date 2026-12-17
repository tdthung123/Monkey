from django.urls import path

from . import views as v

urlpatterns = [
    path("teacher/classrooms", v.ClassroomListView.as_view(), name="teacher-classrooms"),
    path(
        "teacher/classrooms/<uuid:classroom_id>",
        v.ClassroomDetailView.as_view(),
        name="teacher-classroom",
    ),
    path(
        "teacher/classrooms/<uuid:classroom_id>/join-code/rotate",
        v.JoinCodeRotateView.as_view(),
        name="teacher-join-code",
    ),
    path(
        "teacher/classrooms/<uuid:classroom_id>/invitations",
        v.InvitationListView.as_view(),
        name="teacher-invitations",
    ),
    path(
        "teacher/invitations/<uuid:invitation_id>/cancel",
        v.InvitationCancelView.as_view(),
        name="teacher-invitation-cancel",
    ),
    path(
        "teacher/classrooms/<uuid:classroom_id>/members",
        v.MemberListView.as_view(),
        name="teacher-members",
    ),
    path(
        "teacher/classrooms/<uuid:classroom_id>/members/<uuid:member_id>",
        v.MemberDetailView.as_view(),
        name="teacher-member",
    ),
    path(
        "teacher/classrooms/<uuid:classroom_id>/assignments",
        v.AssignmentListView.as_view(),
        name="teacher-assignments",
    ),
    path(
        "teacher/assignments/<uuid:assignment_id>",
        v.AssignmentDetailView.as_view(),
        name="teacher-assignment",
    ),
    path(
        "teacher/assignments/<uuid:assignment_id>/results",
        v.AssignmentResultsView.as_view(),
        name="teacher-assignment-results",
    ),
    path(
        "teacher/classrooms/<uuid:classroom_id>/report",
        v.ClassroomReportView.as_view(),
        name="teacher-classroom-report",
    ),
    path("teacher/content", v.TeacherContentListView.as_view(), name="teacher-content"),
    path(
        "teacher/content/<str:kind>/<uuid:content_id>",
        v.TeacherContentDetailView.as_view(),
        name="teacher-content-detail",
    ),
    path("parent/invitations", v.ParentInvitationListView.as_view(), name="parent-invitations"),
    path(
        "parent/invitations/<uuid:invitation_id>/accept",
        v.ParentInvitationAcceptView.as_view(),
        name="parent-invitation-accept",
    ),
    path(
        "parent/invitations/<uuid:invitation_id>/reject",
        v.ParentInvitationRejectView.as_view(),
        name="parent-invitation-reject",
    ),
    path("parent/classrooms/join", v.ParentJoinView.as_view(), name="parent-join"),
    path(
        "parent/classrooms/join/confirm",
        v.ParentJoinConfirmView.as_view(),
        name="parent-join-confirm",
    ),
    path(
        "parent/teacher-permissions",
        v.ParentPermissionListView.as_view(),
        name="parent-permissions",
    ),
    path(
        "parent/teacher-permissions/<uuid:permission_id>",
        v.ParentPermissionDetailView.as_view(),
        name="parent-permission",
    ),
    path(
        "parent/teacher-permissions/<uuid:permission_id>/revoke",
        v.ParentPermissionRevokeView.as_view(),
        name="parent-permission-revoke",
    ),
    path("child/assignments", v.ChildAssignmentListView.as_view(), name="child-assignments"),
]
