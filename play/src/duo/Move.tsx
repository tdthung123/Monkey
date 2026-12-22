import { useEffect, useState } from 'react';

import { cn } from '../cn';
import { LAST_MOVE, MOVE_ROUNDS, MOVE_SECONDS, MOVES, some } from '../content/duo';
import { Mina } from '../Mina';
import { Picture } from '../Picture';
import { useSound } from '../sound';
import { goButton, panel } from '../styles';
import { Stars, type DuoProps } from './shared';

/** Away from the screen: Mina calls, everybody does it until the time is up. */
export function Move({ onEnd }: DuoProps) {
  const { say, effect } = useSound();
  const [moves] = useState(() => [...some(MOVES, MOVE_ROUNDS - 1), LAST_MOVE]);
  const [n, setN] = useState(0);
  const [left, setLeft] = useState(MOVE_SECONDS);
  const [icon, text] = moves[n];

  useEffect(() => {
    say(text);
  }, [say, text]);
  useEffect(() => {
    if (left <= 0) return;
    const timer = setTimeout(() => {
      setLeft(left - 1);
      if (left === 1) effect('correct');
    }, 1000);
    return () => clearTimeout(timer);
  }, [left, effect]);

  return (
    <div className="flex flex-col items-center gap-4" data-round={n}>
      <Stars got={n + (left ? 0 : 1)} goal={MOVE_ROUNDS} />
      <div
        className={cn(
          panel,
          'flex w-full max-w-xl flex-col items-center gap-4 p-6 text-center max-sm:gap-3 max-sm:p-4 short:flex-row short:gap-6 short:p-3',
        )}
      >
        <span className="flex shrink-0 items-end">
          <span className="animate-[jog_500ms_ease-in-out_infinite]">
            <Mina className="w-[min(7rem,14dvh)] short:w-16" />
          </span>
          <Picture
            id={icon}
            className="size-[min(9rem,17dvh)] animate-[float_2s_ease-in-out_infinite] short:size-16"
          />
        </span>
        <p className="font-black text-2xl leading-tight sm:text-4xl short:text-2xl">{text}</p>
        <div className="flex w-full flex-col items-center gap-4">
          <p className="font-black text-5xl tabular-nums" role="timer">
            {left || 'Hay quá!'}
          </p>
          <button
            type="button"
            onClick={() => {
              if (n + 1 === moves.length) return onEnd();
              setN(n + 1);
              setLeft(MOVE_SECONDS);
            }}
            className={goButton}
          >
            {n + 1 === moves.length ? 'Xong rồi!' : 'Động tác khác'}
          </button>
        </div>
      </div>
    </div>
  );
}
