import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/cn';

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('animate-pulse rounded-adult bg-ink/8', className)} />;
}

/** Placeholder for a list of cards while data loads. */
export function CardListSkeleton({ count = 3, className }: { count?: number; className?: string }) {
  const { t } = useTranslation();
  return (
    <div role="status" aria-label={t('common.loading')} className={cn('grid gap-4', className)}>
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-28" />
      ))}
    </div>
  );
}
