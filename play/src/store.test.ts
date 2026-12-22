import { beforeEach, describe, expect, it, vi } from 'vitest';

import { questOf } from './content/daily';
import { HOUSE_ITEMS } from './content/house';
import { STOPS } from './content/journey';
import { LESSONS } from './content/lessons';
import {
  addSeconds,
  buy,
  clearProgress,
  current,
  feedMonkey,
  finishLevel,
  finishStop,
  gardenOf,
  gardenWaits,
  giftsWaiting,
  harvest,
  goldenBananas,
  hangDrawing,
  localDay,
  openGift,
  openSurprise,
  parse,
  plantSeed,
  questState,
  roundsPlayed,
  stopState,
  SURPRISE_BANANAS,
  toggleItem,
  waterPlant,
} from './store';

beforeEach(clearProgress);

describe('progress saved by the first version', () => {
  const old = JSON.stringify({
    done: {
      'letters-1#1': { times: 2, firstTry: 4, questions: 5, last: '2026-12-22' },
      'memory#1': { times: 2, firstTry: 0, questions: 1, last: '2026-12-22' },
    },
    stickers: { rocket: 1, crown: 3 },
    days: ['2026-12-22'],
  });

  it('is kept, and the rounds already played earn bananas and a gift', () => {
    const p = parse(old);
    expect(p.done['letters-1#1'].times).toBe(2);
    expect(p.stickers).toEqual({ rocket: 1, crown: 3 });
    expect(p.days).toEqual(['2026-12-22']);
    expect(p.bananas).toBe(12);
    expect(giftsWaiting(p)).toBe(1);
  });

  it('pays only once: spent bananas do not come back', () => {
    expect(parse(JSON.stringify({ ...parse(old), bananas: 0 })).bananas).toBe(0);
  });

  it('still points to lessons that exist', () => {
    const FIRST_VERSION =
      'letters-1 letters-2 letters-3 letters-4 letters-5 letters-6 letter-hunt letter-case letter-picture numbers-1-5 numbers-6-10 big-small more-less number-match next-number add colors-1 colors-2 shapes sort-colors sort-shapes farm wild sea small fruits vegetables vehicles home body weather jobs land-water road-sky-water memory jigsaw spot shadows patterns odd-one-out faces feelings manners face-memory';
    const ids = LESSONS.map((l) => l.id);
    for (const id of FIRST_VERSION.split(' ')) expect(ids).toContain(id);
  });

  it('broken data starts fresh instead of crashing', () => {
    for (const raw of [null, '', '{', '[]', '7']) expect(roundsPlayed(parse(raw))).toBe(0);
  });
});

describe('the journey', () => {
  it('starts at the first stop for old progress, whose rounds count', () => {
    const p = parse(JSON.stringify({ done: { 'farm#1': { times: 9 } } }));
    expect(p.journey).toEqual([]);
    expect(stopState(p, 0)).toBe('open');
    expect(stopState(p, 1)).toBe('locked');
  });

  it('opens the next stop after this one and enough rounds, and gives a souvenir once', () => {
    finishStop(STOPS[0]);
    finishStop(STOPS[0]);
    expect(current().owned).toEqual([STOPS[0].souvenir.icon]);
    expect(goldenBananas(current())).toBe(1);
    expect(stopState(current(), 0)).toBe('done');
    expect(stopState(current(), 1)).toBe('soon');
    finishLevel('farm', 1, 1, 5);
    expect(stopState(current(), 1)).toBe('open');
  });
});

describe('rewards', () => {
  it('a finished round gives a sticker and bananas, one more when nearly all was right', () => {
    expect(finishLevel('farm', 1, 1, 5).bananas).toBe(3);
    expect(finishLevel('farm', 1, 5, 5).bananas).toBe(4);
    expect(current().bananas).toBe(7);
    expect(Object.values(current().stickers)).toEqual([1, 1]);
  });

  it('every third round brings a gift with something new', () => {
    for (let i = 0; i < 2; i++) finishLevel('farm', 1, 1, 5);
    expect(openGift()).toBeNull();
    finishLevel('farm', 1, 1, 5);
    const gift = openGift();
    expect(gift && 'icon' in gift && current().owned).toContain(
      gift && 'icon' in gift && gift.icon,
    );
    expect(openGift()).toBeNull();
  });

  it('gifts give bananas once the house is full', () => {
    for (let i = 0; i < (HOUSE_ITEMS.length + 1) * 3; i++) finishLevel('farm', 1, 1, 5);
    for (let i = 0; i < HOUSE_ITEMS.length; i++) openGift();
    expect(new Set(current().owned).size).toBe(HOUSE_ITEMS.length);
    expect(openGift()).toEqual({ bananas: 10 });
  });

  it('the shop takes the price once and refuses without enough bananas', () => {
    const cap = HOUSE_ITEMS.find((i) => i.icon === 'billed-cap')!;
    expect(buy(cap)).toBe(false);
    finishLevel('farm', 1, 5, 5);
    expect(buy(cap)).toBe(true);
    expect(buy(cap)).toBe(false);
    expect(current()).toMatchObject({ bananas: 0, hat: 'billed-cap' });
    toggleItem(cap);
    expect(current().hat).toBeNull();
    expect(feedMonkey()).toBe(false);
  });
});

describe('the small task of the day', () => {
  it('is done by a round of its topic, and pays once', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 22, 10) });
    const { topic } = questOf('2026-12-22');
    const other = LESSONS.find((l) => l.topic !== topic)!;
    finishLevel(other.id, 1, 1, 5);
    expect(questState(current())).toBe('todo');
    if (topic === 'draw') hangDrawing('1');
    else finishLevel(LESSONS.find((l) => l.topic === topic)!.id, 1, 1, 5);
    expect(questState(current())).toBe('done');
    const { bananas } = current();
    openSurprise();
    openSurprise();
    expect(current().bananas).toBe(bananas + SURPRISE_BANANAS);
    expect(questState(current())).toBe('opened');
    // A new day, a new task; nothing is lost by staying away.
    vi.setSystemTime(new Date(2026, 11, 25, 10));
    expect(questState(current())).toBe('todo');
    expect(current().bananas).toBe(bananas + SURPRISE_BANANAS);
    vi.useRealTimers();
  });

  it('the wall holds the newest drawings', () => {
    for (const id of ['1', '2', '3', '4']) hangDrawing(id);
    expect(current().hung).toEqual(['2', '3', '4']);
  });

  it('counts rounds and time per day', () => {
    addSeconds(10);
    addSeconds(10);
    finishLevel('farm', 1, 1, 5);
    expect(current().perDay[localDay()]).toEqual({ rounds: 1, seconds: 20 });
  });
});

describe('the garden', () => {
  it('grows by one step on every day it is watered, and waits patiently', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 22, 10) });
    plantSeed(2, 'tulip');
    plantSeed(2, 'carrot');
    const bed = () => gardenOf(current())[2];
    expect(bed()).toMatchObject({ seed: 'tulip', water: 0 });
    waterPlant(2);
    waterPlant(2);
    expect(bed()?.water).toBe(1);
    expect(gardenWaits(current())).toBe(false);
    harvest(2);
    expect(bed()).not.toBeNull();
    for (const day of [23, 30]) {
      vi.setSystemTime(new Date(2026, 11, day, 10));
      expect(gardenWaits(current())).toBe(true);
      waterPlant(2);
    }
    const { bananas } = current();
    harvest(2);
    harvest(2);
    expect(bed()).toBeNull();
    expect(current().bananas).toBe(bananas + 3);
    vi.useRealTimers();
  });
});
