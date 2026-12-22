import { settingKey } from './profiles';

// The code of the grown-up who looks after one child. It keeps children and curious eyes out of
// that child's results and settings. It is no real protection: everything is saved in this
// browser, and whoever can open its developer tools can read or remove it.
export const PIN_LENGTH = 4;
const TRIES = 5;
export const WAIT_MS = 60_000;
/** A forgotten code can be replaced a day after asking, so that the one who knows it notices. */
export const RESET_MS = 24 * 60 * 60 * 1000;

export interface Lock {
  salt: string;
  hash: string;
  /** Helps to remember; shown to everyone. */
  hint: string;
  /** Wrong codes in a row, and until when to wait after too many (ms). */
  wrong: number;
  until: number;
  /** When somebody asked for a new code (ms); 0 when nobody did. */
  asked: number;
}

export function parseLock(raw: string | null): Lock | null {
  try {
    const v = JSON.parse(raw ?? '') as Partial<Lock> | null;
    if (typeof v?.salt !== 'string' || typeof v.hash !== 'string') return null;
    const number = (n: unknown) => (Number.isFinite(n) ? (n as number) : 0);
    return {
      salt: v.salt,
      hash: v.hash,
      hint: typeof v.hint === 'string' ? v.hint : '',
      wrong: number(v.wrong),
      until: number(v.until),
      asked: number(v.asked),
    };
  } catch {
    return null;
  }
}

export function lockOf(id: string): Lock | null {
  try {
    return parseLock(localStorage.getItem(settingKey('lock', id)));
  } catch {
    return null;
  }
}

/** Whether it could be saved. */
function save(id: string, lock: Lock): boolean {
  try {
    localStorage.setItem(settingKey('lock', id), JSON.stringify(lock));
    return true;
  } catch {
    return false;
  }
}

const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

/** So that nobody reads a code at a glance that may be in use elsewhere too. */
async function hashOf(salt: string, pin: string) {
  const bytes = new TextEncoder().encode(`${salt}:${pin}`);
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)));
}

export const isPin = (text: string) => new RegExp(`^\\d{${PIN_LENGTH}}$`).test(text);

export async function setPin(id: string, pin: string, hint: string): Promise<boolean> {
  const salt = hex(crypto.getRandomValues(new Uint8Array(8)));
  const hash = await hashOf(salt, pin);
  return save(id, { salt, hash, hint, wrong: 0, until: 0, asked: 0 });
}

export function removePin(id: string) {
  try {
    localStorage.removeItem(settingKey('lock', id));
  } catch {
    // Nothing was saved then.
  }
}

/** How long to wait before the next try. A clock that was set back must not make it longer. */
export const waitLeft = (lock: Lock, now: number) =>
  Math.max(0, Math.min(WAIT_MS, lock.until - now));

export async function tryPin(id: string, pin: string, now = Date.now()): Promise<boolean> {
  const before = lockOf(id);
  if (!before) return true;
  if (waitLeft(before, now)) return false;
  const right = (await hashOf(before.salt, pin)) === before.hash;
  const wrong = right ? 0 : before.wrong + 1;
  const tooMany = wrong >= TRIES;
  save(id, { ...before, wrong: tooMany ? 0 : wrong, until: tooMany ? now + WAIT_MS : 0 });
  return right;
}

export function askReset(id: string, now = Date.now()) {
  const lock = lockOf(id);
  if (lock && !lock.asked) save(id, { ...lock, asked: now });
}
export const mayReset = (lock: Lock, now: number) => lock.asked > 0 && now - lock.asked >= RESET_MS;

/** The one who knows the code is here: nobody needs a new one. Returns when it was asked for. */
export function cancelReset(id: string): number {
  const lock = lockOf(id);
  if (!lock?.asked) return 0;
  save(id, { ...lock, asked: 0 });
  return lock.asked;
}
