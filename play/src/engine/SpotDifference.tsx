import { art } from '../art';
import { t } from '../strings';
import { useState, type MouseEvent } from 'react';

import type { SpotDifferenceConfig } from '../types';
import { type RunnerProps } from './shared';
import { clampTries, HINT_AFTER } from './utils';

/** spot_difference: tap the places where the two pictures differ (either picture). */
export function SpotDifference({
  config,
  onSolved,
  onMiss,
  onHit,
}: RunnerProps<SpotDifferenceConfig>) {
  const [found, setFound] = useState<string[]>([]);
  const [misses, setMisses] = useState(0);
  const hint = misses >= HINT_AFTER * 2;
  const hinted = hint ? config.differences.find((d) => !found.includes(d.id)) : undefined;

  const tapAt = (event: MouseEvent<HTMLButtonElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    check(x, y);
  };

  const check = (x: number, y: number) => {
    const hit = config.differences.find(
      (d) => !found.includes(d.id) && Math.hypot(d.x - x, d.y - y) <= d.r,
    );
    if (!hit) {
      setMisses((n) => n + 1);
      onMiss();
      return;
    }
    const next = [...found, hit.id];
    setFound(next);
    if (next.length === config.differences.length) {
      onSolved({ answer: next, tries: clampTries(misses + 1), hintUsed: hint });
    } else {
      onHit();
    }
  };

  const picture = (imageId: string, label: string) => {
    const asset = art(imageId);
    return (
      <button
        type="button"
        onClick={tapAt}
        aria-label={label}
        className="relative block w-full max-w-[calc((100dvh-17rem)/2)] overflow-hidden landscape:max-w-[calc(100dvh-17rem)] short:landscape:max-w-[calc(100dvh-10rem)] sm:portrait:max-w-none [@media(max-height:620px)]:portrait:max-w-none rounded-child border-4 border-white bg-white shadow-lg shadow-black/10"
      >
        {asset && (
          <img
            src={asset.url}
            alt={asset.alt}
            draggable={false}
            className="pointer-events-none block h-auto w-full select-none"
          />
        )}
        {config.differences.map((d) => {
          const show = found.includes(d.id) || hinted?.id === d.id;
          if (!show) return null;
          return (
            <span
              key={d.id}
              aria-hidden
              className={
                'pointer-events-none absolute rounded-full border-4 ' +
                (found.includes(d.id) ? 'border-success' : 'animate-pulse border-sun')
              }
              style={{
                left: `${(d.x - d.r) * 100}%`,
                top: `${(d.y - d.r) * 100}%`,
                width: `${d.r * 200}%`,
                height: `${d.r * 200}%`,
              }}
            />
          );
        })}
      </button>
    );
  };

  return (
    <div className="flex w-full max-w-4xl flex-col items-center gap-4">
      <p
        className="rounded-full bg-white px-5 py-1 font-extrabold shadow-md shadow-black/10 text-xl"
        aria-live="polite"
      >
        {t('runner.foundOf', { found: found.length, total: config.differences.length })}
      </p>
      <div className="grid w-full grid-cols-1 justify-items-center gap-3 landscape:grid-cols-2 sm:grid-cols-2 [@media(max-height:620px)]:grid-cols-2">
        {picture(config.image_a_id, t('runner.pictureA'))}
        {picture(config.image_b_id, t('runner.pictureB'))}
      </div>
    </div>
  );
}
