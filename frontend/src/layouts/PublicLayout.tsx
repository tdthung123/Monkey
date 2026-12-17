import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet, useLocation } from 'react-router';

import { ButtonLink, Logo } from '@/design-system';
import { HOME_BY_ROLE, useAuth } from '@/features/auth/auth-context';
import { cn } from '@/lib/cn';

import { LanguageSwitcher } from './LanguageSwitcher';

const NAV = [
  { to: '/danh-cho-phu-huynh', key: 'nav.forParents' },
  { to: '/danh-cho-giao-vien', key: 'nav.forTeachers' },
  { to: '/hoi-dap', key: 'nav.faq' },
];

function AccountButtons({ stacked = false }: { stacked?: boolean }) {
  const { t } = useTranslation();
  const { state } = useAuth();
  if (state.status === 'authenticated') {
    return (
      <ButtonLink to={HOME_BY_ROLE[state.user.role]} className={stacked ? 'w-full' : undefined}>
        {t('nav.goToApp')}
      </ButtonLink>
    );
  }
  if (state.status === 'child' || state.status === 'child-locked') {
    return (
      <ButtonLink to="/be" className={stacked ? 'w-full' : undefined}>
        {t('nav.goToChild')}
      </ButtonLink>
    );
  }
  return (
    <>
      <ButtonLink to="/dang-nhap" variant="secondary" className={stacked ? 'w-full' : undefined}>
        {t('nav.login')}
      </ButtonLink>
      <ButtonLink to="/dang-ky" className={stacked ? 'w-full' : undefined}>
        {t('nav.register')}
      </ButtonLink>
    </>
  );
}

export function PublicLayout() {
  const { t } = useTranslation();
  const location = useLocation();
  // The menu belongs to the page it was opened on: navigating closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === location.pathname;
  const setOpen = (value: boolean) => setOpenOn(value ? location.pathname : null);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'inline-flex min-h-11 items-center rounded-adult px-3 font-semibold hover:bg-ink/5',
      isActive ? 'text-brand' : 'text-ink',
    );

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-adult focus:bg-white focus:p-3"
      >
        {t('common.skipToContent')}
      </a>
      <header className="sticky top-0 z-30 border-b border-line/70 bg-cream/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2 sm:px-6">
          <Link to="/" aria-label={t('nav.home')} className="rounded-adult">
            <Logo />
          </Link>
          <nav aria-label={t('nav.main')} className="hidden items-center gap-1 md:flex">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} className={linkClass}>
                {t(item.key)}
              </NavLink>
            ))}
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            <LanguageSwitcher />
            <AccountButtons />
          </div>
          <div className="flex items-center gap-1 md:hidden">
            <LanguageSwitcher />
            <button
              type="button"
              onClick={() => setOpen(!open)}
              className="flex size-11 items-center justify-center rounded-adult hover:bg-ink/5"
              aria-expanded={open}
              aria-controls="public-menu"
              aria-label={open ? t('nav.closeMenu') : t('nav.openMenu')}
            >
              {open ? <X className="size-6" /> : <Menu className="size-6" />}
            </button>
          </div>
        </div>
        {open && (
          <div id="public-menu" className="border-t border-line/70 px-4 pb-4 md:hidden">
            <nav aria-label={t('nav.main')} className="flex flex-col py-2">
              {NAV.map((item) => (
                <NavLink key={item.to} to={item.to} className={linkClass}>
                  {t(item.key)}
                </NavLink>
              ))}
            </nav>
            <div className="flex flex-col gap-2">
              <AccountButtons stacked />
            </div>
          </div>
        )}
      </header>
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}

export function SiteFooter() {
  const { t } = useTranslation();
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 text-sm sm:px-6 md:grid-cols-[2fr_1fr_1fr]">
        <div className="space-y-2">
          <Logo />
          <p className="max-w-sm text-ink-soft">{t('footer.tagline')}</p>
        </div>
        <nav aria-label={t('footer.product')} className="flex flex-col gap-1">
          <p className="font-semibold">{t('footer.product')}</p>
          <Link className="py-1.5 text-ink-soft hover:text-brand" to="/danh-cho-phu-huynh">
            {t('nav.forParents')}
          </Link>
          <Link className="py-1.5 text-ink-soft hover:text-brand" to="/danh-cho-giao-vien">
            {t('nav.forTeachers')}
          </Link>
          <Link className="py-1.5 text-ink-soft hover:text-brand" to="/hoi-dap">
            {t('nav.faq')}
          </Link>
        </nav>
        <nav aria-label={t('footer.legal')} className="flex flex-col gap-1">
          <p className="font-semibold">{t('footer.legal')}</p>
          <Link className="py-1.5 text-ink-soft hover:text-brand" to="/chinh-sach-quyen-rieng-tu">
            {t('nav.privacy')}
          </Link>
          <Link className="py-1.5 text-ink-soft hover:text-brand" to="/dieu-khoan">
            {t('nav.terms')}
          </Link>
        </nav>
      </div>
    </footer>
  );
}
