import { isAge } from './content/ages';
import { SEEDS } from './content/garden';
import { HOUSE_ITEMS } from './content/house';
import { STOPS } from './content/journey';
import { STICKERS } from './content/vocab';
import { addDrawings, drawingsOf, MAX_DRAWINGS, removeDrawing } from './drawings';
import { musicOf, setMusic } from './music';
import { addAside, changeChild, children, MAX_CHILDREN, settingKey, type Child } from './profiles';
import { PLAY_CHOICES, REST_CHOICES, restOf, setRest } from './rest';
import {
  localDay,
  parse,
  progressOf,
  putProgress,
  removeChild,
  roundsPlayed,
  type Progress,
} from './store';

// One child in a file, for another device or for when the browser forgets everything. The code
// of the grown-up is not in it: four digits are quickly guessed by whoever gets the file.
export interface Backup {
  app: 'be-vui-hoc';
  version: 1;
  /** When it was made (ms). */
  made: number;
  child: Omit<Child, 'id'>;
  progress: Progress;
  rest: { play: number; rest: number };
  music: boolean;
  /** Oldest first; `progress.hung` holds places in this list. */
  drawings: string[];
}

export const MAX_FILE_BYTES = 60 * 1024 * 1024;

export async function makeBackup(id: string): Promise<{ name: string; text: string }> {
  const { animal, name, parent, age } = children().list.find((c) => c.id === id)!;
  const drawings = await drawingsOf(id);
  const progress = progressOf(id);
  const { play, rest } = restOf(id);
  const backup: Backup = {
    app: 'be-vui-hoc',
    version: 1,
    made: Date.now(),
    child: { animal, name, parent, age },
    progress: {
      ...progress,
      hung: progress.hung
        .map((h) => drawings.findIndex((d) => d.id === h))
        .filter((i) => i >= 0)
        .map(String),
    },
    rest: { play, rest },
    music: musicOf(id),
    drawings: drawings.map((d) => d.image),
  };
  // Letters without marks: some apps garble the others in the name of a file.
  const plain = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return {
    name: `${['be-vui-hoc', plain, localDay()].filter(Boolean).join('-')}.json`,
    text: JSON.stringify(backup),
  };
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => Number.isFinite(v) && (v as number) >= 0;
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v);
const only = <T>(from: Record<string, T>, ok: (value: T, key: string) => boolean) =>
  Object.fromEntries(Object.entries(from).filter(([k, v]) => ok(v, k)));
const text = (v: unknown, most: number) => (typeof v === 'string' ? v.slice(0, most) : '');

/** Files come from anywhere: only what the pages can show gets through. */
function tidy(value: unknown): Progress {
  const p = parse(JSON.stringify(value));
  const things = new Map(
    [...HOUSE_ITEMS, ...STOPS.map((s) => s.souvenir)].map((i) => [i.icon, i.kind]),
  );
  const seeds = SEEDS.map(([icon]) => icon);
  const owned = [...new Set(p.owned)].filter((i) => things.has(i));
  const worn = (icon: string | null, kind: string) =>
    icon && owned.includes(icon) && things.get(icon) === kind ? icon : null;
  return {
    ...p,
    done: only(
      p.done,
      (r) => isObject(r) && [r.times, r.firstTry, r.questions].every(isCount) && isDay(r.last),
    ),
    stickers: only(p.stickers, (n, id) => isCount(n) && STICKERS.includes(id)),
    days: [...new Set(p.days)].filter(isDay),
    bananas: isCount(p.bananas) ? Math.floor(p.bananas) : 0,
    owned,
    room: only(p.room, (at, i) => owned.includes(i) && isObject(at) && [at.x, at.y].every(isCount)),
    hat: worn(p.hat, 'hat'),
    face: worn(p.face, 'face'),
    giftsOpened: isCount(p.giftsOpened) ? p.giftsOpened : 0,
    journey: [...new Set(p.journey)].filter((i) => typeof i === 'string'),
    perDay: only(
      p.perDay,
      (d, day) => isDay(day) && isObject(d) && [d.rounds, d.seconds].every(isCount),
    ),
    hung: p.hung.filter((h) => typeof h === 'string'),
    quest:
      p.quest && isDay(p.quest.day) ? { day: p.quest.day, opened: Boolean(p.quest.opened) } : null,
    garden: p.garden.map((plant) =>
      isObject(plant) && seeds.includes(plant.seed) && isCount(plant.water)
        ? { seed: plant.seed, water: plant.water, last: isDay(plant.last) ? plant.last : '' }
        : null,
    ),
  };
}

/** `null` when this is not a file of this site. */
export function readBackup(raw: string): Backup | null {
  try {
    const v: unknown = JSON.parse(raw);
    if (!isObject(v) || v.app !== 'be-vui-hoc' || v.version !== 1 || !isObject(v.progress))
      return null;
    const child = isObject(v.child) ? v.child : {};
    const rest = isObject(v.rest) ? v.rest : {};
    const drawings = Array.isArray(v.drawings) ? v.drawings : [];
    return {
      app: 'be-vui-hoc',
      version: 1,
      made: isCount(v.made) ? v.made : 0,
      child: {
        animal: /^[a-z-]{1,40}$/.test(String(child.animal)) ? String(child.animal) : '',
        name: text(child.name, 30),
        parent: text(child.parent, 30),
        age: isAge(child.age) ? child.age : null,
      },
      progress: tidy(v.progress),
      rest: {
        play: PLAY_CHOICES.find((m) => m === rest.play) ?? 0,
        rest: REST_CHOICES.find((m) => m === rest.rest) ?? REST_CHOICES[0],
      },
      music: v.music !== false,
      drawings: drawings
        .slice(0, MAX_DRAWINGS)
        // A place in the list is what `hung` refers to: nothing may be left out.
        .map((d) =>
          typeof d === 'string' && /^data:image\/(webp|png|jpeg);base64,[\w+/=]+$/.test(d) ? d : '',
        ),
    };
  } catch {
    return null;
  }
}

export interface Summary {
  days: number;
  rounds: number;
  drawings: number;
  /** The last day played; empty when there is none. */
  last: string;
}
export const summaryOf = (p: Progress, drawings: number): Summary => ({
  days: p.days.length,
  rounds: roundsPlayed(p),
  drawings,
  last: p.days.toSorted().at(-1) ?? '',
});
export const isBlank = (s: Summary) => !s.days && !s.rounds && !s.drawings;

export const hasRoom = () => children().list.length < MAX_CHILDREN;

/**
 * Puts a backup on this device: in place of what the child `into` has, or as one more child.
 * When something cannot be saved it throws, and everything is as it was.
 */
export async function restore(backup: Backup, into: string | null): Promise<string> {
  const id = into ?? addAside(backup.child);
  let ids: string[] = [];
  try {
    const before = into ? await drawingsOf(id) : [];
    const images = backup.drawings.map((image, place) => ({ image, place })).filter((d) => d.image);
    ids = await addDrawings(
      id,
      images.map((d) => d.image),
    );
    const newId = new Map(images.map((d, i) => [String(d.place), ids[i]]));
    putProgress(id, {
      ...backup.progress,
      hung: backup.progress.hung.flatMap((h) => newId.get(h) ?? []),
    });
    for (const d of before) await removeDrawing(d.id);
  } catch (e) {
    for (const d of ids) await removeDrawing(d).catch(() => {});
    if (!into) removeChild(id);
    throw e;
  }
  if (into) {
    const now = children().list.find((c) => c.id === id)!;
    const { animal, name, parent, age } = backup.child;
    changeChild(id, {
      animal: animal || now.animal,
      name: name || now.name,
      parent: parent || now.parent,
      age: age ?? now.age,
    });
  }
  setRest(id, backup.rest.play, backup.rest.rest);
  setMusic(id, backup.music);
  // What is here now is in that file.
  markBackup(id, backup.made);
  return id;
}

/** When this child was last saved to a file (ms); 0 for never. */
export function lastBackup(id: string): number {
  try {
    return Number(localStorage.getItem(settingKey('backup', id))) || 0;
  } catch {
    return 0;
  }
}
export function markBackup(id: string, when = Date.now()) {
  try {
    localStorage.setItem(settingKey('backup', id), String(when));
  } catch {
    // Then it says "never", which only means one more file.
  }
}
