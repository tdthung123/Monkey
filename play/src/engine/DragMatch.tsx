import { art } from '../art';
import { t } from '../strings';
import { useState } from 'react';

import type { DragMatchConfig } from '../types';
import { DragArea, Draggable, DropZone } from './dnd';
import { CardFace, Tile, type RunnerProps, type TileState } from './shared';
import { clampTries, HINT_AFTER, shuffleApart } from './utils';

/** drag_match: drag each left card onto its partner (or tap one, then the other). */
export function DragMatch({ config, onSolved, onMiss, onHit }: RunnerProps<DragMatchConfig>) {
  const [rightOrder] = useState(() =>
    shuffleApart(config.pairs, (a, b) => a.every((p, i) => p.id === b[i].id)),
  );
  const [matched, setMatched] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [missed, setMissed] = useState<string | null>(null);
  const [misses, setMisses] = useState(0);
  const hint = misses >= HINT_AFTER;

  const tryMatch = (leftId: string, rightId: string) => {
    if (matched.includes(leftId)) return;
    if (leftId === rightId) {
      const next = [...matched, leftId];
      setMatched(next);
      setSelected(null);
      setMissed(null);
      if (next.length === config.pairs.length) {
        onSolved({
          answer: Object.fromEntries(config.pairs.map((p) => [p.id, p.id])),
          tries: clampTries(misses + 1),
          hintUsed: hint,
        });
      } else {
        onHit();
      }
    } else {
      setMissed(rightId);
      setMisses((n) => n + 1);
      onMiss();
    }
  };

  // Four rows only fit when the pictures with a word under them are small.
  const words = config.pairs.some((p) => p.right.image_id && p.right.text);
  const size =
    config.pairs.length > 3
      ? words
        ? 'size-[min(4rem,7dvh)] landscape:size-[min(5rem,6.5dvh)] short:landscape:size-12'
        : 'size-[min(4rem,9.5dvh)] sm:size-[min(5rem,10.5dvh)] short:size-16'
      : 'size-[min(4rem,9dvh)] sm:size-[min(5rem,11dvh)] short:size-12';

  // Hint: the partner of the selected card (or of the first one left).
  const hintTarget = hint
    ? (selected ?? config.pairs.find((p) => !matched.includes(p.id))?.id)
    : null;

  const leftState = (id: string): TileState =>
    matched.includes(id) ? 'done' : selected === id ? 'selected' : 'idle';
  const rightState = (id: string): TileState =>
    matched.includes(id) ? 'correct' : missed === id ? 'miss' : hintTarget === id ? 'hint' : 'idle';

  return (
    <DragArea onDrop={(left, right) => tryMatch(left.replace(/^L:/, ''), right.replace(/^R:/, ''))}>
      {/* A phone on its side has no room for rows: there the two columns lie down. */}
      <div className="grid w-full max-w-3xl grid-cols-2 gap-6 sm:gap-12 short:grid-cols-1 short:gap-5">
        <ul
          className="flex flex-col gap-4 max-sm:gap-2 landscape:gap-3 short:flex-row"
          aria-label={t('runner.matchFrom')}
        >
          {config.pairs.map((pair) => (
            <li key={pair.id} className="flex-1 short:min-w-0">
              <Draggable
                id={`L:${pair.id}`}
                disabled={matched.includes(pair.id)}
                onTap={() => setSelected((s) => (s === pair.id ? null : pair.id))}
                className="h-full"
              >
                <Tile
                  state={leftState(pair.id)}
                  className="h-full w-full max-sm:p-1.5 landscape:p-1 short:p-1"
                  disabled={matched.includes(pair.id)}
                  aria-pressed={selected === pair.id}
                  aria-label={pair.left.text ?? art(pair.left.image_id ?? '')?.alt ?? pair.id}
                >
                  <CardFace card={pair.left} imageClass={size} />
                </Tile>
              </Draggable>
            </li>
          ))}
        </ul>
        <ul
          className="flex flex-col gap-4 max-sm:gap-2 landscape:gap-3 short:flex-row"
          aria-label={t('runner.matchTo')}
        >
          {rightOrder.map((pair) => (
            <li key={pair.id} className="flex-1 short:min-w-0">
              <DropZone id={`R:${pair.id}`} className="h-full rounded-child">
                <Tile
                  state={rightState(pair.id)}
                  className="h-full w-full max-sm:p-1.5 landscape:p-1 short:p-1"
                  disabled={matched.includes(pair.id)}
                  onClick={() => selected && tryMatch(selected, pair.id)}
                  aria-label={pair.right.text ?? art(pair.right.image_id ?? '')?.alt ?? pair.id}
                >
                  <CardFace card={pair.right} imageClass={size} />
                </Tile>
              </DropZone>
            </li>
          ))}
        </ul>
      </div>
    </DragArea>
  );
}
