import { useSyncExternalStore } from 'react';

import { STICKERS } from './content/vocab';

// Everything stays on this device. Nothing is ever sent anywhere.
const KEY = 'be-vui-hoc.v1';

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
}

const empty = (): Progress => ({ done: {}, stickers: {}, days: [] });

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export function parse(raw: string | null): Progress {
  try {
    const value: unknown = JSON.parse(raw ?? '');
    if (!isRecord(value)) return empty();
    return {
      done: isRecord(value.done) ? (value.done as Progress['done']) : {},
      stickers: isRecord(value.stickers) ? (value.stickers as Progress['stickers']) : {},
      days: Array.isArray(value.days) ? value.days : [],
    };
  } catch {
    return empty();
  }
}

function read(): Progress {
  try {
    return parse(localStorage.getItem(KEY));
  } catch {
    return empty();
  }
}

let state = read();
const listeners = new Set<() => void>();

function save(next: Progress) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private browsing or a full disk: progress lasts until the page is closed.
  }
  listeners.forEach((fn) => fn());
}

if (typeof window !== 'undefined') {
  // Another tab saved: take its version, so this tab does not overwrite it later.
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY && e.key !== null) return;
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

export const levelKey = (lessonId: string, level: number) => `${lessonId}#${level}`;

/** Local calendar day, e.g. 2026-12-22. */
const today = () => {
  const d = new Date();
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};

/** Saves a finished level and returns the sticker given for it (a new one while there are any). */
export function finishLevel(
  lessonId: string,
  level: number,
  firstTry: number,
  questions: number,
): string {
  const missing = STICKERS.filter((s) => !state.stickers[s]);
  const pool = missing.length ? missing : STICKERS;
  const sticker = pool[Math.floor(Math.random() * pool.length)];
  const key = levelKey(lessonId, level);
  const day = today();
  save({
    done: {
      ...state.done,
      [key]: { times: (state.done[key]?.times ?? 0) + 1, firstTry, questions, last: day },
    },
    stickers: { ...state.stickers, [sticker]: (state.stickers[sticker] ?? 0) + 1 },
    days: state.days.includes(day) ? state.days : [...state.days, day],
  });
  return sticker;
}

export const clearProgress = () => save(empty());
