import { useEffect, useState } from 'react';

import { cn } from '../cn';
import { HANDS, RPS_GO, RPS_GOAL, SAME_HAND, winner, type Side } from '../content/duo';
import { Picture } from '../Picture';
import { useSound } from '../sound';
import { Say, Score, useLater, type DuoProps } from './shared';

const SIDES: Side[] = [0, 1];
const SHOW_MS = 2600;

/** Rock, paper, scissors: luck, so the child wins as often as the grown-up. */
export function Hands({ faces, onEnd }: DuoProps) {
  const { say, effect } = useSound();
  const later = useLater();
  const [n, setN] = useState(0);
  const [won, setWon] = useState([0, 0]);
  const [hands, setHands] = useState<Array<number | null>>([null, null]);
  const [child, parent] = hands;
  const shown = child !== null && parent !== null;
  const best = shown ? winner(child, parent) : null;

  useEffect(() => {
    say(RPS_GO);
  }, [say, n]);

  const choose = (side: Side, hand: number) => {
    const next = hands.map((h, i) => (i === side ? hand : h));
    setHands(next);
    effect('tap');
    const [a, b] = next;
    if (a === null || b === null) return;
    const who = winner(a, b);
    const points = won.map((x, i) => x + (i === who ? 1 : 0));
    setWon(points);
    if (who !== null) effect('correct');
    say(who === null ? SAME_HAND : HANDS[next[who]!].wins, 0.3);
    later(() => {
      if (Math.max(...points) >= RPS_GOAL) return onEnd(points);
      setHands([null, null]);
      setN(n + 1);
    }, SHOW_MS);
  };

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-4 short:gap-2">
      <Score faces={faces} won={won} />
      <Say>{!shown ? RPS_GO : best === null ? SAME_HAND : HANDS[hands[best]!].wins}</Say>
      <div className="grid w-full grid-cols-2 gap-4" data-shown={shown}>
        {SIDES.map((side) => {
          const hand = hands[side];
          return (
            <div
              key={side}
              data-side={side}
              className={cn(
                'flex min-h-[min(22rem,50dvh)] flex-col items-center justify-center gap-3 rounded-child border-4 border-white p-3 max-sm:gap-2 max-sm:p-2 short:min-h-32 short:flex-row',
                side === 0 ? 'bg-sun' : 'bg-sky',
                shown && best === side && 'outline-6 outline-go',
              )}
            >
              {shown ? (
                <Picture
                  id={HANDS[hand!].icon}
                  className="size-32 animate-[celebrate_400ms_ease-out] short:size-28"
                />
              ) : hand !== null ? (
                <>
                  <Picture id={faces[side]} className="size-24" />
                  <span className="font-black text-2xl">Chọn rồi!</span>
                </>
              ) : (
                HANDS.map((h, i) => (
                  <button
                    key={h.icon}
                    type="button"
                    data-hand={i}
                    onClick={() => choose(side, i)}
                    className="chunky edge-slate-300 flex size-[min(6.5rem,14dvh)] short:size-26 flex-col items-center justify-center rounded-child bg-white font-black text-xl"
                  >
                    <Picture id={h.icon} className="size-[55%]" />
                    {h.name}
                  </button>
                ))
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
