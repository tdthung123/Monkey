import { useRef, useState } from 'react';

import { cn } from '../cn';
import { Mina } from '../Mina';
import { useSound } from '../sound';
import { t } from '../strings';
import type { RunConfig } from '../types';
import { onTouch, StarCount, useFrames } from './action';
import { Playground } from './Playground';
import { MediaImage, type RunnerProps } from './shared';

interface Thing {
  key: number;
  /** Middle, in widths of the area. */
  x: number;
  kind: 'stone' | 'low' | 'high';
  picture: string;
}

const MINA_X = 0.22;
const JUMP_S = 1;
/** In widths of the area per second. */
const SPEED = 0.34;
/** How high Mina must be to clear a stone, or to reach a high banana (1 = top of the jump). */
const CLEAR = 0.3;
const HIGH = 0.4;
const REACH = 0.09;
const STUMBLE_S = 0.8;

/** run: Mina runs by herself; a tap makes her jump. Stumbling costs nothing but a moment. */
export function Run({ config, onSolved, onMiss, onHit }: RunnerProps<RunConfig>) {
  const { note } = useSound();
  const [things, setThings] = useState<Thing[]>([]);
  const [way, setWay] = useState(0);
  /** Seconds since take-off; null on the ground. */
  const [air, setAir] = useState<number | null>(null);
  const [stumble, setStumble] = useState(0);
  const [bumps, setBumps] = useState(0);
  const [got, setGot] = useState(0);
  const count = useRef(0);
  const wait = useRef(1);
  const done = got >= config.goal;
  // Slower for a child who stumbles a lot.
  const speed = config.speed * (bumps > 5 ? 0.7 : bumps > 2 ? 0.85 : 1);
  const height = air === null ? 0 : (4 * air * (JUMP_S - air)) / JUMP_S ** 2;

  const jump = () => {
    if (air !== null || done) return;
    setAir(0);
    note(440);
  };

  useFrames((seconds) => {
    if (done) return;
    if (air !== null) setAir(air + seconds >= JUMP_S ? null : air + seconds);
    if (stumble > 0) {
      setStumble(Math.max(0, stumble - seconds));
      return;
    }
    const step = seconds * SPEED * speed;
    setWay(way + step);
    wait.current -= seconds * speed;
    const next = things.map((i) => ({ ...i, x: i.x - step })).filter((i) => i.x > -0.2);
    if (wait.current <= 0) {
      wait.current = 1.9 + Math.random() * 0.7;
      const n = count.current++;
      const kind = n % 2 === 0 ? (n % 4 === 0 ? 'low' : 'high') : 'stone';
      next.push({
        key: n,
        x: 1.15,
        kind,
        picture: kind === 'stone' ? config.stones[(n >> 1) % config.stones.length] : config.food,
      });
    }
    const near = next.find((i) => Math.abs(i.x - MINA_X) < REACH);
    const hit =
      near && (near.kind === 'stone' ? height < CLEAR : near.kind === 'low' || height > HIGH);
    setThings(hit ? next.filter((i) => i !== near) : next);
    if (!hit) return;
    if (near.kind === 'stone') {
      setStumble(STUMBLE_S);
      setBumps(bumps + 1);
      onMiss();
      return;
    }
    setGot(got + 1);
    if (got + 1 >= config.goal) onSolved({ answer: got + 1, tries: 1, hintUsed: false });
    else onHit();
  });

  const ahead = things.find((i) => i.x > MINA_X);
  return (
    <div className="relative flex w-full max-w-2xl flex-col gap-3">
      <StarCount got={got} goal={config.goal} />
      <Playground
        {...onTouch(jump)}
        data-game="run"
        // For the first stone: a hand shows what to do.
        data-ahead={ahead && ahead.kind !== 'low' ? ahead.x.toFixed(2) : ''}
        className="bg-linear-to-b from-[#8fdcff] to-[#e8f9ff]"
      >
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className="absolute bottom-[24%] w-[26%] opacity-70 short:w-[14%]"
            // Far away, so it passes by slowly.
            style={{ left: `${((((i * 45 - way * 40) % 180) + 180) % 180) - 40}%` }}
          >
            <MediaImage mediaId={config.trees[i % config.trees.length]} className="w-full" alt="" />
          </span>
        ))}
        <div
          className="absolute inset-x-0 bottom-0 h-[26%] border-t-8 border-[#54b63d]"
          style={{
            background: 'repeating-linear-gradient(100deg, #c98f52 0 9%, #bd8345 9% 18%)',
            backgroundSize: '200% 100%',
            backgroundPositionX: `${way * 100}%`,
          }}
        />
        {things.map((i) => (
          <span
            key={i.key}
            className={cn(
              'absolute w-[16%] max-w-22 short:max-w-14 -translate-x-1/2',
              i.kind === 'high' ? 'bottom-[60%]' : 'bottom-[22%]',
            )}
            style={{ left: `${i.x * 100}%` }}
          >
            <MediaImage mediaId={i.picture} className="w-full" />
          </span>
        ))}
        <span
          className="absolute w-[24%] max-w-32 short:max-w-18 -translate-x-1/2"
          style={{ left: `${MINA_X * 100}%`, bottom: `${20 + height * 38}%` }}
        >
          <span
            className={cn(
              'block origin-bottom',
              stumble > 0
                ? 'animate-[wiggle_300ms_ease-in-out_infinite]'
                : air === null && !done && 'animate-[jog_360ms_ease-in-out_infinite]',
            )}
          >
            <Mina className="w-full" />
          </span>
        </span>
        {count.current <= 4 && !done && (
          <span className="absolute inset-x-0 top-3 text-center font-black text-2xl text-brand-dark">
            {t('runner.tapToJump')}
          </span>
        )}
      </Playground>
    </div>
  );
}
