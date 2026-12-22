import { memo } from 'react';

import { Picture } from './Picture';
import { world, type WorldId } from './worlds';

const CLOUDS = [
  { top: '7%', size: 34, time: 90, delay: -20 },
  { top: '24%', size: 24, time: 120, delay: -85 },
  { top: '40%', size: 28, time: 105, delay: -55 },
];
const STARS = Array.from({ length: 26 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  top: (i * 23 + 5) % 68,
  size: 3 + (i % 4) * 2,
  delay: -(i % 7) * 0.6,
}));

export function Hills({ id, className }: { id: WorldId; className?: string }) {
  const [far, middle, near] = world(id).hills;
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className={className} aria-hidden>
      <path d="M0 14Q18 0 38 11T74 9 100 12V40H0Z" fill={far} />
      <path d="M0 24Q16 14 34 21T68 17 100 24V40H0Z" fill={middle} />
      <path d="M0 33Q24 23 50 30T100 28V40H0Z" fill={near} />
    </svg>
  );
}

/** The painted world behind a page. Purely decorative and never in the way of a finger. */
export const Scene = memo(function Scene({ id }: { id: WorldId }) {
  const { sky, clouds, stars, ground, air } = world(id);
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      style={{ background: `linear-gradient(${sky[0]}, ${sky[1]} 85%)` }}
    >
      {stars &&
        STARS.map((s, i) => (
          <span
            key={i}
            className="absolute animate-[twinkle_3s_ease-in-out_infinite] rounded-full bg-white"
            style={{
              left: `${s.left}%`,
              top: `${s.top}%`,
              width: s.size,
              height: s.size,
              animationDelay: `${s.delay}s`,
            }}
          />
        ))}
      {clouds &&
        CLOUDS.map((c) => (
          <svg
            key={c.top}
            viewBox="0 0 64 30"
            className="absolute left-0 opacity-90"
            style={{
              top: c.top,
              width: `${c.size}vmin`,
              animation: `drift ${c.time}s ${c.delay}s linear infinite`,
            }}
          >
            <path
              d="M14 29a11 11 0 0 1-1-22A15 15 0 0 1 41 6a10 10 0 0 1 12 7 8 8 0 0 1-1 16Z"
              fill="#fff"
            />
          </svg>
        ))}
      {air.map(([icon, left, top, size], i) => (
        <span
          key={i}
          className="absolute animate-[float_6s_ease-in-out_infinite]"
          style={{
            left: `${left}%`,
            top: `${top}%`,
            width: `${size}vmin`,
            animationDelay: `${-i * 2.3}s`,
          }}
        >
          <Picture id={icon} className="w-full" />
        </span>
      ))}
      <Hills id={id} className="absolute bottom-0 h-[34%] w-full" />
      {ground.map(([icon, left, bottom, size], i) => (
        <span
          key={i}
          className="absolute origin-bottom animate-[sway_5s_ease-in-out_infinite]"
          style={{
            left: `${left}%`,
            bottom: `${bottom}%`,
            width: `${size}vmin`,
            animationDelay: `${-i * 1.4}s`,
          }}
        >
          <Picture id={icon} className="w-full" />
        </span>
      ))}
    </div>
  );
});
