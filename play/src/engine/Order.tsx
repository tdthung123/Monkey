import { useState } from 'react';

import type { OrderConfig } from '../types';
import { MediaImage, Tile, type RunnerProps } from './shared';
import { clampTries, HINT_AFTER } from './utils';

/** order: tap the pictures from the smallest to the biggest; they line up above. */
export function Order({ config, onSolved, onMiss, onHit }: RunnerProps<OrderConfig>) {
  const [placed, setPlaced] = useState<number[]>([]);
  const [wrong, setWrong] = useState<number | null>(null);
  const [misses, setMisses] = useState(0);
  const inOrder = [...config.sizes].sort((a, b) => a - b);
  const next = inOrder[placed.length];
  const hint = misses >= HINT_AFTER;
  const picture = (size: number) => (
    <span className="flex size-20 items-end justify-center sm:size-28">
      <span style={{ width: `${size * 100}%`, height: `${size * 100}%` }}>
        <MediaImage mediaId={config.image_id} className="size-full" />
      </span>
    </span>
  );

  const tap = (size: number) => {
    if (placed.includes(size)) return;
    if (size !== next) {
      setWrong(size);
      setMisses((n) => n + 1);
      onMiss();
      return;
    }
    setWrong(null);
    const now = [...placed, size];
    setPlaced(now);
    if (now.length === inOrder.length) {
      onSolved({ answer: now, tries: clampTries(misses + 1), hintUsed: hint });
    } else {
      onHit();
    }
  };

  return (
    <div className="flex w-full max-w-3xl flex-col items-center gap-6">
      <div className="flex min-h-28 w-full flex-wrap items-end justify-center gap-2 rounded-child border-4 border-white bg-mint p-3 shadow-lg shadow-black/10 sm:min-h-36">
        {placed.map((size) => (
          <span key={size}>{picture(size)}</span>
        ))}
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        {config.sizes
          .filter((s) => !placed.includes(s))
          .map((size) => (
            <Tile
              key={size}
              state={wrong === size ? 'miss' : hint && size === next ? 'hint' : 'idle'}
              onClick={() => tap(size)}
              aria-label={`Cỡ ${inOrder.indexOf(size) + 1}`}
            >
              {picture(size)}
            </Tile>
          ))}
      </div>
    </div>
  );
}
