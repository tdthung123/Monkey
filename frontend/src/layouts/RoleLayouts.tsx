import { useQuery } from '@tanstack/react-query';
import { Baby, LayoutDashboard, School } from 'lucide-react';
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
        { to: '/phu-huynh', label: t('parentNav.overview'), icon: LayoutDashboard, end: true },
        { to: '/phu-huynh/cho-be-hoc', label: t('parentNav.childMode'), icon: Baby },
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
      nav={[{ to: '/giao-vien', label: t('teacherNav.overview'), icon: School, end: true }]}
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
