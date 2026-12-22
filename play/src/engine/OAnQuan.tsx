import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';

import { cn } from '../cn';
import { SCALE, useSound } from '../sound';
import { t } from '../strings';
import type { OAnQuanConfig } from '../types';
import {
  choices,
  isBig,
  isOver,
  minaMove,
  move,
  refill,
  settle,
  start,
  type Board,
  type Direction,
  type Player,
  type Step,
} from './o-an-quan';
import { MediaImage, type RunnerProps } from './shared';

const STEP_MS = 330;
const THINK_MS = 1100;
const PEBBLES = ['#f87171', '#60a5fa', '#fbbf24', '#34d399', '#c084fc'];

/** Up to ten stones are drawn; the number says the rest. */
function Stones({ count, big }: { count: number; big: boolean }) {
  return (
    <span className="flex w-full flex-wrap content-center justify-center gap-0.5 px-0.5">
      {big && <span className="size-7 rounded-full bg-violet-600 shadow-sm sm:size-10" />}
      {Array.from({ length: Math.min(count, big ? 6 : 10) }, (_, i) => (
        <span
          key={i}
          className="size-2.5 rounded-full shadow-sm sm:size-4"
          style={{ background: PEBBLES[i % PEBBLES.length] }}
        />
      ))}
    </span>
  );
}

/** o_an_quan: the old game of sowing pebbles, against Mina or somebody sitting next to you. Finishing it is what counts. */
export function OAnQuan({
  config,
  onSolved,
  friend,
}: RunnerProps<OAnQuanConfig> & {
  /** Two people play: their pictures, and what to do when the turn changes. */
  friend?: { faces: string[]; onTurn: (who: Player) => void };
}) {
  const { note, effect } = useSound();
  const [board, setBoard] = useState<Board>(() => start(config.stones));
  const [player, setPlayer] = useState<Player>(0);
  const [moves, setMoves] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  /** The move being shown, one step at a time. */
  const [steps, setSteps] = useState<Step[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const [over, setOver] = useState(false);

  const play = (from: number, direction: Direction) => {
    setPicked(null);
    setSteps(move(board, player, from, direction, config.quan));
  };

  useEffect(() => {
    if (!steps.length) return;
    const timer = setTimeout(() => {
      const [step, ...rest] = steps;
      setBoard(step.board);
      setActive(step.at);
      if (step.kind === 'win') effect('correct');
      else note(SCALE[step.at % SCALE.length]);
      setSteps(rest);
      if (rest.length) return;
      // The move is over: the other one plays, unless the game is.
      const played = moves + 1;
      setMoves(played);
      if (isOver(step.board) || played >= config.turns * 2) {
        setBoard(settle(step.board));
        setOver(true);
        effect('cheer');
      } else {
        const next: Player = player === 0 ? 1 : 0;
        setBoard(refill(step.board, next));
        setPlayer(next);
        friend?.onTurn(next);
      }
    }, STEP_MS);
    return () => clearTimeout(timer);
  }, [steps, moves, player, config, note, effect, friend]);

  const resting = steps.length === 0 && !over;
  useEffect(() => {
    if (!resting || player !== 1 || friend) return;
    const timer = setTimeout(() => {
      const { from, direction } = minaMove(board, config.quan);
      setSteps(move(board, 1, from, direction, config.quan));
    }, THINK_MS);
    return () => clearTimeout(timer);
  }, [resting, player, board, config, friend]);

  const myTurn = resting && (player === 0 || Boolean(friend));
  const mine = choices(board, player);
  const faces = friend?.faces ?? ['child', 'monkey-face'];
  const square = (i: number) => {
    const free = myTurn && mine.includes(i);
    return (
      <button
        key={i}
        type="button"
        disabled={!free}
        onClick={() => setPicked(i)}
        data-square={i}
        aria-pressed={picked === i}
        aria-label={t('runner.square', { n: board.dan[i] })}
        className={cn(
          'relative flex items-center justify-center border-2 border-[#a9743c] transition-colors',
          isBig(i) ? 'row-span-2 min-h-32' : 'aspect-3/4 sm:aspect-square',
          i === 5 && 'rounded-r-[4rem]',
          i === 11 && 'rounded-l-[4rem]',
          picked === i ? 'bg-sun' : active === i ? 'bg-mint' : free ? 'bg-white' : 'bg-[#fff3da]',
        )}
      >
        <Stones count={board.dan[i]} big={Boolean(board.quan[i])} />
        <span
          className={cn(
            'absolute text-sm font-extrabold sm:text-lg',
            isBig(i) ? 'inset-x-0 bottom-2 text-center' : 'bottom-0 right-1',
          )}
        >
          {board.dan[i]}
        </span>
      </button>
    );
  };

  const score = (who: Player) => (
    <span
      className={cn(
        'flex items-center gap-1 rounded-full border-4 bg-white px-2 py-1 text-2xl sm:gap-2 sm:px-4 font-extrabold',
        !over && player === who ? 'border-sun' : 'border-white',
      )}
    >
      <MediaImage mediaId={faces[who]} className="size-10" />
      {Math.max(0, board.won[who])}
    </span>
  );

  return (
    <div className="flex w-full max-w-2xl flex-col items-center gap-4 short:flex-row short:justify-center">
      <div className="flex w-full flex-col items-center gap-4 short:max-w-lg short:gap-2">
        <div className="flex w-full items-center justify-between">
          {score(0)}
          <span
            aria-live="polite"
            className="rounded-full bg-white whitespace-nowrap px-3 py-1 text-base font-extrabold sm:text-xl"
          >
            {over
              ? 'Hết ván!'
              : player === 0
                ? 'Đến lượt bé'
                : friend
                  ? 'Đến lượt bố mẹ'
                  : 'Mina đang chơi'}
          </span>
          {score(1)}
        </div>
        <div
          role="group"
          aria-label={t('runner.oanquan')}
          data-turn={myTurn ? 'child' : over ? 'over' : 'wait'}
          className="grid w-full grid-cols-[1.2fr_repeat(5,1fr)_1.2fr] rounded-[4.5rem] border-8 border-[#c98f52] bg-[#c98f52] shadow-xl shadow-black/15"
        >
          {[11, 10, 9, 8, 7, 6, 5, 0, 1, 2, 3, 4].map(square)}
        </div>
      </div>
      {over ? (
        <button
          type="button"
          onClick={() => onSolved({ answer: board.won, tries: 1, hintUsed: false })}
          aria-label={t('runner.next')}
          className="chunky edge-green-900 flex h-18 w-40 animate-[celebrate_400ms_ease-out] items-center justify-center rounded-child bg-go text-white"
        >
          <ArrowRight className="size-12" aria-hidden />
        </button>
      ) : (
        <div className="flex gap-6 short:flex-col">
          {([-1, 1] as const).map((direction) => (
            <button
              key={direction}
              type="button"
              disabled={picked === null}
              onClick={() =>
                // The arrows are directions on the screen; the upper row counts the other way.
                picked !== null && play(picked, player === 0 ? direction : direction < 0 ? 1 : -1)
              }
              aria-label={t(direction < 0 ? 'runner.left' : 'runner.right')}
              className="chunky edge-amber-600 flex h-18 w-28 items-center justify-center rounded-child border-4 border-white bg-sun disabled:opacity-50"
            >
              {direction < 0 ? (
                <ArrowLeft className="size-10" aria-hidden />
              ) : (
                <ArrowRight className="size-10" aria-hidden />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
