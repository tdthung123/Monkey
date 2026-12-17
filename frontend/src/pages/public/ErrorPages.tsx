import { Compass, Construction, RotateCcw, ServerCrash } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { isRouteErrorResponse, useRouteError } from 'react-router';

import { Button, ButtonLink } from '@/design-system';
import { ApiError } from '@/services/api/errors';

function ErrorScreen({
  icon,
  code,
  title,
  body,
  actions,
}: {
  icon: ReactNode;
  code?: string;
  title: string;
  body: string;
  actions: ReactNode;
}) {
  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <div className="flex size-20 items-center justify-center rounded-full bg-sun text-ink">
        {icon}
      </div>
      {code && <p className="text-sm font-bold tracking-widest text-ink-soft">{code}</p>}
      <h1 className="text-3xl font-extrabold">{title}</h1>
      <p className="max-w-md text-ink-soft">{body}</p>
      <div className="flex flex-wrap justify-center gap-3">{actions}</div>
    </div>
  );
}

/** S-07: 404 */
export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <ErrorScreen
      icon={<Compass className="size-10" aria-hidden />}
      code="404"
      title={t('errorPage.notFoundTitle')}
      body={t('errorPage.notFoundBody')}
      actions={<ButtonLink to="/">{t('errorPage.home')}</ButtonLink>}
    />
  );
}

/** S-07: 500 / maintenance (503), used as the router's error element. */
export function RouteErrorPage() {
  const { t } = useTranslation();
  const error = useRouteError();
  const status =
    error instanceof ApiError ? error.status : isRouteErrorResponse(error) ? error.status : 500;
  if (status === 404) return <NotFoundPage />;
  const maintenance = status === 503;
  return (
    <ErrorScreen
      icon={
        maintenance ? (
          <Construction className="size-10" aria-hidden />
        ) : (
          <ServerCrash className="size-10" aria-hidden />
        )
      }
      code={maintenance ? undefined : String(status)}
      title={maintenance ? t('errorPage.maintenanceTitle') : t('errorPage.serverTitle')}
      body={maintenance ? t('errorPage.maintenanceBody') : t('errorPage.serverBody')}
      actions={
        <>
          <Button onClick={() => window.location.reload()} icon={<RotateCcw className="size-4" />}>
            {t('common.retry')}
          </Button>
          <ButtonLink to="/" variant="secondary" reloadDocument>
            {t('errorPage.home')}
          </ButtonLink>
        </>
      }
    />
  );
}
