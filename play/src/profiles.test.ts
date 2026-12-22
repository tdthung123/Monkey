import { beforeEach, describe, expect, it, vi } from 'vitest';

import type * as Profiles from './profiles';
import type * as Store from './store';

// The modules read what is saved once, when they load: load them anew for every test.
let saved: Map<string, string>;
let store: typeof Store;
let profiles: typeof Profiles;
const open = async () => {
  vi.resetModules();
  store = await import('./store');
  profiles = await import('./profiles');
};

const OLD = JSON.stringify({
  done: { 'farm#1': { times: 4, firstTry: 4, questions: 5, last: '2026-12-20' } },
  stickers: { rocket: 2 },
  days: ['2026-12-20'],
  bananas: 7,
  owned: ['sofa'],
  hat: 'top-hat',
  journey: ['intro', 'hagiang'],
});

beforeEach(async () => {
  saved = new Map([['be-vui-hoc.v1', OLD]]);
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => saved.set(k, v),
    removeItem: (k: string) => saved.delete(k),
  });
  await open();
});

describe('several children on one device', () => {
  it('gives the progress saved before to the first child', () => {
    expect(profiles.children().list).toHaveLength(1);
    expect(store.current()).toMatchObject({ bananas: 7, hat: 'top-hat', days: ['2026-12-20'] });
    expect(store.current().journey).toEqual(['intro', 'hagiang']);
  });

  it('keeps every child apart, also after opening the page again', async () => {
    store.playAsNew('panda');
    expect(store.current().bananas).toBe(0);
    store.finishLevel('farm', 1, 5, 5);
    const second = profiles.children().current;
    expect(store.current().bananas).toBeGreaterThan(0);
    await open();
    expect(profiles.children().current).toBe(second);
    expect(store.roundsPlayed(store.current())).toBe(1);
    store.playAs(profiles.FIRST);
    expect(store.current().bananas).toBe(7);
    expect(store.roundsPlayed(store.current())).toBe(4);
    expect(store.roundsPlayed(store.progressOf(second))).toBe(1);
  });

  it('a new child can have a name, or none', () => {
    store.playAsNew('panda', 4, 'Bình');
    expect(profiles.currentChild(profiles.children()).name).toBe('Bình');
    store.playAsNew('fox', 3);
    expect(profiles.currentChild(profiles.children()).name).toBe('');
  });

  it('clears or removes one child without touching the other', () => {
    store.playAsNew('panda');
    store.finishLevel('farm', 1, 5, 5);
    const second = profiles.children().current;
    store.clearProgressOf(profiles.FIRST);
    expect(store.roundsPlayed(store.progressOf(profiles.FIRST))).toBe(0);
    expect(store.roundsPlayed(store.current())).toBe(1);
    store.removeChild(second);
    expect(profiles.children().current).toBe(profiles.FIRST);
    expect(saved.has(profiles.progressKey(second))).toBe(false);
    // The last one stays.
    store.removeChild(profiles.FIRST);
    expect(profiles.children().list).toHaveLength(1);
  });

  it('children chosen before there were ages keep their name and animal', () => {
    const raw = '{"current":"x","list":[{"id":"x","animal":"cat-face","name":"An"}]}';
    expect(profiles.parseChildren(raw).list).toEqual([
      { id: 'x', animal: 'cat-face', name: 'An', parent: '', age: null },
    ]);
  });

  it('a broken list falls back to the first child', () => {
    for (const raw of [null, '', '{', '[]', '7', '{"list":[]}', '{"list":[null]}'])
      expect(profiles.parseChildren(raw).current).toBe(profiles.FIRST);
  });
});
