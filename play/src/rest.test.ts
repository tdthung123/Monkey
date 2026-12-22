import { describe, expect, it } from 'vitest';

import { parseRest, tick } from './rest';

const MIN = 60_000;
const at = (played: number, play = 15) => ({ play, rest: 5, played, seen: 0, until: 0 });

describe('time for a break', () => {
  it('comes after the chosen minutes, and never when it is off', () => {
    expect(tick(at(15 * 60 - 20), 10, 1000, false).until).toBe(0);
    expect(tick(at(15 * 60 - 10), 10, 1000, false).until).toBe(1000 + 5 * MIN);
    expect(tick(at(90 * 60, 0), 10, 1000, false).until).toBe(0);
  });

  it('lets a round be finished, but not for ever', () => {
    expect(tick(at(15 * 60), 10, 1000, true).until).toBe(0);
    expect(tick(at(18 * 60), 10, 1000, true).until).toBeGreaterThan(0);
  });

  it('counts a long pause as a break', () => {
    expect(tick(at(14 * 60), 10, 6 * MIN, false).played).toBe(10);
  });

  it('survives broken settings', () => {
    for (const raw of [null, '', '7', 'null', '{"play":"x"}']) expect(parseRest(raw).play).toBe(0);
  });
});
