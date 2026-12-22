import { art } from '../art';
import { t } from '../strings';
import { Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { cn } from '../cn';

import type { MemoryFlipConfig } from '../types';
import { MediaImage, type RunnerProps } from './shared';
import { clampTries, shuffle } from './utils';

const FLIP_BACK_MS = 900;

/** memory_flip: turn two cards; a matching pair stays face up. */
export function MemoryFlip({ config, onSolved, onMiss, onHit }: RunnerProps<MemoryFlipConfig>) {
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

  // As wide as it may be for all rows to fit the height.
  const columns =
    cards.length <= 4
      ? 'grid-cols-2'
      : cards.length <= 6
        ? 'grid-cols-3 landscape:max-w-[min(48rem,96dvh)] short:landscape:max-w-3xl short:grid-cols-6'
        : cards.length <= 8
          ? 'grid-cols-3 sm:grid-cols-4 max-sm:portrait:max-w-[62dvh] short:max-w-md'
          : cards.length <= 12
            ? 'grid-cols-3 sm:grid-cols-4 max-sm:portrait:max-w-[48dvh] landscape:max-w-[min(48rem,88dvh)] short:landscape:max-w-2xl short:grid-cols-6'
            : 'grid-cols-4 sm:grid-cols-5 max-sm:portrait:max-w-[52dvh] landscape:max-w-[min(48rem,74dvh)] short:landscape:max-w-3xl short:grid-cols-8';
  const imageOf = (card: string) => config.pairs.find((p) => p.id === pairOf(card))?.image_id;

  return (
    <ul
      className={cn('grid w-full max-w-3xl gap-3 sm:gap-4', columns)}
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
                  ? (art(imageOf(card) ?? '')?.alt ?? '')
                  : t('runner.cardNumber', { n: index + 1 })
              }
              data-face={faceUp ? 'up' : 'down'}
              className={cn(
                'flex aspect-square w-full items-center justify-center rounded-child border-4 chunky',
                matched.includes(pairOf(card))
                  ? 'border-mint bg-mint-50 edge-green-500'
                  : faceUp
                    ? 'border-white bg-white edge-sky-300'
                    : 'border-white edge-violet-900 bg-linear-to-br from-violet-400 to-violet-600',
              )}
            >
              {faceUp ? (
                <MediaImage mediaId={imageOf(card)} className="size-3/4" />
              ) : (
                <Sparkles className="size-1/2 fill-sun text-sun" aria-hidden />
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
