import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/cn';

export function Spinner({
  size = 'md',
  className,
}: {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const { t } = useTranslation();
  const dims = { sm: 'size-4 border-2', md: 'size-6 border-2', lg: 'size-10 border-4' }[size];
  return (
    <span
      role="status"
      aria-label={t('common.loading')}
      className={cn(
        'inline-block animate-spin rounded-full border-current border-r-transparent',
        dims,
        className,
      )}
    />
  );
}

export function FullPageSpinner() {
  return (
    <div className="flex min-h-dvh items-center justify-center text-brand">
      <Spinner size="lg" />
    </div>
  );
}
