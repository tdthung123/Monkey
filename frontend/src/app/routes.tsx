import type { ComponentType } from 'react';
import type { RouteObject } from 'react-router';

import { FullPageSpinner } from '@/design-system';

import { GuestOnly, RequireChildMode, RequireRole } from '@/features/auth/guards';
import { AuthLayout } from '@/layouts/AuthLayout';
import { PublicLayout } from '@/layouts/PublicLayout';
import {
  AdminLayout,
  ParentLayout,
  TeacherLayout,
  TeacherVerifiedGate,
} from '@/layouts/RoleLayouts';
import { NotFoundPage, RouteErrorPage } from '@/pages/public/ErrorPages';
import { HomePage } from '@/pages/public/HomePage';
import {
  FaqPage,
  ForParentsPage,
  ForTeachersPage,
  PrivacyPage,
  TermsPage,
} from '@/pages/public/InfoPages';

/** Code-split a screen: signed-in areas and auth forms load on demand. */
function page<M>(load: () => Promise<M>, pick: (module: M) => ComponentType) {
  return async () => ({ Component: pick(await load()) });
}

/**
 * URL map. Paths used in backend emails/settings must not change:
 * /xac-minh-email, /dat-lai-mat-khau, /dieu-khoan, /chinh-sach-quyen-rieng-tu.
 */
export const routes: RouteObject[] = [
  {
    errorElement: <RouteErrorPage />,
    hydrateFallbackElement: <FullPageSpinner />,
    children: [
      {
        element: <PublicLayout />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'danh-cho-phu-huynh', element: <ForParentsPage /> },
          { path: 'danh-cho-giao-vien', element: <ForTeachersPage /> },
          { path: 'chinh-sach-quyen-rieng-tu', element: <PrivacyPage /> },
          { path: 'dieu-khoan', element: <TermsPage /> },
          { path: 'hoi-dap', element: <FaqPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      {
        element: <AuthLayout />,
        children: [
          {
            element: <GuestOnly />,
            children: [
              {
                path: 'dang-nhap',
                lazy: page(
                  () => import('@/pages/auth/LoginPage'),
                  (m) => m.LoginPage,
                ),
              },
              {
                path: 'dang-ky',
                lazy: page(
                  () => import('@/pages/auth/RegisterPage'),
                  (m) => m.RegisterParentPage,
                ),
              },
              {
                path: 'dang-ky-giao-vien',
                lazy: page(
                  () => import('@/pages/auth/RegisterPage'),
                  (m) => m.RegisterTeacherPage,
                ),
              },
              {
                path: 'quen-mat-khau',
                lazy: page(
                  () => import('@/pages/auth/ForgotPasswordPage'),
                  (m) => m.ForgotPasswordPage,
                ),
              },
            ],
          },
          // Reachable signed in or not (links from emails).
          {
            path: 'kiem-tra-email',
            lazy: page(
              () => import('@/pages/auth/CheckEmailPage'),
              (m) => m.CheckEmailPage,
            ),
          },
          {
            path: 'xac-minh-email',
            lazy: page(
              () => import('@/pages/auth/VerifyEmailPage'),
              (m) => m.VerifyEmailPage,
            ),
          },
          {
            path: 'dat-lai-mat-khau',
            lazy: page(
              () => import('@/pages/auth/ResetPasswordPage'),
              (m) => m.ResetPasswordPage,
            ),
          },
        ],
      },
      {
        path: 'phu-huynh',
        element: <RequireRole roles={['parent']} />,
        children: [
          {
            element: <ParentLayout />,
            children: [
              {
                index: true,
                lazy: page(
                  () => import('@/pages/parent/ParentHomePage'),
                  (m) => m.ParentHomePage,
                ),
              },
              {
                path: 'cho-be-hoc',
                lazy: page(
                  () => import('@/pages/parent/ChooseChildPage'),
                  (m) => m.ChooseChildPage,
                ),
              },
              {
                path: 'bat-dau',
                lazy: page(
                  () => import('@/pages/parent/OnboardingPage'),
                  (m) => m.OnboardingPage,
                ),
              },
              {
                path: 'tre',
                lazy: page(
                  () => import('@/pages/parent/ChildrenPage'),
                  (m) => m.ChildrenPage,
                ),
              },
              {
                path: 'tre/them',
                lazy: page(
                  () => import('@/pages/parent/ChildEditPages'),
                  (m) => m.ChildNewPage,
                ),
              },
              {
                path: 'tre/:childId',
                lazy: page(
                  () => import('@/pages/parent/ChildProgressPage'),
                  (m) => m.ChildProgressPage,
                ),
              },
              {
                path: 'tre/:childId/goi-y',
                lazy: page(
                  () => import('@/pages/parent/RecommendationsPage'),
                  (m) => m.RecommendationsPage,
                ),
              },
              {
                path: 'tre/:childId/sua',
                lazy: page(
                  () => import('@/pages/parent/ChildEditPages'),
                  (m) => m.ChildEditPage,
                ),
              },
              {
                path: 'tre/:childId/luot-hoc/:resultId',
                lazy: page(
                  () => import('@/pages/parent/ChildProgressPage'),
                  (m) => m.ResultPage,
                ),
              },
              {
                path: 'hoat-dong',
                lazy: page(
                  () => import('@/pages/shared/HomeActivitiesPages'),
                  (m) => m.ParentHomeActivitiesPage,
                ),
              },
              {
                path: 'hoat-dong/:activityId',
                lazy: page(
                  () => import('@/pages/shared/HomeActivitiesPages'),
                  (m) => m.ParentHomeActivityDetailPage,
                ),
              },
              {
                path: 'giao-vien',
                lazy: page(
                  () => import('@/pages/parent/TeachersPage'),
                  (m) => m.TeachersPage,
                ),
              },
              {
                path: 'loi-moi',
                lazy: page(
                  () => import('@/pages/parent/TeachersPage'),
                  (m) => m.TeachersPage,
                ),
              },
              {
                path: 'thong-bao',
                lazy: page(
                  () => import('@/pages/shared/NotificationsPage'),
                  (m) => m.NotificationsPage,
                ),
              },
              {
                path: 'cai-dat',
                lazy: page(
                  () => import('@/pages/shared/AccountSettingsPage'),
                  (m) => m.AccountSettingsPage,
                ),
              },
              {
                path: 'quyen-rieng-tu',
                lazy: page(
                  () => import('@/pages/parent/PrivacyDataPage'),
                  (m) => m.PrivacyDataPage,
                ),
              },
            ],
          },
        ],
      },
      {
        path: 'giao-vien',
        element: <RequireRole roles={['teacher']} />,
        children: [
          {
            path: 'cho-xac-minh',
            lazy: page(
              () => import('@/pages/teacher/TeacherPendingPage'),
              (m) => m.TeacherPendingPage,
            ),
          },
          {
            element: <TeacherVerifiedGate />,
            children: [
              {
                element: <TeacherLayout />,
                children: [
                  {
                    index: true,
                    lazy: page(
                      () => import('@/pages/teacher/TeacherHomePage'),
                      (m) => m.TeacherHomePage,
                    ),
                  },
                  {
                    path: 'lop/:classroomId',
                    lazy: page(
                      () => import('@/pages/teacher/ClassroomPage'),
                      (m) => m.ClassroomPage,
                    ),
                  },
                  {
                    path: 'lop/:classroomId/giao-bai',
                    lazy: page(
                      () => import('@/pages/teacher/AssignPage'),
                      (m) => m.AssignPage,
                    ),
                  },
                  {
                    path: 'lop/:classroomId/bai-giao/:assignmentId',
                    lazy: page(
                      () => import('@/pages/teacher/AssignmentResultsPage'),
                      (m) => m.AssignmentResultsPage,
                    ),
                  },
                  {
                    path: 'lop/:classroomId/tre/:childId',
                    lazy: page(
                      () => import('@/pages/teacher/StudentProgressPages'),
                      (m) => m.StudentProgressPage,
                    ),
                  },
                  {
                    path: 'lop/:classroomId/tre/:childId/luot-hoc/:resultId',
                    lazy: page(
                      () => import('@/pages/teacher/StudentProgressPages'),
                      (m) => m.StudentResultPage,
                    ),
                  },
                  {
                    path: 'hoat-dong',
                    lazy: page(
                      () => import('@/pages/shared/HomeActivitiesPages'),
                      (m) => m.TeacherHomeActivitiesPage,
                    ),
                  },
                  {
                    path: 'hoat-dong/:activityId',
                    lazy: page(
                      () => import('@/pages/shared/HomeActivitiesPages'),
                      (m) => m.TeacherHomeActivityDetailPage,
                    ),
                  },
                  {
                    path: 'thong-bao',
                    lazy: page(
                      () => import('@/pages/shared/NotificationsPage'),
                      (m) => m.NotificationsPage,
                    ),
                  },
                  {
                    path: 'ho-so',
                    lazy: page(
                      () => import('@/pages/teacher/TeacherProfilePage'),
                      (m) => m.TeacherProfilePage,
                    ),
                  },
                  {
                    path: 'cai-dat',
                    lazy: page(
                      () => import('@/pages/shared/AccountSettingsPage'),
                      (m) => m.AccountSettingsPage,
                    ),
                  },
                ],
              },
              {
                path: 'lop/:classroomId/in-ma-lop',
                lazy: page(
                  () => import('@/pages/teacher/ClassroomPage'),
                  (m) => m.PrintJoinCodePage,
                ),
              },
            ],
          },
        ],
      },
      {
        path: 'quan-tri',
        element: <RequireRole roles={['admin']} />,
        children: [
          {
            element: <AdminLayout />,
            children: [
              {
                index: true,
                lazy: page(
                  () => import('@/pages/admin/AdminHomePage'),
                  (m) => m.AdminHomePage,
                ),
              },
              {
                path: 'nguoi-dung',
                lazy: page(
                  () => import('@/pages/admin/AdminUsersPage'),
                  (m) => m.AdminUsersPage,
                ),
              },
              {
                path: 'tre',
                lazy: page(
                  () => import('@/pages/admin/AdminChildrenPage'),
                  (m) => m.AdminChildrenPage,
                ),
              },
              {
                path: 'duyet',
                lazy: page(
                  () => import('@/pages/admin/AdminReviewPage'),
                  (m) => m.AdminReviewPage,
                ),
              },
              {
                path: 'linh-vuc',
                lazy: page(
                  () => import('@/pages/admin/AdminCatalogPage'),
                  (m) => m.AdminCatalogPage,
                ),
              },
              {
                path: 'bai-hoc',
                lazy: page(
                  () => import('@/pages/admin/AdminContentListPage'),
                  (m) => m.AdminLessonsPage,
                ),
              },
              {
                path: 'bai-hoc/moi',
                lazy: page(
                  () => import('@/pages/admin/AdminContentEditPages'),
                  (m) => m.AdminLessonEditPage,
                ),
              },
              {
                path: 'bai-hoc/:id',
                lazy: page(
                  () => import('@/pages/admin/AdminContentEditPages'),
                  (m) => m.AdminLessonEditPage,
                ),
              },
              {
                path: 'tro-choi',
                lazy: page(
                  () => import('@/pages/admin/AdminContentListPage'),
                  (m) => m.AdminGamesPage,
                ),
              },
              {
                path: 'tro-choi/moi',
                lazy: page(
                  () => import('@/pages/admin/AdminContentEditPages'),
                  (m) => m.AdminGameEditPage,
                ),
              },
              {
                path: 'tro-choi/:id',
                lazy: page(
                  () => import('@/pages/admin/AdminContentEditPages'),
                  (m) => m.AdminGameEditPage,
                ),
              },
              {
                path: 'hoat-dong-tai-nha',
                lazy: page(
                  () => import('@/pages/admin/AdminContentListPage'),
                  (m) => m.AdminHomeActivitiesPage,
                ),
              },
              {
                path: 'hoat-dong-tai-nha/moi',
                lazy: page(
                  () => import('@/pages/admin/AdminContentEditPages'),
                  (m) => m.AdminHomeActivityEditPage,
                ),
              },
              {
                path: 'hoat-dong-tai-nha/:id',
                lazy: page(
                  () => import('@/pages/admin/AdminContentEditPages'),
                  (m) => m.AdminHomeActivityEditPage,
                ),
              },
              {
                path: 'cam-xuc',
                lazy: page(
                  () => import('@/pages/admin/AdminEmotionsPage'),
                  (m) => m.AdminEmotionsPage,
                ),
              },
              {
                path: 'media',
                lazy: page(
                  () => import('@/pages/admin/AdminMediaPage'),
                  (m) => m.AdminMediaPage,
                ),
              },
              {
                path: 'cau-hinh-ai',
                lazy: page(
                  () => import('@/pages/admin/AdminAiPage'),
                  (m) => m.AdminAiPage,
                ),
              },
              {
                path: 'yeu-cau-du-lieu',
                lazy: page(
                  () => import('@/pages/admin/AdminOpsPages'),
                  (m) => m.AdminDataRequestsPage,
                ),
              },
              {
                path: 'nhat-ky',
                lazy: page(
                  () => import('@/pages/admin/AdminOpsPages'),
                  (m) => m.AdminAuditPage,
                ),
              },
              {
                path: 'bao-cao',
                lazy: page(
                  () => import('@/pages/admin/AdminOpsPages'),
                  (m) => m.AdminUsagePage,
                ),
              },
              {
                path: 'cai-dat',
                lazy: page(
                  () => import('@/pages/shared/AccountSettingsPage'),
                  (m) => m.AccountSettingsPage,
                ),
              },
              {
                path: 'bao-mat',
                lazy: page(
                  () => import('@/pages/admin/AdminSecurityPage'),
                  (m) => m.AdminSecurityPage,
                ),
              },
            ],
          },
        ],
      },
      {
        path: 'be',
        element: <RequireChildMode />,
        children: [
          {
            lazy: page(
              () => import('@/features/child/ChildLayout'),
              (m) => m.ChildLayout,
            ),
            children: [
              {
                index: true,
                lazy: page(
                  () => import('@/pages/child/ChildHomePage'),
                  (m) => m.ChildHomePage,
                ),
              },
              {
                path: 'chu-de',
                lazy: page(
                  () => import('@/pages/child/TopicsPage'),
                  (m) => m.TopicsPage,
                ),
              },
              {
                path: 'chu-de/:code',
                lazy: page(
                  () => import('@/pages/child/TopicItemsPage'),
                  (m) => m.TopicItemsPage,
                ),
              },
              {
                path: 'bai-hoc/:id',
                lazy: page(
                  () => import('@/pages/child/LessonPage'),
                  (m) => m.LessonPage,
                ),
              },
              {
                path: 'tro-choi/:id',
                lazy: page(
                  () => import('@/pages/child/GamePage'),
                  (m) => m.GamePage,
                ),
              },
              {
                path: 'cam-xuc',
                lazy: page(
                  () => import('@/pages/child/EmotionsPage'),
                  (m) => m.EmotionsPage,
                ),
              },
              {
                path: 'bo-suu-tap',
                lazy: page(
                  () => import('@/pages/child/CollectionPage'),
                  (m) => m.CollectionPage,
                ),
              },
              {
                path: 'bai-duoc-giao',
                lazy: page(
                  () => import('@/pages/child/AssignmentsPage'),
                  (m) => m.AssignmentsPage,
                ),
              },
              {
                path: 'hom-nay',
                lazy: page(
                  () => import('@/pages/child/TodayPage'),
                  (m) => m.TodayPage,
                ),
              },
            ],
          },
        ],
      },
    ],
  },
];
