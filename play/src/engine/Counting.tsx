import { t } from '../strings';
import { useState } from 'react';

import { cn } from '../cn';

import type { CountingConfig } from '../types';
import { MediaImage, Tile, type RunnerProps, type TileState } from './shared';
import { clampTries, HINT_AFTER } from './utils';

/** counting: count the pictures (tap each to mark it), then tap the number. */
export function Counting({ config, onSolved, onMiss }: RunnerProps<CountingConfig>) {
  const [marked, setMarked] = useState<number[]>([]);
  const [missed, setMissed] = useState<number | null>(null);
  const [misses, setMisses] = useState(0);
  const [solved, setSolved] = useState(false);
  const hint = misses >= HINT_AFTER;

  const mark = (index: number) =>
    setMarked((list) => (list.includes(index) ? list : [...list, index]));

  const choose = (value: number) => {
    if (solved) return;
    if (value === config.count) {
      setSolved(true);
      onSolved({ answer: [value], tries: clampTries(misses + 1), hintUsed: hint });
    } else {
      setMissed(value);
      setMisses((n) => n + 1);
      onMiss();
    }
  };

  const stateOf = (value: number): TileState => {
    if (solved && value === config.count) return 'correct';
    if (missed === value) return 'miss';
    if (hint && value === config.count) return 'hint';
    return 'idle';
  };

  return (
    <div className="flex w-full flex-col items-center gap-6 max-sm:gap-4 short:flex-row short:justify-center">
      <ul
        className="flex max-w-3xl flex-wrap short:flex-1 short:gap-1 short:p-2 justify-center gap-3 rounded-child border-4 border-white bg-white/85 p-4 shadow-lg shadow-black/10"
        aria-label={t('runner.countThese')}
      >
        {Array.from({ length: config.count }, (_, index) => {
          const order = marked.indexOf(index);
          return (
            <li key={index}>
              <button
                type="button"
                onClick={() => mark(index)}
                className={cn(
                  'relative flex size-[min(5rem,11dvh)] items-center justify-center rounded-child transition-transform duration-150 active:scale-95 sm:size-24 short:size-15',
                  order >= 0 ? 'bg-sun-50' : 'bg-transparent',
                )}
                aria-label={order >= 0 ? String(order + 1) : t('runner.tapToCount')}
              >
                <MediaImage mediaId={config.object_image_id} className="size-4/5" />
                {order >= 0 && (
                  <span className="absolute -right-1 -top-1 flex size-8 items-center justify-center rounded-full bg-brand text-lg font-extrabold text-white">
                    {order + 1}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap justify-center gap-4">
        {config.options.map((value) => (
          <Tile
            key={value}
            state={stateOf(value)}
            onClick={() => choose(value)}
            className="size-20 text-4xl font-extrabold sm:size-24"
          >
            {value}
          </Tile>
        ))}
      </div>
    </div>
  );
}
