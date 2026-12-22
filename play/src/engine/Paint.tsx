import { useState } from 'react';

import { COLORS } from '../art';
import { cn } from '../cn';
import { t } from '../strings';
import type { PaintConfig } from '../types';
import type { RunnerProps } from './shared';
import { clampTries, HINT_AFTER } from './utils';

/** paint: choose a colour, then tap the part that has it in the sample. */
export function Paint({ config, onSolved, onMiss, onHit }: RunnerProps<PaintConfig>) {
  const [color, setColor] = useState(config.palette[0]);
  const [painted, setPainted] = useState<string[]>([]);
  const [misses, setMisses] = useState(0);
  const hint = misses >= HINT_AFTER;

  const paint = (region: PaintConfig['regions'][number]) => {
    if (painted.includes(region.id)) return;
    if (region.color !== color) {
      setMisses((n) => n + 1);
      onMiss();
      return;
    }
    const next = [...painted, region.id];
    setPainted(next);
    if (next.length === config.regions.length) {
      onSolved({ answer: next, tries: clampTries(misses + 1), hintUsed: hint });
    } else {
      onHit();
    }
  };

  return (
    <div className="flex w-full max-w-3xl flex-col items-center gap-4 landscape:flex-row landscape:justify-center">
      <svg
        viewBox="0 0 100 100"
        role="img"
        aria-label={t('runner.sample')}
        className="w-[min(7rem,14dvh)] shrink-0 rounded-2xl bg-white p-1 shadow-lg shadow-black/10 sm:w-40"
      >
        {config.regions.map((r) => (
          <path key={r.id} d={r.d} fill={COLORS[r.color].hex} stroke="#1f2937" />
        ))}
      </svg>
      <svg
        viewBox="0 0 100 100"
        role="group"
        aria-label={t('runner.canvas')}
        className="w-full max-w-[clamp(12.5rem,100dvh-25rem,26rem)] rounded-child bg-white p-2 shadow-lg shadow-black/10 landscape:max-w-[62dvh]"
      >
        {config.regions.map((r) => (
          <path
            key={r.id}
            d={r.d}
            data-color={r.color}
            onClick={() => paint(r)}
            fill={painted.includes(r.id) ? COLORS[r.color].hex : '#fff'}
            stroke={hint && !painted.includes(r.id) && r.color === color ? '#e0a800' : '#1f2937'}
            strokeWidth={hint && !painted.includes(r.id) && r.color === color ? 2.5 : 1}
            strokeLinejoin="round"
            className="cursor-pointer"
          />
        ))}
      </svg>
      <div
        role="group"
        aria-label={t('runner.palette')}
        className="flex flex-wrap justify-center gap-3 landscape:flex-col short:gap-2"
      >
        {config.palette.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setColor(c)}
            data-color={c}
            aria-pressed={c === color}
            aria-label={`màu ${COLORS[c].name}`}
            className={cn(
              'size-16 rounded-full border-4 short:size-13 shadow-lg shadow-black/10 transition-transform',
              c === color ? 'scale-110 border-ink' : 'border-white',
            )}
            style={{ background: COLORS[c].hex }}
          />
        ))}
      </div>
    </div>
  );
}
