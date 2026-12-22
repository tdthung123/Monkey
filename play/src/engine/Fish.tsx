import { useRef, useState, type PointerEvent } from 'react';

import { COLORS } from '../art';
import { Mina } from '../Mina';
import { t } from '../strings';
import type { FishConfig, FishKind } from '../types';
import { StarCount, useFrames } from './action';
import { Playground } from './Playground';
import type { RunnerProps } from './shared';
import { clampTries } from './utils';

const WATER = 0.27;
const DEPTHS = [0.42, 0.6, 0.78, 0.92];
const HOOK = 0.62;

interface Swimmer {
  kind: FishKind;
  x: number;
  /** 1 swims to the right, -1 to the left. */
  way: 1 | -1;
}

export function FishPicture({ kind, way = 1 }: { kind: FishKind; way?: 1 | -1 }) {
  const { hex } = COLORS[kind.color];
  return (
    <svg viewBox="0 0 64 40" className="w-full drop-shadow" aria-hidden>
      <g transform={way === 1 ? undefined : 'translate(64 0) scale(-1 1)'}>
        <path d="M16 20 2 7q3 13 0 26Z" fill={hex} stroke="#fff" strokeWidth="2" />
        <path d="M26 7q9-8 17 1Z" fill={hex} stroke="#fff" strokeWidth="2" />
        <ellipse cx="36" cy="20" rx="24" ry="15" fill={hex} stroke="#fff" strokeWidth="2" />
        <circle cx="50" cy="15" r="4" fill="#fff" />
        <circle cx="51" cy="15" r="2" fill="#1f2937" />
        <path d="M52 25q3 1 5-1" stroke="#1f2937" strokeWidth="1.500" fill="none" />
      </g>
      {kind.label && (
        <text
          x={way === 1 ? 33 : 31}
          y="28"
          textAnchor="middle"
          fontSize="22"
          fontWeight="900"
          fontFamily="Nunito, sans-serif"
          fill="#fff"
          stroke="#1f2937"
          strokeWidth="4"
          paintOrder="stroke"
        >
          {kind.label}
        </text>
      )}
    </svg>
  );
}

/** fish: move the boat over the right fish and let the line down. The others swim away. */
export function Fish({ config, onSolved, onMiss, onHit }: RunnerProps<FishConfig>) {
  const { target, others, goal } = config;
  const right = (k: FishKind) => k.id === target.id;
  const next = (others_: Swimmer[]): FishKind =>
    !others_.some((s) => right(s.kind)) || Math.random() < 0.25
      ? target
      : others[Math.floor(Math.random() * others.length)];
  const [fish, setFish] = useState<Swimmer[]>(() => {
    const first = Math.floor(Math.random() * DEPTHS.length);
    return DEPTHS.map((_, i) => ({
      kind: i === first ? target : others[i % others.length],
      x: 0.15 + Math.random() * 0.7,
      way: i % 2 ? -1 : 1,
    }));
  });
  const [boat, setBoat] = useState(0.5);
  /** The hook: how deep, going down or up, and which fish hangs on it. */
  const [line, setLine] = useState<{ y: number; up: boolean; caught: FishKind | null } | null>(
    null,
  );
  const [got, setGot] = useState(0);
  const [misses, setMisses] = useState(0);
  const holding = useRef(false);
  const done = got >= goal;
  const speed = config.speed * (misses > 3 ? 0.75 : 1);

  useFrames((seconds) => {
    if (done) return;
    let swimming = fish.map((s, i) => ({
      ...s,
      x: s.x + s.way * seconds * (0.1 + 0.025 * i) * speed,
    }));
    swimming = swimming.map((s) => {
      if (s.x > -0.15 && s.x < 1.15) return s;
      return {
        kind: next(swimming.filter((o) => o !== s)),
        x: s.way === 1 ? -0.14 : 1.14,
        way: s.way,
      };
    });
    if (line) {
      const y = line.y + (line.up ? -1 : 1) * seconds * HOOK;
      if (line.up && y <= WATER) {
        setLine(null);
        if (line.caught) {
          setGot(got + 1);
          if (got + 1 >= goal)
            onSolved({ answer: target.id, tries: clampTries(misses + 1), hintUsed: false });
          else onHit();
        }
      } else if (line.up) {
        setLine({ ...line, y });
      } else {
        const bite = swimming.findIndex(
          (s, i) => Math.abs(s.x - boat) < 0.085 && Math.abs(DEPTHS[i] - y) < 0.045,
        );
        if (bite < 0) setLine({ ...line, y, up: y > 0.95 });
        else if (right(swimming[bite].kind)) {
          setLine({ y, up: true, caught: swimming[bite].kind });
          const { way } = swimming[bite];
          const rest = swimming.filter((_, i) => i !== bite);
          swimming[bite] = { kind: next(rest), x: way === 1 ? -0.14 : 1.14, way };
        } else {
          // Startled: it turns round and swims off.
          const s = swimming[bite];
          swimming[bite] = { ...s, way: s.way === 1 ? -1 : 1, x: s.x - s.way * 0.12 };
          setLine({ y, up: true, caught: null });
          setMisses(misses + 1);
          onMiss();
        }
      }
    }
    setFish(swimming);
  });

  const steer = (e: PointerEvent<HTMLDivElement>) => {
    if (line) return;
    const box = e.currentTarget.getBoundingClientRect();
    setBoat(Math.min(0.88, Math.max(0.12, (e.clientX - box.left) / box.width)));
  };
  const cast = () => {
    if (!line && !done) setLine({ y: WATER, up: false, caught: null });
  };

  return (
    <div className="relative flex w-full max-w-2xl flex-col gap-3">
      <StarCount got={got} goal={goal} />
      <Playground
        data-game="fish"
        data-line={Boolean(line)}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          holding.current = true;
          steer(e);
        }}
        onPointerMove={(e) => holding.current && steer(e)}
        onPointerUp={() => {
          if (holding.current) cast();
          holding.current = false;
        }}
        onPointerCancel={() => (holding.current = false)}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') cast();
          if (line) return;
          if (e.key === 'ArrowLeft') setBoat(Math.max(0.12, boat - 0.05));
          if (e.key === 'ArrowRight') setBoat(Math.min(0.88, boat + 0.05));
        }}
        className="bg-[#c9efff]"
      >
        <div
          className="absolute inset-x-0 bottom-0 border-t-6 border-white/80 bg-linear-to-b from-[#4fc0ec] to-[#1467ab]"
          style={{ top: `${WATER * 100}%` }}
        />
        {fish.map((s, i) => (
          <span
            key={i}
            data-fish={right(s.kind) ? 'right' : 'other'}
            className="absolute w-[25%] max-w-34 short:max-w-20 -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${s.x * 100}%`, top: `${DEPTHS[i] * 100}%` }}
          >
            <FishPicture kind={s.kind} way={s.way} />
          </span>
        ))}
        {line && (
          <>
            <span
              className="absolute w-0.5 -translate-x-1/2 bg-white"
              style={{
                left: `${boat * 100}%`,
                top: `${(WATER - 0.06) * 100}%`,
                height: `${(line.y - WATER + 0.06) * 100}%`,
              }}
            />
            <span
              className="absolute w-[19%] max-w-24 -translate-x-1/2"
              style={{ left: `${boat * 100}%`, top: `${line.y * 100}%` }}
            >
              {line.caught ? (
                <span className="block origin-top -rotate-70">
                  <FishPicture kind={line.caught} />
                </span>
              ) : (
                <svg viewBox="0 0 40 20" className="w-full" aria-hidden>
                  <path
                    d="M20 0v9a5 5 0 1 0 5-5"
                    stroke="#fff"
                    strokeWidth="3"
                    fill="none"
                    strokeLinecap="round"
                  />
                </svg>
              )}
            </span>
          </>
        )}
        <span
          className="absolute w-[26%] max-w-36 short:max-w-22 -translate-x-1/2 -translate-y-full"
          style={{ left: `${boat * 100}%`, top: `${(WATER + 0.035) * 100}%` }}
        >
          <Mina className="mx-auto -mb-[18%] w-[46%]" />
          <svg viewBox="0 0 100 30" className="relative w-full" aria-hidden>
            <path d="M2 4h96Q90 28 74 28H26Q10 28 2 4Z" fill="#b9733a" />
            <path d="M2 4h96l-3 7H5Z" fill="#e0a05c" />
          </svg>
        </span>
        <span className="sr-only">{t('runner.fishHelp')}</span>
      </Playground>
    </div>
  );
}
