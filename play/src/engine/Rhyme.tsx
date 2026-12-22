import { ArrowRight, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { cn } from '../cn';
import { useSound } from '../sound';
import { t } from '../strings';
import type { RhymeConfig } from '../types';
import { onTouch } from './action';
import { MediaImage, type RunnerProps } from './shared';

/** Time for the instruction to be read first. */
const LEAD_MS = 3200;

/** rhyme: the lines are read one by one while the child beats the drum. Nothing to answer. */
export function Rhyme({ config, onSolved }: RunnerProps<RhymeConfig>) {
  const { say, note } = useSound();
  const { lines } = config;
  /** -1 = getting ready; lines.length = finished. */
  const [line, setLine] = useState(-1);
  const [beats, setBeats] = useState(0);
  const current = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (line < 0) {
      const timer = setTimeout(() => setLine(0), LEAD_MS);
      return () => clearTimeout(timer);
    }
    current.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    let here = true;
    if (line < lines.length) say(lines[line], 0.1, () => here && setLine(line + 1));
    return () => {
      here = false;
    };
  }, [line, lines, say]);

  const finished = line >= lines.length;
  return (
    <div className="flex w-full max-w-3xl flex-col items-center gap-5 max-sm:gap-3 landscape:flex-row landscape:justify-center">
      <ol className="w-full max-w-md rounded-child border-4 border-white bg-white/95 p-4 text-center shadow-lg shadow-black/10 short:max-h-[62dvh] short:overflow-y-auto">
        {lines.map((text, i) => (
          <li
            key={i}
            ref={i === line ? current : null}
            className={cn(
              'rounded-2xl px-2 py-1 text-xl max-sm:py-0.5 max-sm:text-lg font-extrabold transition-colors sm:text-2xl',
              i === line ? 'bg-sun' : i < line ? 'text-ink' : 'text-ink-soft',
            )}
          >
            {text}
          </li>
        ))}
      </ol>
      <div className="flex flex-col items-center gap-4">
        <button
          type="button"
          aria-label={t('runner.drum')}
          {...onTouch(() => {
            note(beats % 2 ? 110 : 147);
            setBeats(beats + 1);
          })}
          className="chunky edge-amber-600 flex size-[min(9rem,15dvh)] sm:size-36 touch-manipulation items-center justify-center rounded-full border-4 border-white bg-sun short:size-28"
        >
          <span key={beats} className={cn(beats > 0 && 'animate-[celebrate_200ms_ease-out]')}>
            <MediaImage
              mediaId="drum"
              className="size-[min(6rem,10dvh)] sm:size-24 short:size-18"
            />
          </span>
        </button>
        <div className="flex min-h-18 items-center gap-4">
          {finished && (
            <>
              <button
                type="button"
                onClick={() => setLine(0)}
                aria-label={t('runner.again')}
                className="chunky edge-slate-300 flex size-16 items-center justify-center rounded-full bg-white text-brand"
              >
                <RotateCcw className="size-8" aria-hidden />
              </button>
              <button
                type="button"
                // A long rhyme fills a small screen: bring the arrow into view.
                ref={(button) => button?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })}
                onClick={() => onSolved({ answer: null, tries: 1, hintUsed: false })}
                aria-label={t('runner.next')}
                className="chunky edge-green-900 flex h-16 w-28 items-center justify-center rounded-child bg-go text-white"
              >
                <ArrowRight className="size-10" aria-hidden />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
