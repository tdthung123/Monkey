import { useState } from 'react';

import { cn } from '../cn';
import { SCALE, useSound } from '../sound';
import { t } from '../strings';
import type { DotsConfig } from '../types';
import type { RunnerProps } from './shared';
import { clampTries, HINT_AFTER } from './utils';

/** dots: tap the numbers in order; the lines close into a picture. */
export function Dots({ config, onSolved, onMiss }: RunnerProps<DotsConfig>) {
  const { note } = useSound();
  const [reached, setReached] = useState(0);
  const [misses, setMisses] = useState(0);
  const [missesHere, setMissesHere] = useState(0);
  const [wrong, setWrong] = useState<number | null>(null);
  const done = reached === config.points.length;

  const tap = (i: number) => {
    if (done || i < reached) return;
    if (i !== reached) {
      setWrong(i);
      setMisses((n) => n + 1);
      setMissesHere((n) => n + 1);
      onMiss();
      return;
    }
    setWrong(null);
    setMissesHere(0);
    setReached(i + 1);
    note(SCALE[i % SCALE.length]);
    if (i + 1 === config.points.length) {
      onSolved({
        answer: i + 1,
        tries: clampTries(misses + 1),
        hintUsed: misses >= HINT_AFTER,
      });
    }
  };

  const line = config.points
    .slice(0, reached)
    .map((p) => p.join(','))
    .join(' ');

  return (
    <div className="relative aspect-square w-full max-w-[min(30rem,66dvh)] rounded-child bg-white shadow-lg shadow-black/10">
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" aria-hidden>
        {done ? (
          <polygon
            points={line}
            fill={config.color}
            stroke="#1766c9"
            strokeWidth="1.500"
            strokeLinejoin="round"
          />
        ) : (
          <polyline
            points={line}
            fill="none"
            stroke="#1766c9"
            strokeWidth="1.500"
            strokeLinecap="round"
          />
        )}
      </svg>
      {config.points.map(([x, y], i) => (
        <button
          key={i}
          type="button"
          onClick={() => tap(i)}
          aria-label={t('runner.dot', { n: i + 1 })}
          className={cn(
            'absolute flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-4 text-xl font-extrabold sm:size-14 sm:text-2xl',
            i < reached
              ? 'border-mint bg-mint'
              : wrong === i
                ? 'border-peach bg-peach-50'
                : missesHere >= HINT_AFTER && i === reached
                  ? 'animate-pulse border-warning bg-sun'
                  : 'border-sky bg-white',
          )}
          style={{ left: `${x}%`, top: `${y}%` }}
        >
          {i + 1}
        </button>
      ))}
    </div>
  );
}
