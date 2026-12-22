import { art } from '../art';
import { t } from '../strings';
import { useState } from 'react';

import type { SortingConfig } from '../types';
import { DragArea, Draggable, DropZone } from './dnd';
import { CardFace, MediaImage, Tile, type RunnerProps } from './shared';
import { clampTries, HINT_AFTER, shuffle } from './utils';

/** sorting: put every item into its group (drag, or tap the item then the group). */
export function Sorting({ config, onSolved, onMiss, onHit }: RunnerProps<SortingConfig>) {
  const [pool] = useState(() => shuffle(config.items));
  const [placed, setPlaced] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [missed, setMissed] = useState<string | null>(null);
  const [misses, setMisses] = useState(0);
  const hint = misses >= HINT_AFTER;

  const place = (itemId: string, groupId: string) => {
    const item = config.items.find((i) => i.id === itemId);
    if (!item || placed[itemId]) return;
    if (item.group === groupId) {
      const next = { ...placed, [itemId]: groupId };
      setPlaced(next);
      setSelected(null);
      setMissed(null);
      if (Object.keys(next).length === config.items.length) {
        onSolved({ answer: next, tries: clampTries(misses + 1), hintUsed: hint });
      } else {
        onHit();
      }
    } else {
      setMissed(groupId);
      setMisses((n) => n + 1);
      onMiss();
    }
  };

  const remaining = pool.filter((item) => !placed[item.id]);
  const hintGroup = hint
    ? config.items.find((i) => i.id === (selected ?? remaining[0]?.id))?.group
    : undefined;

  return (
    <DragArea onDrop={(item, group) => place(item, group)}>
      <div className="flex w-full max-w-4xl flex-col gap-6 max-sm:gap-4 short:flex-row short:items-center">
        <ul
          className="flex min-h-28 flex-wrap content-start justify-center gap-3 max-sm:gap-2 short:w-2/5 short:gap-2"
          aria-label={t('runner.itemsToSort')}
        >
          {remaining.map((item) => (
            <li key={item.id}>
              <Draggable
                id={item.id}
                onTap={() => setSelected((s) => (s === item.id ? null : item.id))}
              >
                <Tile
                  state={selected === item.id ? 'selected' : 'idle'}
                  aria-pressed={selected === item.id}
                  aria-label={item.text ?? art(item.image_id ?? '')?.alt ?? item.id}
                >
                  <CardFace
                    card={item}
                    imageClass="size-[min(4rem,9dvh)] sm:size-20 short:size-12"
                  />
                </Tile>
              </Draggable>
            </li>
          ))}
        </ul>
        <div
          className={`grid gap-4 max-sm:gap-2 short:flex-1 short:gap-2 ${config.groups.length > 2 ? 'grid-cols-3' : 'grid-cols-2'}`}
        >
          {config.groups.map((group) => (
            <DropZone key={group.id} id={group.id} className="rounded-child">
              <button
                type="button"
                onClick={() => selected && place(selected, group.id)}
                data-state={missed === group.id ? 'miss' : hintGroup === group.id ? 'hint' : 'idle'}
                className={
                  'flex min-h-[min(12rem,28dvh)] w-full flex-col items-center gap-3 rounded-child border-4 border-dashed p-4 font-child transition-colors max-sm:gap-2 max-sm:p-2 short:min-h-[calc(100dvh-8rem)] short:gap-1 short:p-2 ' +
                  (missed === group.id
                    ? 'animate-[wiggle_300ms_ease-in-out] border-peach bg-peach-50'
                    : hintGroup === group.id
                      ? 'animate-pulse border-sun bg-sun-50'
                      : 'border-sky bg-white/80')
                }
              >
                <span
                  className={`flex items-center gap-2 font-extrabold ${config.groups.length > 2 ? 'text-lg sm:text-child short:text-lg' : 'text-child max-sm:text-xl'}`}
                >
                  {group.image_id && <MediaImage mediaId={group.image_id} className="size-12" />}
                  {group.label}
                </span>
                <span className="flex flex-wrap justify-center gap-2">
                  {config.items
                    .filter((item) => placed[item.id] === group.id)
                    .map((item) => (
                      <span key={item.id} className="rounded-2xl bg-mint-50 p-1">
                        <CardFace card={item} imageClass="size-12 max-sm:size-9 short:size-9" />
                      </span>
                    ))}
                </span>
              </button>
            </DropZone>
          ))}
        </div>
      </div>
    </DragArea>
  );
}
