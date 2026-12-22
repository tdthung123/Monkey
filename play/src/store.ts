import { useSyncExternalStore } from 'react';

import { HOUSE_ITEMS, isWorn, type HouseItem } from './content/house';
import { STOPS, type Stop } from './content/journey';
import type { Age } from './content/ages';
import { questOf } from './content/daily';
import { GROWN, HARVEST_BANANAS, PLOTS } from './content/garden';
import { LESSONS } from './content/lessons';
import { STICKERS } from './content/vocab';
import { removeDrawingsOf } from './drawings';
import {
  addChild,
  children,
  dropChild,
  progressKey,
  selectChild,
  settingKey,
  SETTINGS,
} from './profiles';
import type { TopicId } from './types';

// Everything stays on this device. Nothing is ever sent anywhere.

export interface LevelRecord {
  times: number;
  /** Questions solved at the first try / all questions, last time played. */
  firstTry: number;
  questions: number;
  last: string;
}
export interface Progress {
  /** "lessonId#level" */
  done: Record<string, LevelRecord>;
  stickers: Record<string, number>;
  days: string[];
  bananas: number;
  /** Icons of the house items the child has. */
  owned: string[];
  /** Where each item stands in the room, in percent. */
  room: Record<string, { x: number; y: number }>;
  hat: string | null;
  face: string | null;
  giftsOpened: number;
  /** Stops of Mina's journey where the golden banana was found; `intro` once it was told. */
  journey: string[];
  /** Per local day: finished rounds, and seconds of play. */
  perDay: Record<string, { rounds: number; seconds: number }>;
  /** Ids of the drawings on the wall of the house. */
  hung: string[];
  /** The last day whose small task was done, and whether its box was opened. */
  quest: { day: string; opened: boolean } | null;
  /** What grows in each garden bed. */
  garden: Array<Plant | null>;
}
export interface Plant {
  seed: string;
  /** On how many days it was watered, and the last of them. */
  water: number;
  last: string;
}

/** Bananas for every finished round, plus one when nearly all was right at once. */
const BANANAS = 3;
/** A gift after every third finished round. */
const ROUNDS_PER_GIFT = 3;
/** In the box of the day. */
export const SURPRISE_BANANAS = 5;
/** How many drawings fit on the wall. */
export const WALL = 3;
/** What a gift holds once the child owns everything. */
const GIFT_BANANAS = 10;

const empty = (): Progress => ({
  done: {},
  stickers: {},
  days: [],
  bananas: 0,
  owned: [],
  room: {},
  hat: null,
  face: null,
  giftsOpened: 0,
  journey: [],
  perDay: {},
  hung: [],
  quest: null,
  garden: [],
});

export const roundsPlayed = (p: Pick<Progress, 'done'>) =>
  Object.values(p.done).reduce((sum, r) => sum + r.times, 0);
export const giftsWaiting = (p: Progress) =>
  Math.max(0, Math.floor(roundsPlayed(p) / ROUNDS_PER_GIFT) - p.giftsOpened);

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export function parse(raw: string | null): Progress {
  try {
    const value: unknown = JSON.parse(raw ?? '');
    if (!isRecord(value)) return empty();
    const done = isRecord(value.done) ? (value.done as Progress['done']) : {};
    return {
      done,
      stickers: isRecord(value.stickers) ? (value.stickers as Progress['stickers']) : {},
      days: Array.isArray(value.days) ? value.days : [],
      // Saved before there were bananas: pay for the rounds already played.
      bananas: typeof value.bananas === 'number' ? value.bananas : roundsPlayed({ done }) * BANANAS,
      owned: Array.isArray(value.owned) ? value.owned : [],
      room: isRecord(value.room) ? (value.room as Progress['room']) : {},
      hat: typeof value.hat === 'string' ? value.hat : null,
      face: typeof value.face === 'string' ? value.face : null,
      giftsOpened: typeof value.giftsOpened === 'number' ? value.giftsOpened : 0,
      journey: Array.isArray(value.journey) ? value.journey : [],
      perDay: isRecord(value.perDay) ? (value.perDay as Progress['perDay']) : {},
      hung: Array.isArray(value.hung) ? value.hung : [],
      quest: isRecord(value.quest) ? (value.quest as Progress['quest']) : null,
      garden: Array.isArray(value.garden) ? value.garden : [],
    };
  } catch {
    return empty();
  }
}

const key = () => progressKey(children().current);

function read(): Progress {
  try {
    return parse(localStorage.getItem(key()));
  } catch {
    return empty();
  }
}

let state = read();
const listeners = new Set<() => void>();

function save(next: Progress) {
  state = next;
  try {
    localStorage.setItem(key(), JSON.stringify(next));
  } catch {
    // Private browsing or a full disk: progress lasts until the page is closed.
  }
  listeners.forEach((fn) => fn());
}

if (typeof window !== 'undefined') {
  // Another tab saved: take its version, so this tab does not overwrite it later.
  window.addEventListener('storage', (e) => {
    if (e.key !== key() && e.key !== null) return;
    state = read();
    listeners.forEach((fn) => fn());
  });
}

export const useProgress = () =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => state,
  );

/** The progress right now, outside React. */
export const current = () => state;

export const levelKey = (lessonId: string, level: number) => `${lessonId}#${level}`;

/** Local calendar day, e.g. 2026-12-22. */
export const localDay = (d = new Date()) => {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};

/** Marks today's small task as done when this was it. */
function withQuest(p: Progress, did?: TopicId | 'draw'): Progress {
  const day = localDay();
  if (did !== questOf(day).topic || p.quest?.day === day) return p;
  return { ...p, quest: { day, opened: false } };
}
export const questState = (p: Progress): 'todo' | 'done' | 'opened' =>
  p.quest?.day !== localDay() ? 'todo' : p.quest.opened ? 'opened' : 'done';

/** Opens the box of today; the bananas come only once. */
export function openSurprise() {
  if (questState(state) !== 'done') return;
  save({
    ...state,
    bananas: state.bananas + SURPRISE_BANANAS,
    quest: { day: localDay(), opened: true },
  });
}

/** Saves a finished level and returns the sticker (a new one while there are any) and bananas. */
export function finishLevel(
  lessonId: string,
  level: number,
  firstTry: number,
  questions: number,
): { sticker: string; bananas: number } {
  const missing = STICKERS.filter((s) => !state.stickers[s]);
  const pool = missing.length ? missing : STICKERS;
  const sticker = pool[Math.floor(Math.random() * pool.length)];
  const key = levelKey(lessonId, level);
  const day = localDay();
  const bananas = BANANAS + (questions > 0 && firstTry / questions >= 0.8 ? 1 : 0);
  const topic = LESSONS.find((l) => l.id === lessonId)?.topic;
  const spent = state.perDay[day];
  save({
    ...withQuest(state, topic),
    bananas: state.bananas + bananas,
    perDay: {
      ...state.perDay,
      [day]: { rounds: (spent?.rounds ?? 0) + 1, seconds: spent?.seconds ?? 0 },
    },
    done: {
      ...state.done,
      [key]: { times: (state.done[key]?.times ?? 0) + 1, firstTry, questions, last: day },
    },
    stickers: { ...state.stickers, [sticker]: (state.stickers[sticker] ?? 0) + 1 },
    days: state.days.includes(day) ? state.days : [...state.days, day],
  });
  return { sticker, bananas };
}

/** Puts a new item to use at once: worn, or standing somewhere on the floor. */
function withItem(p: Progress, item: HouseItem): Progress {
  const next = { ...p, owned: [...p.owned, item.icon] };
  if (item.kind === 'hat') return { ...next, hat: item.icon };
  if (item.kind === 'face') return { ...next, face: item.icon };
  return { ...next, room: { ...p.room, [item.icon]: freeSpot(p.room) } };
}

/** The emptiest of some random places on the floor, away from the monkey in the middle. */
function freeSpot(room: Progress['room']) {
  const taken = [{ x: 50, y: 58 }, ...Object.values(room)];
  const space = (s: { x: number; y: number }) =>
    Math.min(...taken.map((t) => Math.hypot(t.x - s.x, t.y - s.y)));
  return Array.from({ length: 30 }, () => ({
    x: 10 + Math.random() * 80,
    y: 60 + Math.random() * 30,
  })).reduce((best, s) => (space(s) > space(best) ? s : best));
}

export function buy(item: HouseItem): boolean {
  if (state.bananas < item.price || state.owned.includes(item.icon)) return false;
  save(withItem({ ...state, bananas: state.bananas - item.price }, item));
  return true;
}

/** Opens a waiting gift: always something new for the house, or bananas when it is full. */
export function openGift(): HouseItem | { bananas: number } | null {
  if (!giftsWaiting(state)) return null;
  const opened = { ...state, giftsOpened: state.giftsOpened + 1 };
  const left = HOUSE_ITEMS.filter((i) => !state.owned.includes(i.icon));
  if (!left.length) {
    save({ ...opened, bananas: state.bananas + GIFT_BANANAS });
    return { bananas: GIFT_BANANAS };
  }
  const item = left[Math.floor(Math.random() * left.length)];
  save(withItem(opened, item));
  return item;
}

/** Takes an owned item out of use, or back into it. */
export function toggleItem(item: HouseItem) {
  if (!state.owned.includes(item.icon)) return;
  if (isWorn(item)) {
    const slot = item.kind === 'hat' ? 'hat' : 'face';
    save({ ...state, [slot]: state[slot] === item.icon ? null : item.icon });
    return;
  }
  const room = { ...state.room };
  if (room[item.icon]) delete room[item.icon];
  else room[item.icon] = freeSpot(room);
  save({ ...state, room });
}

export const moveItem = (icon: string, x: number, y: number) =>
  save({ ...state, room: { ...state.room, [icon]: { x, y } } });

export const seeIntro = () => {
  if (!state.journey.includes('intro')) save({ ...state, journey: [...state.journey, 'intro'] });
};

export const goldenBananas = (p: Progress) => STOPS.filter((s) => p.journey.includes(s.id)).length;

/** Whether Mina can go there: the stop before is done and enough rounds were played. */
export function stopState(p: Progress, index: number): 'done' | 'open' | 'soon' | 'locked' {
  if (p.journey.includes(STOPS[index].id)) return 'done';
  if (index > 0 && !p.journey.includes(STOPS[index - 1].id)) return 'locked';
  return roundsPlayed(p) >= STOPS[index].rounds ? 'open' : 'soon';
}

/** The golden banana of a stop was found: its souvenir goes to the house. Only once. */
export function finishStop(stop: Stop) {
  if (state.journey.includes(stop.id)) return;
  save(withItem({ ...state, journey: [...state.journey, stop.id] }, stop.souvenir));
}

export function feedMonkey(): boolean {
  if (state.bananas < 1) return false;
  save({ ...state, bananas: state.bananas - 1 });
  return true;
}

export function addSeconds(seconds: number) {
  const day = localDay();
  const spent = state.perDay[day];
  save({
    ...state,
    perDay: {
      ...state.perDay,
      [day]: { rounds: spent?.rounds ?? 0, seconds: (spent?.seconds ?? 0) + seconds },
    },
  });
}

/** A new drawing was saved: it goes on the wall, in place of the oldest when that is full. */
export const hangDrawing = (id: string) =>
  save({ ...withQuest(state, 'draw'), hung: [...state.hung, id].slice(-WALL) });
export const takeDown = (id: string) =>
  save({ ...state, hung: state.hung.filter((x) => x !== id) });

export const clearProgress = () => save(empty());

/** The progress of any child, for the grown-ups' page. */
export function progressOf(id: string): Progress {
  if (id === children().current) return state;
  try {
    return parse(localStorage.getItem(progressKey(id)));
  } catch {
    return empty();
  }
}
/** Replaces the progress of any child. Throws when it cannot be saved. */
export function putProgress(id: string, next: Progress) {
  localStorage.setItem(progressKey(id), JSON.stringify(next));
  if (id === children().current) save(next);
}
export function clearProgressOf(id: string) {
  if (id === children().current) return clearProgress();
  try {
    localStorage.removeItem(progressKey(id));
  } catch {
    // Nothing was saved then.
  }
}

// --- the garden --------------------------------------------------------------------------

export const gardenOf = (p: Progress) =>
  Array.from({ length: PLOTS }, (_, i): Plant | null => p.garden[i] ?? null);
const setBed = (i: number, plant: Plant | null, bananas = 0) =>
  save({
    ...state,
    bananas: state.bananas + bananas,
    garden: gardenOf(state).map((old, j) => (j === i ? plant : old)),
  });

export function plantSeed(i: number, seed: string) {
  if (!gardenOf(state)[i]) setBed(i, { seed, water: 0, last: '' });
}
export function waterPlant(i: number) {
  const plant = gardenOf(state)[i];
  if (!plant || plant.water >= GROWN || plant.last === localDay()) return;
  setBed(i, { ...plant, water: plant.water + 1, last: localDay() });
}
export function harvest(i: number) {
  const plant = gardenOf(state)[i];
  if (plant && plant.water >= GROWN) setBed(i, null, HARVEST_BANANAS);
}
/** Something to do in the garden today. */
export const gardenWaits = (p: Progress) =>
  gardenOf(p).some((x) => x && (x.water >= GROWN || x.last !== localDay()));

// --- children ----------------------------------------------------------------------------

function reload() {
  state = read();
  listeners.forEach((fn) => fn());
}
export function playAs(id: string) {
  selectChild(id);
  reload();
}
export function playAsNew(animal: string, age: Age | null = null, name = '') {
  addChild(animal, age, name);
  reload();
}
/** Forgets a child and everything saved for it. */
export function removeChild(id: string) {
  if (children().list.length < 2) return;
  dropChild(id);
  try {
    localStorage.removeItem(progressKey(id));
    for (const what of SETTINGS) localStorage.removeItem(settingKey(what, id));
  } catch {
    // Nothing was saved then.
  }
  void removeDrawingsOf(id).catch(() => {});
  reload();
}
