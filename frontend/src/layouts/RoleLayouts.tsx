import { useQuery } from '@tanstack/react-query';
import {
  Baby,
  Bell,
  House,
  IdCard,
  LayoutDashboard,
  School,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Navigate, Outlet } from 'react-router';

import { ErrorState, FullPageSpinner } from '@/design-system';
import { HOME_BY_ROLE } from '@/features/auth/auth-context';
import { teacherProfileQuery } from '@/services/api/queries';

import { AppShell } from './AppShell';

export function ParentLayout() {
  const { t } = useTranslation();
  return (
    <AppShell
      areaLabel={t('area.parent')}
      homePath={HOME_BY_ROLE.parent}
      mobileNav="bottom"
      nav={[
        {
          to: '/phu-huynh',
          label: t('parentNav.overview'),
          icon: LayoutDashboard,
          end: true,
          primary: true,
        },
        { to: '/phu-huynh/tre', label: t('parentNav.children'), icon: Users, primary: true },
        { to: '/phu-huynh/cho-be-hoc', label: t('parentNav.childMode'), icon: Baby, primary: true },
        { to: '/phu-huynh/hoat-dong', label: t('parentNav.homeActivities'), icon: House },
        { to: '/phu-huynh/giao-vien', label: t('parentNav.teachers'), icon: School },
        {
          to: '/phu-huynh/thong-bao',
          label: t('parentNav.notifications'),
          icon: Bell,
          primary: true,
        },
        { to: '/phu-huynh/quyen-rieng-tu', label: t('parentNav.privacy'), icon: ShieldCheck },
        { to: '/phu-huynh/cai-dat', label: t('parentNav.settings'), icon: Settings },
      ]}
    />
  );
}

export function TeacherLayout() {
  const { t } = useTranslation();
  return (
    <AppShell
      areaLabel={t('area.teacher')}
      homePath={HOME_BY_ROLE.teacher}
      mobileNav="drawer"
      nav={[
        { to: '/giao-vien', label: t('teacherNav.overview'), icon: School, end: true },
        { to: '/giao-vien/hoat-dong', label: t('teacherNav.homeActivities'), icon: House },
        { to: '/giao-vien/thong-bao', label: t('teacherNav.notifications'), icon: Bell },
        { to: '/giao-vien/ho-so', label: t('teacherNav.profile'), icon: IdCard },
        { to: '/giao-vien/cai-dat', label: t('teacherNav.settings'), icon: Settings },
      ]}
    />
  );
}

export function AdminLayout() {
  const { t } = useTranslation();
  return (
    <AppShell
      areaLabel={t('area.admin')}
      homePath={HOME_BY_ROLE.admin}
      mobileNav="drawer"
      nav={[{ to: '/quan-tri', label: t('adminNav.dashboard'), icon: LayoutDashboard, end: true }]}
    />
  );
}

/** Classroom features need an admin-verified teacher (FR-TEA-01); others see S-16. */
export function TeacherVerifiedGate() {
  const profile = useQuery(teacherProfileQuery);
  if (profile.isPending) return <FullPageSpinner />;
  if (profile.isError) {
    return (
      <div className="mx-auto max-w-lg p-6">
        <ErrorState error={profile.error} onRetry={() => profile.refetch()} />
      </div>
    );
  }
  if (profile.data.verification_status !== 'verified') {
    return <Navigate to="/giao-vien/cho-xac-minh" replace />;
  }
  return <Outlet />;
}
