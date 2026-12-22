import { RotateCcw } from 'lucide-react';
import { useEffect, useState, type ComponentType } from 'react';

import { cn } from './cn';
import { Confetti } from './Confetti';
import {
  DRAW_GAME,
  DUO_GAMES,
  DUO_HELLO,
  other,
  PARENT,
  TEAM_WON,
  TURN,
  WON,
  type DuoGame,
} from './content/duo';
import { STICKERS } from './content/vocab';
import { Act } from './duo/Act';
import { DrawTogether } from './duo/DrawTogether';
import { Hands } from './duo/Hands';
import { Hide } from './duo/Hide';
import { Know } from './duo/Know';
import { Move } from './duo/Move';
import { Score, useLater, type DuoProps } from './duo/shared';
import { Tug } from './duo/Tug';
import { MemoryFlip } from './engine/MemoryFlip';
import type { Player } from './engine/o-an-quan';
import { OAnQuan } from './engine/OAnQuan';
import { shuffle } from './engine/utils';
import { Picture } from './Picture';
import { currentChild, faceOf, useChildren } from './profiles';
import { paths } from './route';
import { useSound } from './sound';
import { goButton, panel, sign, sunButton } from './styles';
import { Title } from './Title';

const PAIRS = 8;
/** As long as two different cards stay open. */
const NEXT_TURN_MS = 900;

function MemoryDuo({ faces, onEnd }: DuoProps) {
  const { say, effect } = useSound();
  const later = useLater();
  const [config] = useState(() => ({
    pairs: shuffle(STICKERS)
      .slice(0, PAIRS)
      .map((image_id) => ({ id: image_id, image_id })),
  }));
  const [turn, setTurn] = useState<Player>(0);
  const [won, setWon] = useState([0, 0]);
  useEffect(() => {
    say(TURN[0]);
  }, [say]);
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
          const next = other(turn);
          later(() => {
            setTurn(next);
            say(TURN[next]);
          }, NEXT_TURN_MS);
        }}
        onSolved={() => onEnd(plusOne())}
      />
    </div>
  );
}

function OAnQuanDuo({ faces, onEnd }: DuoProps) {
  const { say } = useSound();
  useEffect(() => {
    say(TURN[0]);
  }, [say]);
  return (
    <div className="mx-auto flex max-w-2xl justify-center">
      <OAnQuan
        config={{ stones: 5, quan: 10, turns: 20 }}
        friend={{ faces, onTurn: (who) => say(TURN[who]) }}
        onSolved={(outcome) => onEnd(outcome.answer as number[])}
        onMiss={() => {}}
        onHit={() => {}}
      />
    </div>
  );
}

const PAGES: Record<string, ComponentType<DuoProps>> = {
  act: Act,
  know: Know,
  move: Move,
  draw: DrawTogether,
  hide: Hide,
  rps: Hands,
  tug: Tug,
  memory: MemoryDuo,
  oanquan: OAnQuanDuo,
};

/** What to do, read aloud; the first round begins when both are ready. */
function How({ game, onStart }: { game: DuoGame; onStart: () => void }) {
  const { say } = useSound();
  useEffect(() => {
    say(game.how);
  }, [say, game]);
  return (
    <div
      className={cn(
        panel,
        'mx-auto flex max-w-xl flex-col items-center gap-5 p-6 text-center short:flex-row short:p-4',
      )}
    >
      <Picture id={game.icon} className="size-[min(8rem,16dvh)] shrink-0 short:size-24" />
      <p className="font-extrabold text-2xl leading-snug sm:text-3xl short:text-xl">{game.how}</p>
      <button type="button" onClick={onStart} className={cn(goButton, 'shrink-0')}>
        Bắt đầu!
      </button>
    </div>
  );
}

function Game({ game }: { game: DuoGame }) {
  const { say, stop, effect } = useSound();
  const faces = [faceOf(currentChild(useChildren())), PARENT];
  /** 0 is before the first one. */
  const [round, setRound] = useState(0);
  const [result, setResult] = useState<{ won?: number[]; text: string } | null>(null);
  const Play = PAGES[game.id];

  useEffect(() => stop, [stop]);

  const end = (won?: number[]) => {
    const text = !won ? TEAM_WON : won[0] === won[1] ? DRAW_GAME : WON[won[0] > won[1] ? 0 : 1];
    setResult({ won, text });
    window.scrollTo(0, 0);
    effect('cheer');
    say(text, 0.5);
  };
  if (!round) return <How game={game} onStart={() => setRound(1)} />;
  if (!result) return <Play key={round} faces={faces} onEnd={end} />;

  const { won, text } = result;
  const winners = faces.filter((_, who) => !won || won[who] >= Math.max(...won));
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-5 rounded-child border-4 border-white bg-white/95 p-6 text-center shadow-xl max-sm:gap-3 max-sm:p-4 short:max-w-3xl short:flex-row short:justify-center short:p-3">
      <Confetti />
      <div className="flex gap-4">
        {winners.map((face) => (
          <Picture
            key={face}
            id={face}
            className="size-[min(8rem,17dvh)] animate-[celebrate_400ms_ease-out] short:size-24"
          />
        ))}
      </div>
      <div className="flex flex-col items-center gap-5 max-sm:gap-3 short:gap-3">
        <p className="font-black text-4xl text-brand-dark short:text-2xl">{text}</p>
        {won && (
          <p className="font-black text-5xl">
            {won[0]} – {won[1]}
          </p>
        )}
        <div className="flex flex-wrap justify-center gap-4">
          <button
            type="button"
            onClick={() => {
              setResult(null);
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
    </div>
  );
}

const GROUPS = [
  { team: true, name: 'Cùng một đội', icon: 'people-hugging', color: 'edge-pink-900 bg-rose!' },
  { team: false, name: 'Thi với nhau', icon: 'trophy', color: '' },
];

/** A child and a grown-up on one device. */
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
        <Game game={game} />
      </>
    );
  return (
    <>
      <Title back={paths.home}>Chơi cùng bố mẹ</Title>
      {GROUPS.map((group) => (
        <section key={group.name} className="mb-8">
          <h2 className={cn(sign, 'mb-4 flex w-fit items-center gap-2 text-2xl')}>
            <Picture id={group.icon} className="size-9" />
            {group.name}
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 short:grid-cols-4">
            {DUO_GAMES.filter((g) => g.team === group.team).map((g) => (
              <a
                key={g.id}
                href={paths.duoGame(g.id)}
                className={cn(
                  sunButton,
                  group.color,
                  'flex-col border-4 border-white px-2! py-4 text-center leading-tight',
                )}
              >
                <Picture id={g.icon} className="size-22" />
                {g.name}
              </a>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
