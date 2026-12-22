import { useEffect, useState } from 'react';

import { useSound } from '../sound';
import type { BreatheConfig } from '../types';
import { MediaImage, type RunnerProps } from './shared';

const HALF_MS = 4000;
/** Time for the instruction to be read first. */
const LEAD_MS = 3000;

/** breathe: slow breaths together with the monkey. Nothing to answer. */
export function Breathe({ config, onSolved }: RunnerProps<BreatheConfig>) {
  const { say } = useSound();
  /** -1 = getting ready; even = in, odd = out. */
  const [half, setHalf] = useState(-1);
  const total = config.rounds * 2;

  useEffect(() => {
    if (half >= 0 && half < total) say(half % 2 === 0 ? config.breatheIn : config.breatheOut);
    const timer = setTimeout(
      () => {
        if (half + 1 < total) setHalf(half + 1);
        else onSolved({ answer: null, tries: 1, hintUsed: false });
      },
      half < 0 ? LEAD_MS : HALF_MS,
    );
    return () => clearTimeout(timer);
    // One timer per half breath.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [half]);

  const breathingIn = half >= 0 && half % 2 === 0;
  return (
    <div className="flex w-full flex-col items-center gap-4">
      <div className="flex size-80 max-w-full items-center justify-center">
        <div
          className="flex size-72 items-center justify-center rounded-full bg-sky ease-in-out"
          style={{
            transform: `scale(${breathingIn ? 1 : 0.55})`,
            transitionProperty: 'transform',
            transitionDuration: `${HALF_MS}ms`,
          }}
        >
          <MediaImage mediaId="relieved-face" className="size-40" />
        </div>
      </div>
      <p
        aria-live="polite"
        className="min-h-12 rounded-full bg-white px-5 empty:invisible py-1 font-extrabold shadow-md shadow-black/10 text-4xl"
      >
        {half < 0 ? '' : breathingIn ? config.breatheIn : config.breatheOut}
      </p>
    </div>
  );
}
