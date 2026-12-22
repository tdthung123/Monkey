import { useRef, useState, type PointerEvent } from 'react';

import { t } from '../strings';
import type { ActionConfig, OptionContent } from '../types';
import { nextOption, StarCount, useFrames } from './action';
import { MediaImage, type RunnerProps } from './shared';
import { clampTries } from './utils';

interface Falling {
  key: number;
  x: number;
  y: number;
  option: OptionContent;
}
/** The basket catches what comes down this close to it (share of the width). */
const REACH = 0.15;
const BASKET_Y = 0.8;

/** catch: slide the basket under the right things; the others may fall past. */
export function Catch({ config, onSolved, onMiss, onHit }: RunnerProps<ActionConfig>) {
  const [items, setItems] = useState<Falling[]>([]);
  const [basket, setBasket] = useState(0.5);
  const [got, setGot] = useState(0);
  const [misses, setMisses] = useState(0);
  const count = useRef(0);
  const wait = useRef(0);
  const done = got >= config.goal;

  useFrames((seconds) => {
    if (done) return;
    wait.current -= seconds;
    const moved = items.map((i) => ({ ...i, y: i.y + seconds * 0.24 * config.speed }));
    const atBasket = moved.filter(
      (i) => i.y >= BASKET_Y && i.y < BASKET_Y + 0.12 && Math.abs(i.x - basket) < REACH,
    );
    const next = moved.filter((i) => i.y < 1.1 && !atBasket.includes(i));
    if (wait.current <= 0) {
      wait.current = 1.7 / config.speed;
      next.push({
        key: count.current++,
        x: 0.12 + Math.random() * 0.76,
        y: -0.15,
        option: nextOption(
          config,
          next.some((i) => i.option.id === config.target.id && i.y < 0.5),
        ),
      });
    }
    setItems(next);

    const right = atBasket.filter((i) => i.option.id === config.target.id).length;
    const wrong = atBasket.length - right;
    if (wrong) {
      setMisses((n) => n + wrong);
      onMiss();
    }
    if (right) {
      setGot(got + right);
      if (got + right >= config.goal) {
        onSolved({
          answer: config.target.id,
          tries: clampTries(misses + wrong + 1),
          hintUsed: false,
        });
      } else {
        onHit();
      }
    }
  });

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setBasket(Math.min(0.9, Math.max(0.1, (e.clientX - box.left) / box.width)));
  };

  return (
    <div className="relative flex w-full max-w-2xl flex-col gap-3">
      <StarCount got={got} goal={config.goal} />
      <div
        onPointerDown={move}
        onPointerMove={move}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') setBasket((x) => Math.max(0.1, x - 0.1));
          if (e.key === 'ArrowRight') setBasket((x) => Math.min(0.9, x + 0.1));
        }}
        role="group"
        aria-label={t('runner.playArea')}
        className="relative h-[58dvh] min-h-64 short:h-[calc(100dvh-7rem)] short:min-h-0 w-full touch-none overflow-hidden rounded-child border-4 border-white shadow-lg shadow-black/10 bg-linear-to-b from-sky-50 to-mint"
      >
        {!done &&
          items.map((i) => (
            <span
              key={i.key}
              data-falling={i.option.id === config.target.id ? 'right' : 'other'}
              className="absolute size-16 -translate-x-1/2 -translate-y-1/2 sm:size-20"
              style={{ left: `${i.x * 100}%`, top: `${i.y * 100}%` }}
            >
              <MediaImage mediaId={i.option.image_id} className="size-full" />
            </span>
          ))}
        <span
          role="img"
          aria-label={t('runner.basket')}
          className="absolute size-24 -translate-x-1/2 -translate-y-1/2 sm:size-28"
          style={{ left: `${basket * 100}%`, top: `${(BASKET_Y + 0.07) * 100}%` }}
        >
          <MediaImage mediaId="basket" className="size-full" />
        </span>
      </div>
    </div>
  );
}
