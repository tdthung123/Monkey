import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Outlet } from 'react-router';

import { Logo } from '@/design-system';

import { LanguageSwitcher } from './LanguageSwitcher';

export function AuthLayout() {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-dvh flex-col bg-gradient-to-b from-sky-50 to-cream">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" aria-label={t('nav.home')} className="rounded-adult">
          <Logo />
        </Link>
        <LanguageSwitcher />
      </header>
      <main
        id="main"
        className="flex flex-1 items-start justify-center px-4 pb-12 pt-4 sm:items-center"
      >
        <div className="w-full max-w-md">
          <Outlet />
        </div>
      </main>
      <footer className="flex flex-wrap justify-center gap-x-6 gap-y-1 px-4 pb-6 text-sm text-ink-soft">
        <Link className="py-2 hover:text-brand" to="/chinh-sach-quyen-rieng-tu">
          {t('nav.privacy')}
        </Link>
        <Link className="py-2 hover:text-brand" to="/dieu-khoan">
          {t('nav.terms')}
        </Link>
        <Link className="py-2 hover:text-brand" to="/hoi-dap">
          {t('nav.faq')}
        </Link>
      </footer>
    </div>
  );
}

/** Shared frame for the forms inside AuthLayout. */
export function AuthCard({
  title,
  description,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="rounded-adult border border-line bg-white p-6 shadow-sm sm:p-8">
      <h1 className="text-2xl font-bold">{title}</h1>
      {description && <p className="mt-2 text-ink-soft">{description}</p>}
      <div className="mt-6">{children}</div>
    </div>
  );
}
