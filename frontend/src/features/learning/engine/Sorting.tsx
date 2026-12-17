import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { SortingConfig } from '../types';
import { DragArea, Draggable, DropZone } from './dnd';
import { CardFace, MediaImage, Tile, type RunnerProps } from './shared';
import { clampTries, HINT_AFTER, shuffle } from './utils';

/** sorting: put every item into its group (drag, or tap the item then the group). */
export function Sorting({ config, media, onSolved, onMiss, onHit }: RunnerProps<SortingConfig>) {
  const { t } = useTranslation();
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
      <div className="flex w-full max-w-4xl flex-col gap-6">
        <ul
          className="flex min-h-28 flex-wrap justify-center gap-3"
          aria-label={t('runner.itemsToSort')}
        >
          {remaining.map((item) => (
            <li key={item.id}>
              <Draggable id={item.id}>
                <Tile
                  state={selected === item.id ? 'selected' : 'idle'}
                  onClick={() => setSelected((s) => (s === item.id ? null : item.id))}
                  aria-pressed={selected === item.id}
                  aria-label={item.text ?? media[item.image_id ?? '']?.alt_text ?? item.id}
                >
                  <CardFace card={item} media={media} imageClass="size-16 sm:size-20" />
                </Tile>
              </Draggable>
            </li>
          ))}
        </ul>
        <div
          className={`grid gap-4 ${config.groups.length > 2 ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-2'}`}
        >
          {config.groups.map((group) => (
            <DropZone key={group.id} id={group.id} className="rounded-child">
              <button
                type="button"
                onClick={() => selected && place(selected, group.id)}
                data-state={missed === group.id ? 'miss' : hintGroup === group.id ? 'hint' : 'idle'}
                className={
                  'flex min-h-48 w-full flex-col items-center gap-3 rounded-child border-4 border-dashed p-4 font-child transition-colors ' +
                  (missed === group.id
                    ? 'animate-[wiggle_300ms_ease-in-out] border-peach bg-peach-50'
                    : hintGroup === group.id
                      ? 'animate-pulse border-sun bg-sun-50'
                      : 'border-sky bg-white/80')
                }
              >
                <span className="flex items-center gap-2 text-child font-extrabold">
                  {group.image_id && (
                    <MediaImage mediaId={group.image_id} media={media} className="size-12" />
                  )}
                  {group.label}
                </span>
                <span className="flex flex-wrap justify-center gap-2">
                  {config.items
                    .filter((item) => placed[item.id] === group.id)
                    .map((item) => (
                      <span key={item.id} className="rounded-2xl bg-mint-50 p-1">
                        <CardFace card={item} media={media} imageClass="size-12" />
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
