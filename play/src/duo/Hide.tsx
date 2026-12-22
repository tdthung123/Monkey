import { useEffect, useState } from 'react';

import { cn } from '../cn';
import {
  FAR,
  FOUND,
  HIDE_IT,
  isNear,
  NEAR,
  other,
  SEEK_IT,
  SEEKS,
  SPOTS,
  starsFor,
  type Side,
} from '../content/duo';
import { shuffle } from '../engine/utils';
import { Picture } from '../Picture';
import { useSound } from '../sound';
import { CloseEyes, Say, Score, useLater, type DuoProps } from './shared';

/** One hides Mina, the other one looks for her and hears how near she is. */
export function Hide({ faces, onEnd }: DuoProps) {
  const { say, effect } = useSound();
  const later = useLater();
  const [spots] = useState(() => shuffle(SPOTS));
  const [n, setN] = useState(0);
  const [phase, setPhase] = useState<'close' | 'hide' | 'seek'>('close');
  const [place, setPlace] = useState(-1);
  const [looked, setLooked] = useState<number[]>([]);
  const [won, setWon] = useState([0, 0]);
  const seeker: Side = n % 2 === 0 ? 0 : 1;
  const hider = other(seeker);
  const last = looked.at(-1);
  const found = last === place && phase === 'seek';

  useEffect(() => {
    if (phase === 'hide') say(HIDE_IT[hider]);
    if (phase === 'seek') say(SEEK_IT[seeker]);
  }, [phase, hider, seeker, say]);

  const tap = (i: number) => {
    if (phase === 'hide') {
      setPlace(i);
      setPhase('seek');
      return;
    }
    const all = [...looked, i];
    setLooked(all);
    if (i !== place) {
      effect('tap');
      say(isNear(i, place) ? NEAR : FAR);
      return;
    }
    const next = won.map((x, who) => x + (who === seeker ? starsFor(all.length) : 0));
    setWon(next);
    effect('correct');
    say(FOUND, 0.3);
    later(() => {
      if (n + 1 === SEEKS * 2) return onEnd(next);
      setN(n + 1);
      setLooked([]);
      setPhase('close');
    }, 2200);
  };

  const words =
    phase === 'hide'
      ? HIDE_IT[hider]
      : last === undefined
        ? SEEK_IT[seeker]
        : found
          ? FOUND
          : isNear(last, place)
            ? NEAR
            : FAR;
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-4 short:max-w-3xl">
      <Score faces={faces} won={won} turn={seeker} />
      {phase === 'close' ? (
        <CloseEyes who={seeker} faces={faces} onReady={() => setPhase('hide')} />
      ) : (
        <div className="flex w-full flex-col items-center gap-4 short:flex-row short:justify-center">
          <Say face={faces[phase === 'hide' ? hider : seeker]}>{words}</Say>
          <div
            className="grid w-full grid-cols-4 gap-2 rounded-child border-4 border-white bg-linear-to-b from-[#c4f09a] to-[#7ccc60] p-3 shadow-lg sm:gap-3 landscape:max-w-[70dvh] short:landscape:max-w-[17rem] short:gap-1 short:p-1.5"
            data-phase={phase}
          >
            {spots.map((id, i) => {
              const open = looked.includes(i);
              return (
                <button
                  key={id}
                  type="button"
                  data-spot={i}
                  aria-label={`Chỗ ${i + 1}`}
                  disabled={open || found}
                  onClick={() => tap(i)}
                  className={cn(
                    'relative flex aspect-square items-center justify-center rounded-2xl bg-white/60',
                    open && i !== place && (isNear(i, place) ? 'bg-sun' : 'bg-sky-100 opacity-60'),
                  )}
                >
                  <Picture
                    id={id}
                    className={cn('size-4/5', open && i === place && 'opacity-40')}
                  />
                  {open && i === place && (
                    <Picture
                      id="monkey-face"
                      className="absolute size-4/5 animate-[celebrate_400ms_ease-out]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
