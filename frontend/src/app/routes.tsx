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
                ],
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
            ],
          },
        ],
      },
    ],
  },
];
