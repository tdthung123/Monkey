import { Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/cn';

import type { MemoryFlipConfig } from '../types';
import { MediaImage, type RunnerProps } from './shared';
import { clampTries, shuffle } from './utils';

const FLIP_BACK_MS = 900;

/** memory_flip: turn two cards; a matching pair stays face up. */
export function MemoryFlip({
  config,
  media,
  onSolved,
  onMiss,
  onHit,
}: RunnerProps<MemoryFlipConfig>) {
  const { t } = useTranslation();
  const [cards] = useState(() => shuffle(config.pairs.flatMap((p) => [`${p.id}#a`, `${p.id}#b`])));
  const [open, setOpen] = useState<string[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [misses, setMisses] = useState(0);

  const pairOf = (card: string) => card.split('#')[0];

  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    },
    [],
  );

  const flip = (card: string) => {
    if (open.length >= 2 || open.includes(card) || matched.includes(pairOf(card))) return;
    if (open.length === 0) {
      setOpen([card]);
      return;
    }
    const first = open[0];
    if (pairOf(first) === pairOf(card)) {
      const next = [...matched, pairOf(card)];
      setMatched(next);
      setOpen([]);
      if (next.length === config.pairs.length) {
        onSolved({ answer: next, tries: clampTries(misses + 1), hintUsed: false });
      } else {
        onHit();
      }
      return;
    }
    // Not a pair: show both for a moment, then turn them back.
    setOpen([first, card]);
    setMisses((n) => n + 1);
    onMiss();
    closeTimer.current = setTimeout(() => setOpen([]), FLIP_BACK_MS);
  };

  const columns =
    cards.length <= 4
      ? 'grid-cols-2'
      : cards.length <= 12
        ? 'grid-cols-3 sm:grid-cols-4'
        : 'grid-cols-4 sm:grid-cols-5';
  const imageOf = (card: string) => config.pairs.find((p) => p.id === pairOf(card))?.image_id;

  return (
    <ul
      className={`grid w-full max-w-3xl gap-3 sm:gap-4 ${columns}`}
      aria-label={t('runner.memoryCards')}
    >
      {cards.map((card, index) => {
        const faceUp = open.includes(card) || matched.includes(pairOf(card));
        return (
          <li key={card}>
            <button
              type="button"
              onClick={() => flip(card)}
              aria-label={
                faceUp
                  ? (media[imageOf(card) ?? '']?.alt_text ?? '')
                  : t('runner.cardNumber', { n: index + 1 })
              }
              data-face={faceUp ? 'up' : 'down'}
              className={cn(
                'flex aspect-square w-full items-center justify-center rounded-child border-4 shadow-sm transition-transform duration-200 active:scale-95',
                matched.includes(pairOf(card))
                  ? 'border-mint bg-mint-50'
                  : faceUp
                    ? 'border-sky bg-white'
                    : 'border-white bg-sky',
              )}
            >
              {faceUp ? (
                <MediaImage mediaId={imageOf(card)} media={media} className="size-3/4" />
              ) : (
                <Sparkles className="size-1/3 text-white" aria-hidden />
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
