import { beforeEach, describe, expect, it, vi } from 'vitest';

import type * as Backups from './backup';
import type * as Pin from './pin';
import type * as Profiles from './profiles';
import type * as Store from './store';

// Drawings live in IndexedDB, which is not here: a list instead.
let drawn: Array<{ id: string; child: string; image: string }>;
let full: boolean;
vi.mock('./drawings', () => ({
  MAX_DRAWINGS: 24,
  drawingsOf: async (child: string) => drawn.filter((d) => d.child === child),
  addDrawings: async (child: string, images: string[]) => {
    if (full) throw new Error('full');
    const ids = images.map((_, i) => `new-${child}-${i}`);
    drawn.push(...images.map((image, i) => ({ id: ids[i], child, image })));
    return ids;
  },
  removeDrawing: async (id: string) => void (drawn = drawn.filter((d) => d.id !== id)),
  removeDrawingsOf: async (child: string) => void (drawn = drawn.filter((d) => d.child !== child)),
}));

let saved: Map<string, string>;
let backup: typeof Backups;
let store: typeof Store;
let profiles: typeof Profiles;
let pin: typeof Pin;
const PNG = 'data:image/png;base64,AAAA';
const WEBP = 'data:image/webp;base64,BBBB';

const device = async (progress?: object) => {
  drawn = [];
  full = false;
  saved = new Map();
  if (progress) saved.set('be-vui-hoc.v1', JSON.stringify(progress));
  vi.resetModules();
  backup = await import('./backup');
  store = await import('./store');
  profiles = await import('./profiles');
  pin = await import('./pin');
};
const PROGRESS = {
  done: { 'farm#1': { times: 4, firstTry: 4, questions: 5, last: '2026-12-20' } },
  stickers: { rocket: 2 },
  days: ['2026-12-20'],
  bananas: 7,
  owned: ['top-hat'],
  hat: 'top-hat',
  journey: ['intro', 'hagiang'],
  hung: ['b'],
  garden: [{ seed: 'tulip', water: 2, last: '2026-12-20' }, null],
};
const file = async () => {
  drawn = [
    { id: 'a', child: 'v1', image: PNG },
    { id: 'b', child: 'v1', image: WEBP },
  ];
  profiles.changeChild('v1', { name: 'Đỗ Ân', animal: 'fox', parent: 'Mẹ Lan', age: 4 });
  await pin.setPin('v1', '4821', 'nhà cũ');
  return backup.makeBackup('v1');
};

beforeEach(async () => {
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => saved.set(k, v),
    removeItem: (k: string) => saved.delete(k),
  });
  await device(PROGRESS);
});

describe('a child in a file', () => {
  it('comes back whole on a new device, without the code', async () => {
    const { name, text } = await file();
    expect(name).toMatch(/^be-vui-hoc-Do-An-\d{4}-\d\d-\d\d\.json$/);
    expect(text).not.toContain(pin.lockOf('v1')!.hash);
    expect(text).not.toContain('nhà cũ');
    const before = store.current();
    await device();
    await backup.restore(backup.readBackup(text)!, 'v1');
    expect({ ...store.current(), hung: [] }).toEqual({ ...before, hung: [] });
    // The one on the wall is still the second drawing.
    expect(drawn.find((d) => d.id === store.current().hung[0])?.image).toBe(WEBP);
    expect(profiles.children().list[0]).toMatchObject({ name: 'Đỗ Ân', animal: 'fox', age: 4 });
    expect(pin.lockOf('v1')).toBeNull();
  });

  it('as another child it leaves the one who is there alone', async () => {
    const { text } = await file();
    await device({ ...PROGRESS, bananas: 99, hung: [] });
    drawn = [{ id: 'mine', child: 'v1', image: PNG }];
    const id = await backup.restore(backup.readBackup(text)!, null);
    expect(profiles.children().current).toBe('v1');
    expect(store.current().bananas).toBe(99);
    expect(store.progressOf(id).bananas).toBe(7);
    expect(drawn.filter((d) => d.child === 'v1')).toHaveLength(1);
    expect(drawn.filter((d) => d.child === id)).toHaveLength(2);
  });

  it('in place of a child: its drawings go, its code stays', async () => {
    const { text } = await file();
    await device({ ...PROGRESS, bananas: 99, hung: ['mine'] });
    await pin.setPin('v1', '9035', '');
    drawn = [{ id: 'mine', child: 'v1', image: PNG }];
    await backup.restore(backup.readBackup(text)!, 'v1');
    expect(store.current().bananas).toBe(7);
    expect(drawn.map((d) => d.id)).not.toContain('mine');
    expect(await pin.tryPin('v1', '9035')).toBe(true);
  });

  it('changes nothing when there is no space left', async () => {
    const { text } = await file();
    await device({ ...PROGRESS, bananas: 99, hung: ['mine'] });
    drawn = [{ id: 'mine', child: 'v1', image: PNG }];
    full = true;
    await expect(backup.restore(backup.readBackup(text)!, 'v1')).rejects.toThrow();
    await expect(backup.restore(backup.readBackup(text)!, null)).rejects.toThrow();
    expect(store.current()).toMatchObject({ bananas: 99, hung: ['mine'] });
    expect(drawn).toHaveLength(1);
    expect(profiles.children().list).toHaveLength(1);

    full = false;
    const set = localStorage.setItem;
    localStorage.setItem = () => {
      throw new Error('quota');
    };
    await expect(backup.restore(backup.readBackup(text)!, 'v1')).rejects.toThrow();
    localStorage.setItem = set;
    expect(store.current().bananas).toBe(99);
    expect(drawn.map((d) => d.id)).toEqual(['mine']);
  });

  it('refuses other files, and lets only known things through', () => {
    for (const raw of ['', 'x', '[]', '{}', '{"app":"be-vui-hoc","version":2,"progress":{}}'])
      expect(backup.readBackup(raw)).toBeNull();
    const odd = backup.readBackup(
      JSON.stringify({
        app: 'be-vui-hoc',
        version: 1,
        child: { name: 7, animal: '<img>', age: 40 },
        progress: {
          done: { 'farm#1': null, 'x#1': { times: 'a' } },
          stickers: { nothing: 3, rocket: 1 },
          days: [3, '2026-12-20'],
          bananas: -4,
          owned: ['nothing', 'top-hat'],
          hat: 'nothing',
          room: { 'top-hat': null },
          garden: [{ seed: 'nothing', water: 1 }, 5],
          quest: { day: 1 },
        },
        drawings: ['https://example.com/a.png', 'data:text/html;base64,AAAA', PNG],
      }),
    )!;
    expect(odd.child).toEqual({ name: '', animal: '', parent: '', age: null });
    expect(odd.progress).toMatchObject({
      done: {},
      stickers: { rocket: 1 },
      days: ['2026-12-20'],
      bananas: 0,
      owned: ['top-hat'],
      hat: null,
      room: {},
      garden: [null, null],
      quest: null,
    });
    expect(odd.drawings).toEqual(['', '', PNG]);
  });
});
