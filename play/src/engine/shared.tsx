import { art } from '../art';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

import { cn } from '../cn';

import type { CardContent, Outcome } from '../types';

export interface RunnerProps<C> {
  config: C;
  /** The child solved the activity. */
  onSolved: (outcome: Outcome) => void;
  /** A wrong move: gentle "try again" feedback, never red (doc 11). `hint`: a sentence that helps, instead. */
  onMiss: (hint?: string) => void;
  /** A correct partial move (one pair matched, one item sorted...). */
  onHit: () => void;
}

export function MediaImage({
  mediaId,
  className,
  alt,
}: {
  mediaId?: string | null;
  className?: string;
  alt?: string;
}) {
  const asset = art(mediaId);
  if (!asset) return null;
  return (
    <img
      src={asset.url}
      alt={alt ?? asset.alt}
      draggable={false}
      className={cn('pointer-events-none select-none object-contain', className)}
    />
  );
}

/** Image and/or short text of an option or card. */
export function CardFace({
  card,
  imageClass = 'size-20 sm:size-24',
}: {
  card: CardContent;
  imageClass?: string;
}) {
  return (
    <span className="flex flex-col items-center justify-center gap-1">
      {card.image_id && <MediaImage mediaId={card.image_id} className={imageClass} />}
      {card.text && (
        <span
          className={cn(
            'font-extrabold leading-tight',
            card.text.length <= 2 && !card.image_id ? 'text-5xl sm:text-6xl' : 'text-child',
          )}
        >
          {card.text}
        </span>
      )}
    </span>
  );
}

export type TileState = 'idle' | 'selected' | 'correct' | 'miss' | 'hint' | 'done';

const tileStyles: Record<TileState, string> = {
  idle: 'bg-white border-white edge-sky-300 hover:border-sky',
  selected: 'bg-sky-50 border-brand edge-brand-dark',
  correct: 'bg-mint border-white edge-green-600 animate-[celebrate_400ms_ease-out]',
  // Wrong answers use soft orange, never red (doc 11 §11.1).
  miss: 'bg-peach-50 border-peach edge-orange-400 animate-[wiggle_300ms_ease-in-out]',
  hint: 'bg-sun-50 border-sun edge-amber-500 animate-pulse',
  done: 'bg-mint-50 border-mint edge-green-400 opacity-80',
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
        'flex min-h-16 min-w-16 items-center justify-center rounded-child border-4 p-3 font-child text-ink',
        'chunky disabled:cursor-default',
        tileStyles[state],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
