import { useQuery } from '@tanstack/react-query';
import {
  Baby,
  BarChart3,
  BrainCircuit,
  Bell,
  BookOpen,
  ClipboardCheck,
  FileDown,
  Gamepad2,
  ImageIcon,
  ScrollText,
  Shapes,
  Smile,
  House,
  IdCard,
  LayoutDashboard,
  School,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Navigate, Outlet, useLocation } from 'react-router';

import { ErrorState, FullPageSpinner } from '@/design-system';
import { useAdminAccess } from '@/features/admin/admin-utils';
import { HOME_BY_ROLE, useCurrentUser } from '@/features/auth/auth-context';
import { teacherProfileQuery } from '@/services/api/queries';

import { AppShell, type NavItem } from './AppShell';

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

const ADMIN_SECURITY_PATH = '/quan-tri/bao-mat';

export function AdminLayout() {
  const { t } = useTranslation();
  const { can, isSuper } = useAdminAccess();
  const user = useCurrentUser();
  const { pathname } = useLocation();
  // FR-AUTH-13: when 2FA is required, an admin without it can only open the setup page.
  const mustEnroll = Boolean(user.mfa?.required && !user.mfa.enabled);
  const security: NavItem = {
    to: ADMIN_SECURITY_PATH,
    label: t('adminNav.security'),
    icon: ShieldCheck,
  };
  if (mustEnroll && pathname !== ADMIN_SECURITY_PATH) {
    return <Navigate to={ADMIN_SECURITY_PATH} replace />;
  }
  if (mustEnroll) {
    return (
      <AppShell
        areaLabel={t('area.admin')}
        homePath={ADMIN_SECURITY_PATH}
        mobileNav="drawer"
        nav={[security]}
      />
    );
  }
  const content = can('content_editor', 'content_reviewer');
  const support = can('support');
  const items: Array<NavItem | false> = [
    { to: '/quan-tri', label: t('adminNav.dashboard'), icon: LayoutDashboard, end: true },
    support && { to: '/quan-tri/nguoi-dung', label: t('adminNav.users'), icon: Users },
    support && { to: '/quan-tri/tre', label: t('adminNav.children'), icon: Baby },
    content && { to: '/quan-tri/duyet', label: t('adminNav.review'), icon: ClipboardCheck },
    content && { to: '/quan-tri/linh-vuc', label: t('adminNav.catalog'), icon: Shapes },
    content && { to: '/quan-tri/bai-hoc', label: t('adminNav.lessons'), icon: BookOpen },
    content && { to: '/quan-tri/tro-choi', label: t('adminNav.games'), icon: Gamepad2 },
    content && {
      to: '/quan-tri/hoat-dong-tai-nha',
      label: t('adminNav.homeActivities'),
      icon: House,
    },
    content && { to: '/quan-tri/cam-xuc', label: t('adminNav.emotions'), icon: Smile },
    content && { to: '/quan-tri/media', label: t('adminNav.media'), icon: ImageIcon },
    content && { to: '/quan-tri/cau-hinh-ai', label: t('adminNav.ai'), icon: BrainCircuit },
    isSuper && {
      to: '/quan-tri/yeu-cau-du-lieu',
      label: t('adminNav.dataRequests'),
      icon: FileDown,
    },
    isSuper && { to: '/quan-tri/nhat-ky', label: t('adminNav.audit'), icon: ScrollText },
    isSuper && { to: '/quan-tri/bao-cao', label: t('adminNav.usage'), icon: BarChart3 },
    security,
    { to: '/quan-tri/cai-dat', label: t('adminNav.settings'), icon: Settings },
  ];
  return (
    <AppShell
      areaLabel={t('area.admin')}
      homePath={HOME_BY_ROLE.admin}
      mobileNav="drawer"
      nav={items.filter((item): item is NavItem => Boolean(item))}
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
