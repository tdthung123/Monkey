import { useState } from 'react';

const COLORS = ['#f87171', '#60a5fa', '#facc15', '#34d399', '#c084fc', '#fb923c'];

/** Paper rain for a few seconds. Purely decorative; hidden when less motion is asked for. */
export function Confetti() {
  const [pieces] = useState(() =>
    Array.from({ length: 36 }, (_, i) => ({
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
          className="absolute top-0 rounded-xs"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.size * 1.6,
            background: p.color,
            animation: `confetti ${p.time}s ${p.delay}s ease-in both`,
          }}
        />
      ))}
    </div>
  );
}
