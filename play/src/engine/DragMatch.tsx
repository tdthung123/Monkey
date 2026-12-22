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
      <div className="grid w-full max-w-3xl grid-cols-2 gap-6 sm:gap-12">
        <ul className="flex flex-col gap-4" aria-label={t('runner.matchFrom')}>
          {config.pairs.map((pair) => (
            <li key={pair.id} className="flex-1">
              <Draggable
                id={`L:${pair.id}`}
                disabled={matched.includes(pair.id)}
                className="h-full"
              >
                <Tile
                  state={leftState(pair.id)}
                  className="h-full w-full"
                  disabled={matched.includes(pair.id)}
                  onClick={() => setSelected((s) => (s === pair.id ? null : pair.id))}
                  aria-pressed={selected === pair.id}
                  aria-label={pair.left.text ?? art(pair.left.image_id ?? '')?.alt ?? pair.id}
                >
                  <CardFace card={pair.left} imageClass="size-16 sm:size-20" />
                </Tile>
              </Draggable>
            </li>
          ))}
        </ul>
        <ul className="flex flex-col gap-4" aria-label={t('runner.matchTo')}>
          {rightOrder.map((pair) => (
            <li key={pair.id} className="flex-1">
              <DropZone id={`R:${pair.id}`} className="h-full rounded-child">
                <Tile
                  state={rightState(pair.id)}
                  className="h-full w-full"
                  disabled={matched.includes(pair.id)}
                  onClick={() => selected && tryMatch(selected, pair.id)}
                  aria-label={pair.right.text ?? art(pair.right.image_id ?? '')?.alt ?? pair.id}
                >
                  <CardFace card={pair.right} imageClass="size-16 sm:size-20" />
                </Tile>
              </DropZone>
            </li>
          ))}
        </ul>
      </div>
    </DragArea>
  );
}
