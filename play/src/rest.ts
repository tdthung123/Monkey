import { useSyncExternalStore } from 'react';

import { children, onChildren, settingKey } from './profiles';
import { addSeconds } from './store';
import { isBusy } from './update';

// Counts the time spent playing, and tells when it is time for a break. Every child has
// its own time, set by its own grown-up.
/** From when there was one setting for the device: holds for a child until its own is set. */
const SHARED = 'be-vui-hoc.rest';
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

export function restOf(id: string): Rest {
  try {
    const own = localStorage.getItem(settingKey('rest', id));
    if (own !== null) return parseRest(own);
    const { play, rest } = parseRest(localStorage.getItem(SHARED));
    return { ...DEFAULT, play, rest };
  } catch {
    return DEFAULT;
  }
}

let who = children().current;
let state = restOf(who);
const listeners = new Set<() => void>();
function save(next: Rest, id = who) {
  try {
    localStorage.setItem(settingKey('rest', id), JSON.stringify(next));
  } catch {
    // Lasts until the page is closed.
  }
  if (id !== who) return;
  state = next;
  listeners.forEach((fn) => fn());
}
// Another child plays now.
onChildren(() => {
  if (children().current === who) return;
  who = children().current;
  state = restOf(who);
  listeners.forEach((fn) => fn());
});

export const restNow = () => state;
export const useRest = () =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => state,
  );
export const setRest = (id: string, play: number, rest: number) =>
  save({ ...restOf(id), play, rest, played: 0, until: 0 }, id);
/** A child that was just added is no way around the time limit of the one who added it. */
export const copyRest = (from: string, to: string) => save({ ...restOf(from), until: 0 }, to);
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
