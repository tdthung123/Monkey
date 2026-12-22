import { useEffect, useState } from 'react';

import { ACT_OPTIONS, ACT_ROUNDS, ACTS, GUESS_IT, other, some, type Side } from '../content/duo';
import { shuffle } from '../engine/utils';
import { cn } from '../cn';
import { Picture } from '../Picture';
import { useSound } from '../sound';
import { goButton, panel } from '../styles';
import { Choices, CloseEyes, Say, Stars, useLater, type DuoProps } from './shared';

const NAMES = Object.fromEntries(ACTS);

/** One acts what is in the picture, the other one guesses. */
export function Act({ faces, onEnd }: DuoProps) {
  const { say, effect } = useSound();
  const later = useLater();
  const [rounds] = useState(() =>
    some(ACTS, ACT_ROUNDS).map(([secret]) => ({
      secret,
      options: shuffle([
        secret,
        ...some(
          ACTS.map(([id]) => id).filter((id) => id !== secret),
          ACT_OPTIONS - 1,
        ),
      ]),
    })),
  );
  const [n, setN] = useState(0);
  const [phase, setPhase] = useState<'close' | 'secret' | 'guess'>('close');
  const [gone, setGone] = useState<string[]>([]);
  const [right, setRight] = useState(false);
  // The grown-up acts first, to show how.
  const actor: Side = n % 2 === 0 ? 1 : 0;
  const guesser = other(actor);
  const { secret, options } = rounds[n];

  useEffect(() => {
    if (phase === 'guess') say(GUESS_IT[guesser]);
  }, [phase, guesser, say]);

  const guess = (id: string) => {
    if (id !== secret) {
      setGone([...gone, id]);
      effect('tap');
      return;
    }
    setRight(true);
    effect('correct');
    later(() => {
      if (n + 1 === ACT_ROUNDS) return onEnd();
      setN(n + 1);
      setPhase('close');
      setGone([]);
      setRight(false);
    }, 1500);
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <Stars got={n + (right ? 1 : 0)} goal={ACT_ROUNDS} />
      {phase === 'close' ? (
        <CloseEyes who={guesser} faces={faces} onReady={() => setPhase('secret')} />
      ) : phase === 'secret' ? (
        <div
          className={cn(
            panel,
            'flex w-full max-w-md flex-col items-center gap-4 p-6 text-center max-sm:gap-3 max-sm:p-4 short:max-w-2xl short:flex-row short:p-3',
          )}
          data-phase="secret"
          data-secret={secret}
        >
          <Picture id={secret} className="size-[min(11rem,22dvh)] short:size-24" />
          <p className="font-black text-4xl">{NAMES[secret]}</p>
          <p className="text-xl font-bold">Suỵt! Đừng nói ra nhé.</p>
          <button type="button" onClick={() => setPhase('guess')} className={goButton}>
            Giấu hình đi, diễn thôi!
          </button>
        </div>
      ) : (
        <>
          <Say face={faces[guesser]}>
            {right ? `Đúng rồi, ${NAMES[secret]}!` : GUESS_IT[guesser]}
          </Say>
          <Choices
            ids={options}
            names={NAMES}
            gone={gone}
            marked={right ? secret : undefined}
            onChoose={guess}
          />
        </>
      )}
    </div>
  );
}
