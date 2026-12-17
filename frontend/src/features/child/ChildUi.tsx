import { ArrowLeft, Check, Home, Star } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Button, Skeleton } from '@/design-system';
import { MediaImage } from '@/features/learning/engine/shared';
import type { ContentCard, MediaMap } from '@/features/learning/types';
import { cn } from '@/lib/cn';

import { contentPath } from './paths';

/** Big round "back" link in the child area (>= 64px, doc 11). */
export function BackLink({ to, label }: { to: string; label?: string }) {
  const { t } = useTranslation();
  return (
    <Link
      to={to}
      className="flex size-16 shrink-0 items-center justify-center rounded-full bg-white text-ink shadow-sm active:scale-95"
      aria-label={label ?? t('child.back')}
    >
      <ArrowLeft className="size-8" aria-hidden />
    </Link>
  );
}

export function ChildTitle({ back, children }: { back?: string; children: ReactNode }) {
  return (
    <div className="mb-5 flex items-center gap-3">
      {back && <BackLink to={back} />}
      <h1 className="text-3xl font-extrabold sm:text-4xl">{children}</h1>
    </div>
  );
}

export function ChildLoading() {
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3" aria-busy="true">
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-40 rounded-child" />
      ))}
    </div>
  );
}

export function ChildError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <div
      role="alert"
      className="mx-auto flex max-w-xl flex-col items-center gap-4 rounded-child bg-peach-50 p-8 text-center"
    >
      <p className="text-child font-bold">{t('child.loadError')}</p>
      <Button size="child" onClick={onRetry}>
        {t('child.tryAgain')}
      </Button>
    </div>
  );
}

export function HomeButton() {
  const { t } = useTranslation();
  return (
    <Link
      to="/be"
      className="flex min-h-16 items-center justify-center gap-3 rounded-child bg-white px-8 text-child font-extrabold text-ink shadow-sm active:scale-95"
    >
      <Home className="size-8" aria-hidden />
      {t('child.goHome')}
    </Link>
  );
}

/** Lesson/game tile with a star once done (doc 11 S-43). */
export function ContentTile({
  card,
  media,
  query,
  extra,
}: {
  card: ContentCard;
  media: MediaMap;
  query?: string;
  extra?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <Link
      to={contentPath(card, query)}
      className="relative flex min-h-44 flex-col items-center justify-center gap-3 rounded-child bg-white p-4 text-center shadow-sm active:scale-95"
    >
      {card.cover_image_id && media[card.cover_image_id] ? (
        <MediaImage mediaId={card.cover_image_id} media={media} className="h-24 w-full" alt="" />
      ) : (
        <span aria-hidden className="text-5xl">
          {card.type === 'game' ? '🎲' : '📖'}
        </span>
      )}
      <span className="text-xl font-extrabold sm:text-2xl">{card.title}</span>
      {extra}
      {card.completed && (
        <span
          className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-full bg-sun"
          title={t('child.done')}
        >
          <Star className="size-7 fill-white text-warning" aria-hidden />
          <span className="sr-only">{t('child.done')}</span>
        </span>
      )}
    </Link>
  );
}

export function DoneMark({ done }: { done?: boolean }) {
  const { t } = useTranslation();
  if (!done) return null;
  return (
    <span className="flex items-center gap-1 text-success">
      <Check className="size-6" aria-hidden />
      <span className="sr-only">{t('child.done')}</span>
    </span>
  );
}

export function BigTile({
  to,
  emoji,
  label,
  className,
}: {
  to: string;
  emoji: string;
  label: string;
  className?: string;
}) {
  return (
    <Link
      to={to}
      className={cn(
        'flex min-h-40 flex-col items-center justify-center gap-3 rounded-child p-5 text-center shadow-sm active:scale-95',
        className,
      )}
    >
      <span aria-hidden className="text-6xl">
        {emoji}
      </span>
      <span className="text-child font-extrabold text-ink">{label}</span>
    </Link>
  );
}
