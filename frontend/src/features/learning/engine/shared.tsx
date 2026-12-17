import type { ButtonHTMLAttributes, ReactNode } from 'react';

import { cn } from '@/lib/cn';

import type { CardContent, MediaMap, Outcome } from '../types';

export interface RunnerProps<C> {
  config: C;
  media: MediaMap;
  /** The child solved the activity. */
  onSolved: (outcome: Outcome) => void;
  /** A wrong move: gentle "try again" feedback, never red (doc 11). */
  onMiss: () => void;
  /** A correct partial move (one pair matched, one item sorted...). */
  onHit: () => void;
}

export function MediaImage({
  mediaId,
  media,
  className,
  alt,
}: {
  mediaId?: string | null;
  media: MediaMap;
  className?: string;
  alt?: string;
}) {
  const asset = mediaId ? media[mediaId] : undefined;
  if (!asset) return null;
  return (
    <img
      src={asset.url}
      alt={alt ?? asset.alt_text}
      draggable={false}
      className={cn('pointer-events-none select-none object-contain', className)}
    />
  );
}

/** Image and/or short text of an option or card. */
export function CardFace({
  card,
  media,
  imageClass = 'size-20 sm:size-24',
}: {
  card: CardContent;
  media: MediaMap;
  imageClass?: string;
}) {
  return (
    <span className="flex flex-col items-center justify-center gap-1">
      {card.image_id && <MediaImage mediaId={card.image_id} media={media} className={imageClass} />}
      {card.text && <span className="text-child font-extrabold leading-tight">{card.text}</span>}
    </span>
  );
}

export type TileState = 'idle' | 'selected' | 'correct' | 'miss' | 'hint' | 'done';

const tileStyles: Record<TileState, string> = {
  idle: 'bg-white border-white hover:border-sky',
  selected: 'bg-sky-50 border-brand',
  correct: 'bg-mint border-mint',
  // Wrong answers use soft orange, never red (doc 11 §11.1).
  miss: 'bg-peach-50 border-peach animate-[wiggle_300ms_ease-in-out]',
  hint: 'bg-sun-50 border-sun animate-pulse',
  done: 'bg-mint-50 border-mint opacity-70',
};

/** Large touch target (>= 64px) used by every runner. */
export function Tile({
  state = 'idle',
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { state?: TileState; children: ReactNode }) {
  return (
    <button
      type="button"
      data-state={state}
      className={cn(
        'flex min-h-16 min-w-16 items-center justify-center rounded-child border-4 p-3 font-child text-ink shadow-sm',
        'transition-transform duration-150 active:scale-95 disabled:cursor-default',
        tileStyles[state],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
