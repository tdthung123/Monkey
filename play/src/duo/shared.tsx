import { useEffect, useRef, type ReactNode } from 'react';

import { cn } from '../cn';
import { CLOSE_EYES, type Side } from '../content/duo';
import { StarCount } from '../engine/action';
import { Picture } from '../Picture';
import { useSound } from '../sound';
import { goButton, panel } from '../styles';

/** What every game for two gets. */
export interface DuoProps {
  /** Pictures of the child and of the grown-up. */
  faces: string[];
  /** Points of both, or nothing when they played together. */
  onEnd: (won?: number[]) => void;
}

/** Runs something a little later, unless the game was left. */
export function useLater() {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (act: () => void, ms: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(act, ms);
  };
}

export function Score({ faces, won, turn }: { faces: string[]; won: number[]; turn?: Side }) {
  return (
    // A phone on its side: next to the title, to leave the height to the game.
    <div
      className="flex w-full items-center justify-between short:-mt-20 short:mb-1 short:w-auto short:gap-4 short:self-end"
      data-duo-turn={turn}
    >
      {won.map((n, who) => (
        <span
          key={who}
          className={cn(
            'flex items-center gap-2 rounded-full border-4 bg-white px-3 py-1 font-black text-3xl',
            turn === who ? 'scale-110 border-sun' : 'border-white',
            turn !== undefined && turn !== who && 'opacity-80',
          )}
        >
          <Picture id={faces[who]} className="size-11" />
          {n}
        </span>
      ))}
    </div>
  );
}

/** What they reached together. */
export function Stars({ got, goal }: { got: number; goal: number }) {
  return (
    <div className="short:absolute short:right-64 short:top-4">
      <StarCount got={got} goal={goal} />
    </div>
  );
}

/** Whose turn it is, and what to do. */
export function Say({
  face,
  className,
  children,
}: {
  face?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <p
      aria-live="polite"
      className={cn(
        panel,
        'flex items-center gap-3 px-4 py-2 font-black text-xl sm:text-2xl short:text-lg',
        className,
      )}
    >
      {face && <Picture id={face} className="size-12 shrink-0" />}
      {children}
    </p>
  );
}

/** One of the two must not see what comes next. */
export function CloseEyes({
  who,
  faces,
  onReady,
}: {
  who: Side;
  faces: string[];
  onReady: () => void;
}) {
  const { say } = useSound();
  useEffect(() => {
    say(CLOSE_EYES[who]);
  }, [say, who]);
  return (
    <div
      className={cn(
        panel,
        'mx-auto flex max-w-md flex-col items-center gap-5 p-6 text-center short:max-w-2xl short:flex-row short:gap-10',
      )}
      data-phase="close"
    >
      <span className="relative">
        <Picture id={faces[who]} className="size-32 short:size-20" />
        <Picture id="see-no-evil-monkey" className="absolute -bottom-3 -right-8 size-16" />
      </span>
      <p className="font-black text-3xl">{CLOSE_EYES[who]}</p>
      <button type="button" onClick={onReady} className={goButton}>
        Nhắm rồi
      </button>
    </div>
  );
}

/** Pictures to choose from, two by two. */
export function Choices({
  ids,
  names,
  gone = [],
  marked,
  onChoose,
}: {
  ids: string[];
  names?: Record<string, string>;
  /** Tried already. */
  gone?: string[];
  marked?: string;
  onChoose: (id: string) => void;
}) {
  return (
    <div className="grid w-full max-w-[min(28rem,40dvh)] grid-cols-2 gap-4 short:max-w-2xl short:grid-cols-4">
      {ids.map((id) => (
        <button
          key={id}
          type="button"
          data-choice={id}
          disabled={gone.includes(id) || marked !== undefined}
          aria-label={names?.[id]}
          onClick={() => onChoose(id)}
          className={cn(
            'chunky flex aspect-square items-center justify-center rounded-child border-4 bg-white',
            marked === id ? 'edge-green-600 border-go bg-mint' : 'edge-sky-300 border-white',
            (gone.includes(id) || (marked !== undefined && marked !== id)) && 'opacity-40',
          )}
        >
          <Picture id={id} className="size-3/4" />
        </button>
      ))}
    </div>
  );
}
