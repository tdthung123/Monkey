import { useSyncExternalStore } from 'react';

import { addSeconds } from './store';
import { isBusy } from './update';

// Counts the time spent playing, and tells when it is time for a break. One setting for the
// device: tired eyes do not depend on who holds it next.
const KEY = 'be-vui-hoc.rest';
const TICK_S = 10;
/** Nobody touched the screen for this long: not playing any more. */
const AWAY_MS = 2 * 60 * 1000;
/** A round that is nearly done may be finished first. */
const GRACE_S = 3 * 60;
export const PLAY_CHOICES = [0, 15, 20, 30, 45];
export const REST_CHOICES = [5, 10, 15];

export interface Rest {
  /** Minutes of play before a break; 0 is never. */
  play: number;
  rest: number;
  /** Seconds played since the last break. */
  played: number;
  /** Last time something was touched (ms). */
  seen: number;
  /** The break lasts until then (ms); 0 when there is none. */
  until: number;
}

const DEFAULT: Rest = { play: 0, rest: 5, played: 0, seen: 0, until: 0 };

export function parseRest(raw: string | null): Rest {
  try {
    const value = JSON.parse(raw ?? '') as Partial<Rest> | null;
    const next = { ...DEFAULT };
    for (const k of Object.keys(next) as Array<keyof Rest>)
      if (Number.isFinite(value?.[k])) next[k] = value![k]!;
    return next;
  } catch {
    return DEFAULT;
  }
}

/** What `seconds` more of play lead to. `busy`: in the middle of a round. */
export function tick(s: Rest, seconds: number, now: number, busy: boolean): Rest {
  if (s.until) return s;
  // Away for as long as a break: that was one.
  const played = (now - s.seen > s.rest * 60_000 ? 0 : s.played) + seconds;
  const limit = s.play * 60;
  const tired = s.play > 0 && played >= limit + (busy ? GRACE_S : 0);
  return tired
    ? { ...s, played: 0, seen: now, until: now + s.rest * 60_000 }
    : { ...s, played, seen: now };
}

let state = (() => {
  try {
    return parseRest(localStorage.getItem(KEY));
  } catch {
    return DEFAULT;
  }
})();
const listeners = new Set<() => void>();
function save(next: Rest) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Lasts until the page is closed.
  }
  listeners.forEach((fn) => fn());
}

export const restNow = () => state;
export const useRest = () =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => state,
  );
export const setRest = (play: number, rest: number) =>
  save({ ...state, play, rest, played: 0, until: 0 });
export const endRest = () => save({ ...state, played: 0, until: 0, seen: Date.now() });

/** Starts counting; returns how to stop. */
export function countPlayTime() {
  let touched = Date.now();
  const touch = () => {
    touched = Date.now();
  };
  const timer = setInterval(() => {
    const hash = window.location.hash;
    if (document.hidden || state.until || hash.startsWith('#/adult')) return;
    if (Date.now() - touched > AWAY_MS) return;
    addSeconds(TICK_S);
    save(tick(state, TICK_S, Date.now(), isBusy(hash)));
  }, TICK_S * 1000);
  const events = ['pointerdown', 'pointermove', 'keydown'] as const;
  for (const e of events) window.addEventListener(e, touch, { passive: true });
  return () => {
    clearInterval(timer);
    for (const e of events) window.removeEventListener(e, touch);
  };
}
