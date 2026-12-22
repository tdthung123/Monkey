import { art } from '../art';
import { t } from '../strings';
import { useEffect, useState, type CSSProperties } from 'react';

import { cn } from '../cn';

import type { JigsawConfig } from '../types';
import { DragArea, Draggable, DropZone } from './dnd';
import { type RunnerProps } from './shared';
import { clampTries, HINT_AFTER, shuffleApart } from './utils';

/** jigsaw: put every piece in its place on the board (drag, or tap piece then place). */
export function Jigsaw({ config, onSolved, onMiss, onHit }: RunnerProps<JigsawConfig>) {
  const { rows, cols } = config;
  const asset = art(config.image_id);
  const total = rows * cols;
  const [pieces] = useState(() =>
    shuffleApart(
      Array.from({ length: total }, (_, i) => i),
      (a, b) => a.every((v, i) => v === b[i]),
    ),
  );
  const [placed, setPlaced] = useState<number[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [missedSlot, setMissedSlot] = useState<number | null>(null);
  const [misses, setMisses] = useState(0);
  const [ratio, setRatio] = useState(1);
  const hint = misses >= HINT_AFTER;

  useEffect(() => {
    if (!asset) return;
    const img = new Image();
    img.onload = () => img.naturalWidth && setRatio(img.naturalWidth / img.naturalHeight);
    img.src = asset.url;
  }, [asset]);

  const pieceStyle = (index: number): CSSProperties => {
    const r = Math.floor(index / cols);
    const c = index % cols;
    return {
      backgroundImage: asset ? `url("${asset.url}")` : undefined,
      backgroundSize: `${cols * 100}% ${rows * 100}%`,
      backgroundPosition: `${cols > 1 ? (c / (cols - 1)) * 100 : 0}% ${rows > 1 ? (r / (rows - 1)) * 100 : 0}%`,
      aspectRatio: `${ratio * (rows / cols)}`,
    };
  };

  const drop = (piece: number, slot: number) => {
    if (placed.includes(piece)) return;
    if (piece === slot) {
      const next = [...placed, piece];
      setPlaced(next);
      setSelected(null);
      setMissedSlot(null);
      if (next.length === total) {
        onSolved({ answer: { completed: true }, tries: clampTries(misses + 1), hintUsed: hint });
      } else {
        onHit();
      }
    } else {
      setMissedSlot(slot);
      setMisses((n) => n + 1);
      onMiss();
    }
  };

  const hintSlot = hint ? (selected ?? pieces.find((p) => !placed.includes(p))) : null;

  return (
    <DragArea onDrop={(piece, slot) => drop(Number(piece.slice(2)), Number(slot.slice(2)))}>
      <div className="flex w-full max-w-4xl flex-col items-center gap-6 sm:flex-row sm:items-start">
        <div
          className="grid w-full max-w-[clamp(11rem,100dvh-25rem,28rem)] gap-1 landscape:max-w-[min(28rem,70dvh)] short:landscape:max-w-[66dvh] rounded-child bg-white p-2 shadow-lg shadow-black/10"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          aria-label={t('runner.board')}
        >
          {Array.from({ length: total }, (_, slot) => (
            <DropZone key={slot} id={`S:${slot}`} className="rounded-xl">
              <button
                type="button"
                onClick={() => selected !== null && drop(selected, slot)}
                aria-label={t('runner.slot', { n: slot + 1 })}
                className={cn(
                  'block w-full rounded-xl border-2 border-dashed',
                  placed.includes(slot) ? 'border-transparent' : 'border-sky bg-sky-50',
                  missedSlot === slot &&
                    'animate-[wiggle_300ms_ease-in-out] border-peach bg-peach-50',
                  hintSlot === slot &&
                    !placed.includes(slot) &&
                    'animate-pulse border-sun bg-sun-50',
                )}
                style={
                  placed.includes(slot)
                    ? pieceStyle(slot)
                    : { aspectRatio: `${ratio * (rows / cols)}` }
                }
              />
            </DropZone>
          ))}
        </div>
        <ul
          // Few enough rows to see every piece below or beside the board.
          className={cn(
            'grid w-full max-w-md gap-2 sm:gap-3',
            total <= 4
              ? 'grid-cols-4 sm:grid-cols-2 short:grid-cols-4'
              : total <= 6
                ? 'grid-cols-6 sm:grid-cols-3 short:grid-cols-6'
                : 'grid-cols-5 sm:grid-cols-3 short:grid-cols-5',
          )}
          aria-label={t('runner.pieces')}
        >
          {pieces
            .filter((piece) => !placed.includes(piece))
            .map((piece) => (
              <li key={piece}>
                <Draggable
                  id={`P:${piece}`}
                  onTap={() => setSelected((s) => (s === piece ? null : piece))}
                >
                  <button
                    type="button"
                    aria-pressed={selected === piece}
                    aria-label={t('runner.piece', { n: piece + 1 })}
                    className={cn(
                      'block w-full rounded-xl border-4 shadow-sm transition-transform active:scale-95',
                      selected === piece ? 'border-brand' : 'border-white',
                    )}
                    style={pieceStyle(piece)}
                  />
                </Draggable>
              </li>
            ))}
        </ul>
      </div>
    </DragArea>
  );
}
