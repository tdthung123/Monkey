import { Check } from 'lucide-react';
import { useState } from 'react';

import { TOO_FEW, TOO_MANY } from '../content/lessons';
import { t } from '../strings';
import type { FeedConfig } from '../types';
import { MediaImage, Tile, type RunnerProps } from './shared';
import { clampTries, HINT_AFTER } from './utils';

/** feed: move exactly the asked number of things onto the monkey's plate, then confirm. */
export function Feed({ config, onSolved, onMiss, onHit }: RunnerProps<FeedConfig>) {
  const [given, setGiven] = useState<number[]>([]);
  const [misses, setMisses] = useState(0);
  const [solved, setSolved] = useState(false);
  const hint = misses >= HINT_AFTER;
  const all = Array.from({ length: config.available }, (_, i) => i);

  const toggle = (i: number) => {
    if (solved) return;
    setGiven((list) => (list.includes(i) ? list.filter((x) => x !== i) : [...list, i]));
    onHit();
  };
  const check = () => {
    if (solved) return;
    if (given.length === config.count) {
      setSolved(true);
      onSolved({ answer: given.length, tries: clampTries(misses + 1), hintUsed: hint });
    } else {
      setMisses((n) => n + 1);
      onMiss(given.length > config.count ? TOO_MANY : TOO_FEW);
    }
  };
  const food = (i: number) => (
    <button
      key={i}
      type="button"
      onClick={() => toggle(i)}
      aria-label={String(i + 1)}
      className="flex size-[min(4rem,8.5dvh)] items-center justify-center rounded-2xl active:scale-90 short:size-12"
    >
      <MediaImage mediaId={config.food} className="size-4/5" />
    </button>
  );

  return (
    <div className="flex w-full max-w-2xl flex-col items-center gap-4 max-sm:gap-3 short:max-w-4xl short:flex-row">
      <div className="flex w-full items-center gap-3">
        <MediaImage
          mediaId={solved ? 'monkey' : 'monkey-face'}
          className="size-24 shrink-0 sm:size-32 short:size-16"
        />
        <div
          role="group"
          aria-label={t('runner.plate')}
          className="flex min-h-[min(9rem,20dvh)] flex-1 flex-wrap short:min-h-[calc(100dvh-8rem)] content-center justify-center gap-1 rounded-child border-4 border-sky bg-white p-2"
        >
          {given.map(food)}
        </div>
        {hint && (
          <span className="text-4xl font-extrabold text-warning">
            {given.length}/{config.count}
          </span>
        )}
      </div>
      <div
        role="group"
        aria-label={t('runner.table')}
        className="flex min-h-[min(9rem,20dvh)] w-full flex-wrap short:min-h-[calc(100dvh-8rem)] content-center justify-center gap-1 rounded-child border-4 border-white bg-sun-50 p-2 shadow-lg shadow-black/10"
      >
        {all.filter((i) => !given.includes(i)).map(food)}
      </div>
      <Tile
        onClick={check}
        disabled={!given.length}
        aria-label={t('runner.done')}
        className="min-h-[min(5rem,11dvh)] min-w-32 short:min-h-20 short:min-w-20 border-white! edge-green-900! bg-go! text-white! disabled:opacity-40"
      >
        <Check className="size-10" aria-hidden />
      </Tile>
    </div>
  );
}
