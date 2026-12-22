import { useMemo, useRef, useState } from 'react';

import { cn } from '../cn';
import { useSound } from '../sound';
import type { RhythmConfig } from '../types';
import { onTouch, StarCount, useFrames } from './action';
import { Playground } from './Playground';
import { MediaImage, type RunnerProps } from './shared';
import { clampTries } from './utils';

/** Seconds a note is in sight before its time. */
const LEAD_S = 2.4;
/** Too early or too late by this much still counts. */
const WINDOW_S = 0.32;
/** Where the notes meet the drums, from the top. */
const LINE = 0.74;
const STARS = 5;
/** With fewer stars the tune starts again, slower. */
const ENOUGH = 2;
const SLOWER = 0.8;
/** After a tap without a note the drum is still for so long: hitting all the time gets nothing. */
const REST_S = 0.35;
const COLORS = ['#ff6b8b', '#ffb52e', '#4cc36a', '#3aa5ef'];

/** rhythm: notes come down to the drums; a tap in time plays the tune. */
export function Rhythm({ config, onSolved, onMiss }: RunnerProps<RhythmConfig>) {
  const { note, effect } = useSound();
  const [misses, setMisses] = useState(0);
  const beat = config.beat / (config.speed * SLOWER ** Math.min(misses, 3));
  const notes = useMemo(() => {
    const pitches = [...new Set(config.tune.map(([hz]) => hz))].sort((a, b) => a - b);
    let at = LEAD_S;
    return config.tune.map(([hz, beats], key) => {
      const lane = Math.floor((pitches.indexOf(hz) * config.drums.length) / pitches.length);
      const due = at;
      at += beats * beat;
      return { key, hz, lane, due };
    });
  }, [config, beat]);
  const [now, setNow] = useState(0);
  const [hits, setHits] = useState<number[]>([]);
  const [flash, setFlash] = useState<Record<number, number>>({});
  const ended = useRef(false);
  /** Until when each drum is still. */
  const still = useRef<Record<number, number>>({});
  const got = Math.round((hits.length / notes.length) * STARS);

  useFrames((seconds) => {
    if (ended.current) return;
    setNow(now + seconds);
    if (now < notes[notes.length - 1].due + 1) return;
    if (got < ENOUGH) {
      still.current = {};
      setMisses(misses + 1);
      setHits([]);
      setFlash({});
      setNow(0);
      onMiss();
      return;
    }
    ended.current = true;
    onSolved({ answer: hits.length, tries: clampTries(misses + 1), hintUsed: false });
  });

  const hit = (lane: number) => {
    const resting = now < (still.current[lane] ?? 0);
    const best = notes
      .filter((n) => n.lane === lane && !hits.includes(n.key) && Math.abs(n.due - now) <= WINDOW_S)
      .sort((a, b) => Math.abs(a.due - now) - Math.abs(b.due - now))[0];
    if (!best || resting) {
      still.current[lane] = now + REST_S;
      effect('tap');
      return;
    }
    note(best.hz);
    setHits([...hits, best.key]);
    setFlash({ ...flash, [lane]: now });
  };

  const lanes = config.drums.length;
  return (
    <div className="relative flex w-full max-w-lg flex-col gap-3">
      <StarCount got={got} goal={STARS} />
      <Playground
        data-game="rhythm"
        tabIndex={-1}
        className="bg-linear-to-b from-[#3a1a78] to-[#8b5fd6]"
      >
        {config.drums.map((drum, lane) => {
          const lit = now - (flash[lane] ?? -1) < 0.18;
          const due = notes.some(
            (n) => n.lane === lane && !hits.includes(n.key) && Math.abs(n.due - now) < 0.1,
          );
          return (
            <button
              key={drum}
              type="button"
              {...onTouch(() => hit(lane))}
              data-due={due}
              aria-label={String(lane + 1)}
              className="absolute inset-y-0 border-x border-white/15"
              style={{ left: `${(lane / lanes) * 100}%`, width: `${100 / lanes}%` }}
            >
              <span
                className={cn(
                  'absolute left-1/2 flex aspect-square w-[82%] max-w-28 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-6 bg-white/90 transition-transform duration-75',
                  lit ? 'scale-115' : due && 'scale-105',
                )}
                style={{ top: `${LINE * 100}%`, borderColor: lit ? '#ffd84d' : COLORS[lane] }}
              >
                <MediaImage mediaId={drum} className="size-3/5" alt="" />
              </span>
            </button>
          );
        })}
        {notes.map((n) => {
          const y = LINE * (1 - (n.due - now) / LEAD_S);
          if (hits.includes(n.key) || y < -0.1 || n.due + WINDOW_S < now) return null;
          return (
            <span
              key={n.key}
              className="pointer-events-none absolute flex size-13 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-4 border-white font-black text-2xl text-white shadow-lg sm:size-16"
              style={{
                left: `${((n.lane + 0.5) / lanes) * 100}%`,
                top: `${y * 100}%`,
                background: COLORS[n.lane],
              }}
            >
              ♪
            </span>
          );
        })}
      </Playground>
    </div>
  );
}
