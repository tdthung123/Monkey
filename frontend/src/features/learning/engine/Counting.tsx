import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/cn';

import type { CountingConfig } from '../types';
import { MediaImage, Tile, type RunnerProps, type TileState } from './shared';
import { clampTries, HINT_AFTER } from './utils';

/** counting: count the pictures (tap each to mark it), then tap the number. */
export function Counting({ config, media, onSolved, onMiss }: RunnerProps<CountingConfig>) {
  const { t } = useTranslation();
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
    <div className="flex flex-col items-center gap-6">
      <ul
        className="flex max-w-3xl flex-wrap justify-center gap-3 rounded-child bg-white/70 p-4"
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
                  'relative flex size-20 items-center justify-center rounded-child transition-transform duration-150 active:scale-95 sm:size-24',
                  order >= 0 ? 'bg-sun-50' : 'bg-transparent',
                )}
                aria-label={order >= 0 ? String(order + 1) : t('runner.tapToCount')}
              >
                <MediaImage
                  mediaId={config.object_image_id}
                  media={media}
                  className="size-16 sm:size-20"
                />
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
