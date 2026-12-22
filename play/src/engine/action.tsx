import { Star } from 'lucide-react';
import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';

import { cn } from '../cn';
import { t } from '../strings';
import type { ActionConfig, OptionContent } from '../types';

/** Calls `step` on every animation frame with the seconds since the last one. */
export function useFrames(step: (seconds: number) => void) {
  const latest = useRef(step);
  useEffect(() => {
    latest.current = step;
  });
  useEffect(() => {
    let last = performance.now();
    let id = requestAnimationFrame(function frame(now) {
      // After a pause (other tab, locked phone) go on from where the game was.
      const seconds = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      latest.current(seconds);
      id = requestAnimationFrame(frame);
    });
    return () => cancelAnimationFrame(id);
  }, []);
}

/** The next picture to show: a right one when none is on screen, else a mix. */
export function nextOption(config: ActionConfig, targetOnScreen: boolean): OptionContent {
  if (!targetOnScreen || Math.random() < 0.35) return config.target;
  return config.others[Math.floor(Math.random() * config.others.length)];
}

/** Moving things react when the finger lands, not when it lifts; Enter and Space work too. */
export const onTouch = (act: () => void) => ({
  onPointerDown: (e: PointerEvent) => {
    e.preventDefault();
    act();
  },
  onKeyDown: (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') act();
  },
});

export function StarCount({ got, goal }: { got: number; goal: number }) {
  return (
    <div
      role="img"
      className="pointer-events-none mx-auto flex justify-center gap-1 rounded-full bg-white/90 px-3 py-1 short:absolute short:left-3 short:top-2 short:z-10"
      aria-label={t('runner.gotOf', { found: got, total: goal })}
    >
      {Array.from({ length: goal }, (_, i) => (
        <Star
          key={i}
          aria-hidden
          className={cn('size-8', i < got ? 'fill-sun text-warning' : 'fill-ink/5 text-ink/25')}
        />
      ))}
    </div>
  );
}
