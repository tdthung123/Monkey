import { useEffect, useState } from 'react';

import {
  DID_NOT_KNOW,
  GUESS_CHOICE,
  KNEW,
  KNOW_TOPICS,
  LIKES,
  other,
  some,
  type Side,
} from '../content/duo';
import { Picture } from '../Picture';
import { useSound } from '../sound';
import { goButton } from '../styles';
import { Choices, CloseEyes, Say, Stars, type DuoProps } from './shared';

/** One chooses what they like best, the other one guesses it: how well do they know each other? */
export function Know({ faces, onEnd }: DuoProps) {
  const { say, effect } = useSound();
  const [topics] = useState(() => some(LIKES, KNOW_TOPICS));
  const [n, setN] = useState(0);
  const [phase, setPhase] = useState<'close' | 'choose' | 'guess'>('close');
  const [chosen, setChosen] = useState('');
  const [guessed, setGuessed] = useState<string | null>(null);
  const [hits, setHits] = useState(0);
  const chooser: Side = n % 2 === 0 ? 0 : 1;
  const guesser = other(chooser);
  const { ask, options } = topics[n >> 1];

  useEffect(() => {
    if (phase === 'choose') say(ask[chooser]);
    if (phase === 'guess') say(GUESS_CHOICE[guesser]);
  }, [phase, ask, chooser, guesser, say]);

  const guess = (id: string) => {
    setGuessed(id);
    const right = id === chosen;
    if (right) setHits(hits + 1);
    effect(right ? 'correct' : 'tap');
    say(right ? KNEW : DID_NOT_KNOW, 0.4);
  };
  const next = () => {
    if (n + 1 === topics.length * 2) return onEnd();
    setN(n + 1);
    setPhase('close');
    setGuessed(null);
  };

  return (
    <div className="flex flex-col items-center gap-4" data-round={n}>
      <Stars got={hits} goal={topics.length * 2} />
      {phase === 'close' ? (
        <CloseEyes who={guesser} faces={faces} onReady={() => setPhase('choose')} />
      ) : phase === 'choose' ? (
        <>
          <Say face={faces[chooser]}>{ask[chooser]}</Say>
          <Choices
            ids={options}
            onChoose={(id) => {
              setChosen(id);
              setPhase('guess');
            }}
          />
        </>
      ) : (
        <>
          <div className="flex flex-col items-center gap-4 short:flex-row">
            <Say face={faces[guesser]}>
              {guessed === null ? GUESS_CHOICE[guesser] : guessed === chosen ? KNEW : DID_NOT_KNOW}
            </Say>
            {guessed !== null && (
              <button type="button" onClick={next} className={goButton}>
                <Picture id="two-hearts" className="size-9" />
                Tiếp nào!
              </button>
            )}
          </div>
          <Choices ids={options} marked={guessed === null ? undefined : chosen} onChoose={guess} />
        </>
      )}
    </div>
  );
}
