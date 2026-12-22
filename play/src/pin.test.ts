import { beforeEach, describe, expect, it, vi } from 'vitest';

import type * as Music from './music';
import type * as Pin from './pin';
import type * as Profiles from './profiles';
import type * as Rest from './rest';
import type * as Store from './store';

let saved: Map<string, string>;
let pin: typeof Pin;
let rest: typeof Rest;
let music: typeof Music;
let store: typeof Store;
let profiles: typeof Profiles;
const open = async () => {
  vi.resetModules();
  store = await import('./store');
  profiles = await import('./profiles');
  rest = await import('./rest');
  music = await import('./music');
  pin = await import('./pin');
};
/** Adds a child and returns its id; it plays now. */
const add = () => {
  store.playAsNew('panda');
  return profiles.children().current;
};

beforeEach(async () => {
  saved = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => saved.set(k, v),
    removeItem: (k: string) => saved.delete(k),
  });
  await open();
});

describe('the code of a grown-up', () => {
  it('opens only its own child, and is not saved as it is', async () => {
    const second = add();
    await pin.setPin('v1', '4821', 'nhà cũ');
    await pin.setPin(second, '9035', '');
    expect(await pin.tryPin('v1', '4821')).toBe(true);
    expect(await pin.tryPin('v1', '9035')).toBe(false);
    expect(await pin.tryPin(second, '9035')).toBe(true);
    expect([...saved.values()].join()).not.toMatch(/4821|9035/);
    expect(pin.lockOf('v1')?.hint).toBe('nhà cũ');
  });

  it('makes one wait after five wrong tries, also with the right code', async () => {
    await pin.setPin('v1', '4821', '');
    for (let i = 0; i < 5; i++) expect(await pin.tryPin('v1', '0000', 1000)).toBe(false);
    expect(await pin.tryPin('v1', '4821', 2000)).toBe(false);
    expect(await pin.tryPin('v1', '4821', 1000 + pin.WAIT_MS)).toBe(true);
    // A clock set back by a year does not lock anybody out for a year.
    expect(pin.waitLeft({ ...pin.lockOf('v1')!, until: 1e12 }, 0)).toBe(pin.WAIT_MS);
  });

  it('can be replaced a day after asking, unless the one who knows it comes by', async () => {
    await pin.setPin('v1', '4821', '');
    pin.askReset('v1', 1000);
    pin.askReset('v1', 5000);
    const asked = pin.lockOf('v1')!;
    expect(pin.mayReset(asked, 1000 + pin.RESET_MS - 1)).toBe(false);
    expect(pin.mayReset(asked, 1000 + pin.RESET_MS)).toBe(true);
    expect(pin.cancelReset('v1')).toBe(1000);
    expect(pin.mayReset(pin.lockOf('v1')!, 1e13)).toBe(false);
  });

  it('is four digits', () => {
    expect(['1234', '0000'].every(pin.isPin)).toBe(true);
    expect(['123', '12345', '12a4', ''].some(pin.isPin)).toBe(false);
  });

  it('nothing or something broken means there is none', () => {
    for (const raw of [null, '', '7', 'null', '{"salt":1}']) expect(pin.parseLock(raw)).toBeNull();
  });
});

describe('settings of one child', () => {
  it('start from what was set for the whole device, then go their own way', async () => {
    saved.set('be-vui-hoc.rest', '{"play":20,"rest":10,"played":600,"seen":1,"until":5}');
    saved.set('be-vui-hoc.music', '0');
    saved.set(
      'be-vui-hoc.profiles',
      '{"current":"v1","list":[{"id":"v1","animal":"fox"},{"id":"b","animal":"owl"}]}',
    );
    await open();
    expect(rest.restNow()).toMatchObject({ play: 20, rest: 10, played: 0, until: 0 });
    expect(music.musicOf('b')).toBe(false);
    rest.setRest('b', 45, 5);
    music.setMusic('b', true);
    expect(rest.restNow().play).toBe(20);
    expect(music.musicOf('v1')).toBe(false);
    store.playAs('b');
    expect(rest.restNow().play).toBe(45);
    store.playAs('v1');
    expect(rest.restNow().play).toBe(20);
  });

  it('a new child gets the time limit of the one who added it', () => {
    rest.setRest('v1', 15, 5);
    const second = add();
    rest.copyRest('v1', second);
    expect(rest.restNow().play).toBe(15);
  });

  it('go away together with the child', async () => {
    const second = add();
    await pin.setPin(second, '4821', '');
    rest.setRest(second, 30, 5);
    music.setMusic(second, false);
    store.removeChild(second);
    expect([...saved.keys()].filter((k) => k.includes(second))).toEqual([]);
  });
});
