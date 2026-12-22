import { useState } from 'react';

import { cn } from './cn';

const COLORS = ['#f87171', '#60a5fa', '#facc15', '#34d399', '#c084fc', '#fb923c'];

/** Paper rain for a few seconds. Purely decorative; hidden when less motion is asked for. */
export function Confetti() {
  const [pieces] = useState(() =>
    Array.from({ length: 60 }, (_, i) => ({
      left: Math.random() * 100,
      delay: Math.random() * 1.2,
      time: 2 + Math.random() * 1.8,
      size: 8 + Math.random() * 8,
      color: COLORS[i % COLORS.length],
    })),
  );
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden motion-reduce:hidden"
    >
      {pieces.map((p, i) => (
        <span
          key={i}
          className={cn('absolute top-0', i % 3 ? 'rounded-xs' : 'rounded-full')}
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: i % 3 ? p.size * 1.6 : p.size,
            background: p.color,
            animation: `confetti ${p.time}s ${p.delay}s ease-in both`,
          }}
        />
      ))}
    </div>
  );
}
