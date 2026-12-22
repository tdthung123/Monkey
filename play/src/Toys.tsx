import { useEffect, useRef, useState } from 'react';

import { COLORS } from './art';
import { cn } from './cn';
import { onTouch, useFrames } from './engine/action';
import { SCALE, useSound } from './sound';

// Free play: no questions, no score, no end.

interface Bubble {
  key: number;
  x: number;
  y: number;
  size: number;
  hue: number;
}

export function BubblesToy() {
  const { note } = useSound();
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const count = useRef(0);
  const wait = useRef(0);

  useFrames((seconds) => {
    wait.current -= seconds;
    const next = bubbles
      .map((b) => ({ ...b, y: b.y - seconds * (28 - b.size * 0.5) }))
      .filter((b) => b.y > -30);
    if (wait.current <= 0 && next.length < 14) {
      wait.current = 0.45;
      next.push({
        key: count.current++,
        x: 10 + Math.random() * 80,
        y: 115,
        size: 14 + Math.random() * 16,
        hue: Math.random() * 360,
      });
    }
    setBubbles(next);
  });

  const pop = (b: Bubble) => {
    note(SCALE[Math.floor(Math.random() * SCALE.length)] * 2);
    setBubbles((list) => list.filter((x) => x.key !== b.key));
  };

  return (
    <div className="relative h-[70dvh] w-full touch-none overflow-hidden rounded-child border-4 border-white bg-linear-to-b from-sky to-lavender">
      {bubbles.map((b) => (
        <button
          key={b.key}
          type="button"
          aria-label="Bong bóng"
          {...onTouch(() => pop(b))}
          className="absolute aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/80"
          style={{
            left: `${b.x}%`,
            top: `${b.y}%`,
            width: `max(4rem, ${b.size}%)`,
            maxWidth: '9rem',
            background: `radial-gradient(circle at 30% 30%, #fff 0 8%, hsl(${b.hue} 90% 80% / .75) 30%, hsl(${b.hue + 60} 90% 75% / .55))`,
          }}
        />
      ))}
    </div>
  );
}

const KEYS = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'red'];
const NAMES = ['đô', 'rê', 'mi', 'pha', 'son', 'la', 'si', 'đô'];

export function PianoToy() {
  const { note } = useSound();
  const [pressed, setPressed] = useState<number | null>(null);
  useEffect(() => {
    if (pressed === null) return;
    const timer = setTimeout(() => setPressed(null), 180);
    return () => clearTimeout(timer);
  }, [pressed]);
  return (
    <div className="flex h-[60dvh] w-full touch-none gap-1.5 rounded-child bg-white p-3 shadow-lg shadow-black/10">
      {KEYS.map((color, i) => (
        <button
          key={i}
          type="button"
          aria-label={NAMES[i]}
          {...onTouch(() => {
            note(SCALE[i]);
            setPressed(i);
          })}
          className={cn(
            'flex min-w-0 flex-1 basis-0 items-end justify-center rounded-2xl p-0 pb-4 text-base font-extrabold text-ink transition-transform',
            pressed === i && 'translate-y-2 brightness-110',
          )}
          style={{ background: COLORS[color].hex, height: `${100 - i * 5}%` }}
        >
          <span className="rounded-full bg-white/80 px-1.5">{NAMES[i]}</span>
        </button>
      ))}
    </div>
  );
}
