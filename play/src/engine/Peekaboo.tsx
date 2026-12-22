import { useEffect, useRef, useState } from 'react';

import { cn } from '../cn';
import { t } from '../strings';
import type { ActionConfig, OptionContent } from '../types';
import { nextOption, onTouch, StarCount } from './action';
import { CardFace, type RunnerProps } from './shared';
import { clampTries, HINT_AFTER, shuffle } from './utils';

const HOLES = 6;
const UP_MS = 2600;
const DOWN_MS = 450;

type Holes = Array<OptionContent | null>;
const EMPTY: Holes = Array.from({ length: HOLES }, () => null);

/** peekaboo: pictures pop out of the bushes; tap the right one before it hides. */
export function Peekaboo({ config, onSolved, onMiss, onHit }: RunnerProps<ActionConfig>) {
  const [holes, setHoles] = useState<Holes>(EMPTY);
  const [got, setGot] = useState(0);
  const [misses, setMisses] = useState(0);
  const last = useRef(-1);
  const hint = misses >= HINT_AFTER;
  const done = got >= config.goal;

  useEffect(() => {
    if (done) return;
    let timer: ReturnType<typeof setTimeout>;
    const show = () => {
      const next = [...EMPTY];
      // Not the same bush twice in a row.
      const spots = shuffle(
        Array.from({ length: HOLES }, (_, i) => i).filter((i) => i !== last.current),
      );
      last.current = spots[0];
      spots.slice(0, 3).forEach((spot, i) => {
        next[spot] = nextOption(config, i > 0);
      });
      setHoles(next);
      timer = setTimeout(hide, UP_MS / config.speed);
    };
    const hide = () => {
      setHoles(EMPTY);
      timer = setTimeout(show, DOWN_MS);
    };
    timer = setTimeout(show, DOWN_MS);
    return () => clearTimeout(timer);
  }, [config, done]);

  const tap = (index: number) => {
    const option = holes[index];
    if (!option || done) return;
    if (option.id !== config.target.id) {
      setMisses((n) => n + 1);
      onMiss();
      return;
    }
    setHoles((list) => list.map((o, i) => (i === index ? null : o)));
    setGot(got + 1);
    if (got + 1 >= config.goal) {
      onSolved({ answer: config.target.id, tries: clampTries(misses + 1), hintUsed: hint });
    } else {
      onHit();
    }
  };

  return (
    <div className="relative flex w-full max-w-3xl flex-col gap-3">
      <StarCount got={got} goal={config.goal} />
      <div
        className="grid touch-manipulation grid-cols-2 gap-3 rounded-child border-4 border-white bg-mint p-3 shadow-lg shadow-black/10 sm:grid-cols-3 landscape:grid-cols-3"
        role="group"
        aria-label={t('runner.playArea')}
      >
        {holes.map((option, i) => (
          <button
            key={i}
            type="button"
            {...onTouch(() => tap(i))}
            data-right={option?.id === config.target.id}
            aria-label={option ? (option.text ?? option.id) : t('runner.slot', { n: i + 1 })}
            className="relative flex h-[min(9rem,16dvh)] items-end justify-center overflow-hidden rounded-child bg-mint-50 landscape:h-[min(9rem,24dvh)] short:h-26"
          >
            <span
              className={cn(
                'absolute bottom-7 max-sm:bottom-5 short:bottom-5 flex items-center justify-center rounded-2xl bg-white p-2 max-sm:p-1 short:p-1 transition-transform duration-200',
                option ? 'translate-y-0' : 'translate-y-40',
                hint && option?.id === config.target.id && 'ring-4 ring-sun',
              )}
            >
              {option && (
                <CardFace card={option} imageClass="size-[min(4.5rem,9dvh)] short:size-15" />
              )}
            </span>
            <span
              aria-hidden
              className="absolute -bottom-6 h-16 w-[115%] rounded-[50%] border-t-4 border-success/40 bg-[#5cb46c]"
            />
          </button>
        ))}
      </div>
    </div>
  );
}
