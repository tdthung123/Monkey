import { RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { cn } from './cn';
import { Confetti } from './Confetti';
import { DRAW_GAME, DUO_GAMES, DUO_HELLO, PARENT, TURN, WON } from './content/daily';
import { STICKERS } from './content/vocab';
import { MemoryFlip } from './engine/MemoryFlip';
import type { Player } from './engine/o-an-quan';
import { OAnQuan } from './engine/OAnQuan';
import { shuffle } from './engine/utils';
import { Picture } from './Picture';
import { currentChild, faceOf, useChildren } from './profiles';
import { paths } from './route';
import { useSound } from './sound';
import { goButton, sunButton } from './styles';
import { Title } from './Title';

const PAIRS = 8;
/** As long as two different cards stay open. */
const NEXT_TURN_MS = 900;

function Score({ faces, won, turn }: { faces: string[]; won: number[]; turn: Player }) {
  return (
    <div className="flex w-full items-center justify-between" data-duo-turn={turn}>
      {won.map((n, who) => (
        <span
          key={who}
          className={cn(
            'flex items-center gap-2 rounded-full border-4 bg-white px-3 py-1 font-black text-3xl',
            turn === who ? 'scale-110 border-sun' : 'border-white opacity-80',
          )}
        >
          <Picture id={faces[who]} className="size-11" />
          {n}
        </span>
      ))}
    </div>
  );
}

function MemoryDuo({ faces, onEnd }: { faces: string[]; onEnd: (won: number[]) => void }) {
  const { say, effect } = useSound();
  const [config] = useState(() => ({
    pairs: shuffle(STICKERS)
      .slice(0, PAIRS)
      .map((image_id) => ({ id: image_id, image_id })),
  }));
  const [turn, setTurn] = useState<Player>(0);
  const [won, setWon] = useState([0, 0]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const plusOne = () => won.map((n, who) => (who === turn ? n + 1 : n));

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-4 short:max-w-3xl">
      <Score faces={faces} won={won} turn={turn} />
      <MemoryFlip
        config={config}
        // Who finds a pair goes on.
        onHit={() => {
          setWon(plusOne());
          effect('correct');
        }}
        onMiss={() => {
          const next: Player = turn === 0 ? 1 : 0;
          timer.current = setTimeout(() => {
            setTurn(next);
            say(TURN[next]);
          }, NEXT_TURN_MS);
        }}
        onSolved={() => onEnd(plusOne())}
      />
    </div>
  );
}

function Game({ id }: { id: string }) {
  const { say, stop, effect } = useSound();
  const faces = [faceOf(currentChild(useChildren())), PARENT];
  const [round, setRound] = useState(0);
  const [won, setWon] = useState<number[] | null>(null);

  useEffect(() => {
    say(TURN[0]);
    return stop;
  }, [say, stop, round]);

  const end = (result: number[]) => {
    setWon(result);
    effect('cheer');
    say(result[0] === result[1] ? DRAW_GAME : WON[result[0] > result[1] ? 0 : 1], 0.5);
  };
  if (won) {
    const winners = faces.filter((_, who) => won[who] >= Math.max(...won));
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-5 rounded-child border-4 border-white bg-white/95 p-6 text-center shadow-xl">
        <Confetti />
        <div className="flex gap-4">
          {winners.map((face) => (
            <Picture key={face} id={face} className="size-32 animate-[celebrate_400ms_ease-out]" />
          ))}
        </div>
        <p className="font-black text-4xl text-brand-dark">
          {won[0] === won[1] ? DRAW_GAME : WON[won[0] > won[1] ? 0 : 1]}
        </p>
        <p className="font-black text-5xl">
          {won[0]} – {won[1]}
        </p>
        <div className="flex flex-wrap justify-center gap-4">
          <button
            type="button"
            onClick={() => {
              setWon(null);
              setRound(round + 1);
            }}
            className={goButton}
          >
            <RotateCcw className="size-8" aria-hidden />
            Ván nữa
          </button>
          <a href={paths.duo} className={sunButton}>
            Trò khác
          </a>
        </div>
      </div>
    );
  }
  if (id === 'memory') return <MemoryDuo key={round} faces={faces} onEnd={end} />;
  return (
    <div className="mx-auto flex max-w-2xl justify-center">
      <OAnQuan
        key={round}
        config={{ stones: 5, quan: 10, turns: 20 }}
        friend={{ faces, onTurn: (who) => say(TURN[who]) }}
        onSolved={(outcome) => end(outcome.answer as number[])}
        onMiss={() => {}}
        onHit={() => {}}
      />
    </div>
  );
}

/** Two players on one device, taking turns: the child and a grown-up. */
export function DuoPage({ id }: { id?: string }) {
  const { say } = useSound();
  const game = DUO_GAMES.find((g) => g.id === id);
  useEffect(() => {
    if (!game) say(DUO_HELLO);
  }, [game, say]);

  if (game)
    return (
      <>
        <Title back={paths.duo}>{game.name}</Title>
        <Game id={game.id} />
      </>
    );
  return (
    <>
      <Title back={paths.home}>Chơi hai người</Title>
      <div className="grid gap-5 sm:grid-cols-2 short:grid-cols-2">
        {DUO_GAMES.map((g) => (
          <a
            key={g.id}
            href={paths.duoGame(g.id)}
            className={cn(sunButton, 'flex-col p-6 text-center text-3xl!')}
          >
            <Picture id={g.icon} className="size-28" />
            {g.name}
          </a>
        ))}
      </div>
    </>
  );
}
