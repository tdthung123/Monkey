import { useState, type KeyboardEvent, type PointerEvent } from 'react';

import { t } from '../strings';
import type { MazeConfig } from '../types';
import { MediaImage, type RunnerProps } from './shared';

/** maze: slide a finger along the path (or use the arrow keys) to bring the hero home. */
export function Maze({ config, onSolved, onHit }: RunnerProps<MazeConfig>) {
  const { size, open } = config;
  const last = size * size - 1;
  const [at, setAt] = useState(0);
  const [trail, setTrail] = useState<number[]>([0]);

  const go = (cell: number) => {
    if (at === last || cell === at) return;
    const way = { [at - size]: 'u', [at + size]: 'd', [at - 1]: 'l', [at + 1]: 'r' }[cell];
    if (!way || !open[at].includes(way)) return;
    setAt(cell);
    setTrail((list) => (list.includes(cell) ? list : [...list, cell]));
    if (cell === last) onSolved({ answer: true, tries: 1, hintUsed: false });
    else onHit();
  };

  const point = (e: PointerEvent<HTMLDivElement>) => {
    // A mouse only moves the hero while its button is down.
    if (e.type === 'pointermove' && !e.buttons) return;
    const box = e.currentTarget.getBoundingClientRect();
    const col = Math.floor(((e.clientX - box.left) / box.width) * size);
    const row = Math.floor(((e.clientY - box.top) / box.height) * size);
    if (col >= 0 && col < size && row >= 0 && row < size) go(row * size + col);
  };
  const key = (e: KeyboardEvent) => {
    const step = { ArrowUp: -size, ArrowDown: size, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    go(at + step);
  };

  return (
    <div
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        point(e);
      }}
      onPointerMove={point}
      onKeyDown={key}
      tabIndex={0}
      role="group"
      aria-label={t('runner.maze')}
      className="grid aspect-square w-full max-w-[min(32rem,66dvh)] touch-none overflow-hidden rounded-2xl border-4 border-success bg-white"
      style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
    >
      {open.map((ways, i) => (
        <div
          key={i}
          data-open={ways}
          className="flex aspect-square items-center justify-center"
          style={{
            // Each inner wall is drawn once, by the cell above it or left of it.
            borderRight: (i + 1) % size && !ways.includes('r') ? '6px solid #166534' : undefined,
            borderBottom: i + size <= last && !ways.includes('d') ? '6px solid #166534' : undefined,
            background: trail.includes(i) ? '#fff8e1' : undefined,
          }}
        >
          {i === at ? (
            <MediaImage mediaId={config.hero} className="size-4/5" />
          ) : i === last ? (
            <MediaImage mediaId={config.goal} className="size-3/4" />
          ) : trail.includes(i) ? (
            <span className="size-1/5 rounded-full bg-sun" />
          ) : null}
        </div>
      ))}
    </div>
  );
}
