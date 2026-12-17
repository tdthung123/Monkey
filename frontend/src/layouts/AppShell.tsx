import { Ellipsis, LogOut, Menu, X, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';

import { Logo } from '@/design-system';
import { useAuth, useCurrentUser } from '@/features/auth/auth-context';
import { cn } from '@/lib/cn';

import { EmailVerificationBanner } from './EmailVerificationBanner';
import { LanguageSwitcher } from './LanguageSwitcher';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  /** Shown in the mobile bottom bar; the rest sit behind "More". */
  primary?: boolean;
}

/**
 * Signed-in adult layout (doc 11): sidebar on desktop; on small screens either a bottom
 * navigation bar (parent area) or a slide-in drawer (teacher and admin areas).
 */
export function AppShell({
  areaLabel,
  nav,
  mobileNav,
  homePath,
}: {
  areaLabel: string;
  nav: NavItem[];
  mobileNav: 'bottom' | 'drawer';
  homePath: string;
}) {
  const { t } = useTranslation();
  const location = useLocation();
  // The drawer belongs to the page it was opened on: navigating closes it.
  const [drawerOn, setDrawerOn] = useState<string | null>(null);
  const drawerOpen = drawerOn === location.pathname;
  const setDrawerOpen = (value: boolean) => setDrawerOn(value ? location.pathname : null);

  return (
    <div className="min-h-dvh bg-mist lg:grid lg:grid-cols-[16rem_1fr]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-adult focus:bg-white focus:p-3"
      >
        {t('common.skipToContent')}
      </a>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-white lg:flex">
        <SidebarContent areaLabel={areaLabel} nav={nav} homePath={homePath} />
      </aside>

      {/* Mobile / tablet drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-ink/40"
            aria-hidden
            onClick={() => setDrawerOpen(false)}
          />
          <aside
            id="app-drawer"
            className="relative flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-xl"
          >
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="absolute right-2 top-2 flex size-11 items-center justify-center rounded-adult hover:bg-ink/5"
              aria-label={t('nav.closeMenu')}
            >
              <X className="size-5" />
            </button>
            <SidebarContent areaLabel={areaLabel} nav={nav} homePath={homePath} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-line bg-white/95 px-4 py-2 backdrop-blur lg:hidden">
          <div className="flex items-center gap-1">
            {mobileNav === 'drawer' && (
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="-ml-2 flex size-11 items-center justify-center rounded-adult hover:bg-ink/5"
                aria-label={t('nav.openMenu')}
                aria-expanded={drawerOpen}
                aria-controls="app-drawer"
              >
                <Menu className="size-6" />
              </button>
            )}
            <Link to={homePath} aria-label={t('nav.home')}>
              <Logo />
            </Link>
          </div>
          <div className="flex items-center">
            <LanguageSwitcher />
            <LogoutButton compact />
          </div>
        </header>

        <EmailVerificationBanner />

        <main
          id="main"
          className={cn(
            'mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8',
            mobileNav === 'bottom' && 'pb-28 lg:pb-8',
          )}
        >
          <Outlet />
        </main>
      </div>

      {mobileNav === 'bottom' && (
        <BottomNav nav={nav} drawerOpen={drawerOpen} onMore={() => setDrawerOpen(true)} />
      )}
    </div>
  );
}

function SidebarContent({
  areaLabel,
  nav,
  homePath,
}: {
  areaLabel: string;
  nav: NavItem[];
  homePath: string;
}) {
  const { t } = useTranslation();
  const user = useCurrentUser();
  return (
    <>
      <div className="px-5 pb-4 pt-5">
        <Link to={homePath} aria-label={t('nav.home')}>
          <Logo />
        </Link>
        <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-ink-soft">
          {areaLabel}
        </p>
      </div>
      <nav aria-label={areaLabel} className="flex-1 space-y-1 px-3">
        {nav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'flex min-h-11 items-center gap-3 rounded-adult px-3 font-semibold',
                isActive ? 'bg-brand-50 text-brand-dark' : 'text-ink hover:bg-ink/5',
              )
            }
          >
            <item.icon className="size-5" aria-hidden />
            {item.label}
          </NavLink>
        ))}
      </nav>
      <div className="space-y-2 border-t border-line p-4">
        <div className="min-w-0">
          <p className="truncate font-semibold">{user.full_name}</p>
          <p className="truncate text-sm text-ink-soft">{user.email}</p>
        </div>
        <div className="flex items-center justify-between">
          <LanguageSwitcher className="-ml-3" />
          <LogoutButton />
        </div>
      </div>
    </>
  );
}

function BottomNav({
  nav,
  drawerOpen,
  onMore,
}: {
  nav: NavItem[];
  drawerOpen: boolean;
  onMore: () => void;
}) {
  const { t } = useTranslation();
  const primary = nav.filter((item) => item.primary);
  const hasMore = primary.length < nav.length;
  return (
    <nav
      aria-label={t('nav.main')}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto flex max-w-lg">
        {primary.map((item) => (
          <li key={item.to} className="flex-1">
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold',
                  isActive ? 'text-brand' : 'text-ink-soft',
                )
              }
            >
              <item.icon className="size-6" aria-hidden />
              {item.label}
            </NavLink>
          </li>
        ))}
        {hasMore && (
          <li className="flex-1">
            <button
              type="button"
              onClick={onMore}
              aria-expanded={drawerOpen}
              aria-controls="app-drawer"
              className="flex min-h-16 w-full flex-col items-center justify-center gap-1 text-xs font-semibold text-ink-soft"
            >
              <Ellipsis className="size-6" aria-hidden />
              {t('nav.more')}
            </button>
          </li>
        )}
      </ul>
    </nav>
  );
}

function LogoutButton({ compact = false }: { compact?: boolean }): ReactNode {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const onClick = async () => {
    setBusy(true);
    await logout();
    navigate('/', { replace: true });
  };
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-adult px-3 text-sm font-semibold text-ink hover:bg-ink/5 disabled:opacity-60"
      aria-label={compact ? t('nav.logout') : undefined}
    >
      <LogOut className="size-4" aria-hidden />
      {!compact && t('nav.logout')}
    </button>
  );
}
