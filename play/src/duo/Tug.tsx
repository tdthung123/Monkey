import { useEffect, useRef, useState } from 'react';

import { cn } from '../cn';
import { pullOf, TUG_GO, TUG_GOAL, type Side } from '../content/duo';
import { onTouch } from '../engine/action';
import { Picture } from '../Picture';
import { SCALE, useSound } from '../sound';
import { Say, Score, useLater, type DuoProps } from './shared';

const SIDES: Side[] = [0, 1];
const READY_MS = 1500;

/** Tug of war with taps. A tap of the child pulls more than one of the grown-up. */
export function Tug({ faces, onEnd }: DuoProps) {
  const { say, note, effect } = useSound();
  const later = useLater();
  const [n, setN] = useState(0);
  const [won, setWon] = useState([0, 0]);
  /** Where the ribbon is: -1 is won by the child (left), 1 by the grown-up. */
  const [at, setAt] = useState(0);
  const [going, setGoing] = useState(false);
  const began = useRef(0);
  const winner: Side | null = at <= -1 ? 0 : at >= 1 ? 1 : null;

  useEffect(() => {
    say(TUG_GO);
    const timer = setTimeout(() => {
      began.current = Date.now();
      setGoing(true);
    }, READY_MS);
    return () => clearTimeout(timer);
  }, [say, n]);

  const pull = (side: Side) => {
    if (!going || winner !== null) return;
    const far = pullOf(side, (Date.now() - began.current) / 1000);
    const next = Math.max(-1, Math.min(1, at + (side === 0 ? -far : far)));
    setAt(next);
    note(SCALE[side === 0 ? 4 : 0]);
    if (Math.abs(next) < 1) return;
    setGoing(false);
    effect('correct');
    const points = won.map((x, i) => x + (i === side ? 1 : 0));
    setWon(points);
    later(() => {
      if (points[side] >= TUG_GOAL) return onEnd(points);
      setAt(0);
      setN(n + 1);
    }, 1800);
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center gap-4 short:gap-2">
      <Score faces={faces} won={won} />
      <Say className="short:hidden">
        {winner !== null ? (winner === 0 ? 'Bé kéo khỏe quá!' : 'Bố mẹ kéo khỏe quá!') : TUG_GO}
      </Say>
      <div
        className="relative h-[min(9rem,17dvh)] w-full overflow-hidden rounded-child border-4 border-white bg-linear-to-b from-[#8fdcff] from-60% to-[#6cc653] to-60% short:h-24"
        data-at={at.toFixed(2)}
        data-going={going}
      >
        {['left-[25%]', 'left-[75%]'].map((x) => (
          <span key={x} className={cn('absolute inset-y-0 w-1 -translate-x-1/2 bg-white/80', x)} />
        ))}
        <div
          className="absolute inset-y-0 left-0 flex w-full items-center justify-between transition-transform duration-100"
          style={{ transform: `translateX(${at * 25}%)` }}
        >
          <span className="absolute left-[20%] right-[20%] h-2.5 rounded-full bg-[#b9733a]" />
          <span className="absolute left-1/2 h-12 w-3 -translate-x-1/2 rounded-full bg-[#dc2626]" />
          {SIDES.map((side) => (
            <Picture
              key={side}
              id={faces[side]}
              className={cn(
                'absolute size-20 short:size-16',
                side === 0 ? 'left-[4%] -rotate-12' : 'right-[4%] rotate-12',
              )}
            />
          ))}
        </div>
      </div>
      <div className="grid w-full grid-cols-2 gap-4">
        {SIDES.map((side) => (
          <button
            key={side}
            type="button"
            data-pull={side}
            aria-label={side === 0 ? 'Bé kéo' : 'Bố mẹ kéo'}
            {...onTouch(() => pull(side))}
            className={cn(
              'chunky flex h-[24dvh] short:h-24 touch-none select-none flex-col items-center justify-center gap-2 rounded-child border-4 border-white font-black text-3xl',
              side === 0 ? 'edge-amber-600 bg-sun' : 'edge-sky-700 bg-sky',
              !going && 'opacity-60',
            )}
          >
            <Picture id={faces[side]} className="size-[min(5rem,11dvh)] short:size-12" />
            Kéo!
          </button>
        ))}
      </div>
    </div>
  );
}
