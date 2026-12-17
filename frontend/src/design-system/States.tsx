import { CloudOff, RotateCcw } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { ApiError, toApiError } from '@/services/api/errors';

import { Button } from './Button';

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-adult border border-dashed border-line bg-white px-6 py-10 text-center">
      {icon && (
        <div className="flex size-14 items-center justify-center rounded-full bg-sun-50 text-warning">
          {icon}
        </div>
      )}
      <p className="text-lg font-semibold">{title}</p>
      {description && <p className="max-w-md text-ink-soft">{description}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useTranslation();
  const apiError: ApiError = toApiError(error);
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-adult border border-danger/20 bg-danger-50 px-6 py-8 text-center"
    >
      <CloudOff className="size-8 text-danger" aria-hidden />
      <p className="font-semibold text-ink">{apiError.message || t('errors.generic')}</p>
      {apiError.requestId && (
        <p className="text-xs text-ink-soft">
          {t('errors.requestId')}: <code>{apiError.requestId}</code>
        </p>
      )}
      {onRetry && (
        <Button variant="secondary" onClick={onRetry} icon={<RotateCcw className="size-4" />}>
          {t('common.retry')}
        </Button>
      )}
    </div>
  );
}
