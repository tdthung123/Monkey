import { useRef, useState } from 'react';

import { SCALE, useSound } from '../sound';
import type { StackConfig } from '../types';
import { onTouch, StarCount, useFrames } from './action';
import { Playground } from './Playground';
import { MediaImage, type RunnerProps } from './shared';

/** Sizes in shares of the area's width and height. */
const WIDTH = 0.34;
const HEIGHT = 0.15;
const GROUND = 0.12;
const CRANE_Y = 0.06;
const FALL = 1.5;
/** Floors that stay in sight; the tower sinks as it grows. */
const SEEN = 3;
const COLORS = ['#ff8a8a', '#ffd15c', '#7fd88f', '#74c4f7', '#c7a2f5', '#ffab6b'];

function Floor({ color, roof }: { color: string; roof?: boolean }) {
  return (
    <svg viewBox="0 0 100 50" preserveAspectRatio="none" className="size-full" aria-hidden>
      {roof ? (
        <>
          <path d="M50 2 98 48H2Z" fill="#e5484d" />
          <path d="M50 2 98 48H74L50 14Z" fill="#c4333a" />
        </>
      ) : (
        <>
          <rect x="1" y="1" width="98" height="48" rx="5" fill={color} />
          <rect x="1" y="41" width="98" height="8" rx="3" fill="#0002" />
          {[12, 41, 70].map((x) => (
            <g key={x}>
              <rect x={x} y="10" width="18" height="24" rx="3" fill="#fff" />
              <path d={`M${x + 2} 12h14v20h-14Z`} fill="#bfe8ff" />
              <path d={`M${x + 9} 12v20`} stroke="#fff" strokeWidth="2" />
            </g>
          ))}
        </>
      )}
    </svg>
  );
}

/** stack: the crane swings, a tap lets go. What misses the tower just falls beside it. */
export function Stack({ config, onSolved, onMiss, onHit }: RunnerProps<StackConfig>) {
  const { note } = useSound();
  /** Middles of the floors, from the ground up. */
  const [floors, setFloors] = useState<number[]>([]);
  const [x, setX] = useState(0.5);
  const [falling, setFalling] = useState<{ x: number; y: number; missed: boolean } | null>(null);
  const [misses, setMisses] = useState(0);
  const time = useRef(0);
  const done = floors.length >= config.goal;
  const top = floors.at(-1) ?? 0.5;
  const sunk = Math.max(0, floors.length - SEEN);
  /** From the top of the area to the upper edge of floor `i`. */
  const yOf = (i: number) => 1 - GROUND - (i + 1 - sunk) * HEIGHT;

  useFrames((seconds) => {
    if (done) return;
    if (!falling) {
      time.current += seconds * config.speed * (misses > 2 ? 0.7 : 1);
      setX(0.5 + 0.31 * Math.sin(time.current * 1.6));
      return;
    }
    const y = falling.y + seconds * FALL;
    if (falling.missed) {
      if (y > 1.1) setFalling(null);
      else setFalling({ ...falling, y });
      return;
    }
    if (y < yOf(floors.length)) {
      setFalling({ ...falling, y });
      return;
    }
    // Landed: a little nearer to the middle than it was, so the tower does not wander off.
    const middle = floors.length ? top + (falling.x - top) * 0.6 : falling.x;
    setFloors([...floors, middle]);
    setFalling(null);
    note(SCALE[Math.min(floors.length, SCALE.length - 1)]);
    if (floors.length + 1 >= config.goal)
      onSolved({ answer: config.goal, tries: 1, hintUsed: false });
    else onHit();
  });

  const drop = () => {
    if (falling || done) return;
    const missed = floors.length > 0 && Math.abs(x - top) > WIDTH * 0.62;
    setFalling({ x, y: CRANE_Y + 0.08, missed });
    if (missed) {
      setMisses(misses + 1);
      onMiss();
    }
  };
  const box = (middle: number, y: number) => ({
    left: `${(middle - WIDTH / 2) * 100}%`,
    top: `${y * 100}%`,
    width: `${WIDTH * 100}%`,
    height: `${HEIGHT * 100}%`,
  });
  const color = (i: number) => COLORS[i % COLORS.length];

  return (
    <div className="relative flex w-full max-w-lg flex-col gap-3">
      <StarCount got={floors.length} goal={config.goal} />
      <Playground
        {...onTouch(drop)}
        data-game="stack"
        data-off={falling ? '' : Math.abs(x - top).toFixed(2)}
        className="bg-linear-to-b from-[#7cc8f5] to-[#fff3d6]"
      >
        <div
          className="absolute inset-x-0 bottom-0 border-t-8 border-[#54b63d] bg-[#7bcf56] transition-transform duration-300"
          style={{ height: `${GROUND * 100}%`, transform: `translateY(${sunk ? 100 : 0}%)` }}
        />
        {floors.map((middle, i) => (
          <span
            key={i}
            className="absolute transition-[top] duration-300"
            style={box(middle, yOf(i))}
          >
            <Floor color={color(i)} />
          </span>
        ))}
        {done && (
          <span
            className="absolute animate-[celebrate_400ms_ease-out]"
            style={box(top, yOf(floors.length))}
          >
            <Floor color="" roof />
            <MediaImage
              mediaId="monkey-face"
              className="absolute -top-full left-1/2 h-full -translate-x-1/2"
              alt=""
            />
          </span>
        )}
        {!done && !falling && (
          <>
            <span
              className="absolute top-0 w-1 -translate-x-1/2 bg-ink/60"
              style={{ left: `${x * 100}%`, height: `${(CRANE_Y + 0.08) * 100}%` }}
            />
            <span className="absolute" style={box(x, CRANE_Y + 0.08)}>
              <Floor color={color(floors.length)} />
            </span>
          </>
        )}
        {falling && (
          <span
            className="absolute"
            style={{
              ...box(falling.x, falling.y),
              transform: falling.missed ? `rotate(${falling.y * 50}deg)` : undefined,
            }}
          >
            <Floor color={color(floors.length)} />
          </span>
        )}
      </Playground>
    </div>
  );
}
