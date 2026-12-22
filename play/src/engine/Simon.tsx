import { useEffect, useState } from 'react';

import { SCALE, useSound } from '../sound';
import { t } from '../strings';
import type { SimonConfig } from '../types';
import { MediaImage, Tile, type RunnerProps } from './shared';
import { clampTries } from './utils';

const FIRST_MS = 1300;
const LIGHT_MS = 650;
const GAP_MS = 250;

/** simon: watch the pictures light up, then tap them in the same order; one more each time. */
export function Simon({ config, onSolved, onMiss, onHit }: RunnerProps<SimonConfig>) {
  const { note } = useSound();
  const [order] = useState(() =>
    Array.from({ length: config.length }, () =>
      Math.floor(Math.random() * config.image_ids.length),
    ),
  );
  const [length, setLength] = useState(2);
  /** Grows to play the same row again after a mistake. */
  const [replay, setReplay] = useState(0);
  const [lit, setLit] = useState<number | null>(null);
  const [watching, setWatching] = useState(true);
  const [step, setStep] = useState(0);
  const [misses, setMisses] = useState(0);
  const [solved, setSolved] = useState(false);

  useEffect(() => {
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    const at = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));
    order.slice(0, length).forEach((picture, i) => {
      const start = FIRST_MS + i * (LIGHT_MS + GAP_MS);
      at(start, () => {
        setLit(picture);
        note(SCALE[picture * 2]);
      });
      at(start + LIGHT_MS, () => setLit(null));
    });
    at(FIRST_MS + length * (LIGHT_MS + GAP_MS), () => setWatching(false));
    return () => timers.forEach(clearTimeout);
  }, [order, length, replay, note]);

  const again = () => {
    setWatching(true);
    setStep(0);
  };
  const tap = (picture: number) => {
    if (watching || solved) return;
    if (picture !== order[step]) {
      setMisses((n) => n + 1);
      onMiss();
      again();
      setReplay((n) => n + 1);
      return;
    }
    note(SCALE[picture * 2]);
    if (step + 1 < length) {
      setStep(step + 1);
    } else if (length < config.length) {
      onHit();
      again();
      setLength(length + 1);
    } else {
      setSolved(true);
      onSolved({ answer: order, tries: clampTries(misses + 1), hintUsed: false });
    }
  };

  return (
    <div className="flex w-full max-w-md flex-col items-center gap-4">
      <p
        aria-live="polite"
        className="rounded-full bg-white px-5 py-1 font-extrabold shadow-md shadow-black/10 text-xl"
      >
        {watching ? t('runner.watch') : t('runner.yourTurn')}
      </p>
      <div
        className="grid w-full max-w-[min(28rem,60dvh)] grid-cols-2 gap-4"
        data-order={order.slice(0, length).join('')}
        data-watching={watching}
      >
        {config.image_ids.map((id, i) => (
          <Tile
            key={id}
            state={lit === i ? 'hint' : 'idle'}
            onClick={() => tap(i)}
            aria-label={String(i + 1)}
            className={`aspect-square w-full ${lit === i ? 'scale-105 border-warning!' : ''}`}
          >
            <MediaImage mediaId={id} className="size-3/5" />
          </Tile>
        ))}
      </div>
    </div>
  );
}
