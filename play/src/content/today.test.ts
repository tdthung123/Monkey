import { describe, expect, it } from 'vitest';

import { ageOf, AGES } from './ages';
import { todayFor } from './today';

const days = Array.from({ length: 60 }, (_, i) =>
  new Date(Date.UTC(2026, 11, 22 + i)).toISOString().slice(0, 10),
);

describe("today's three", () => {
  it('fit the age and change from day to day', () => {
    for (const age of AGES) {
      const all = days.map((d) => todayFor(d, age, () => false));
      for (const t of all) expect([ageOf(t.lesson), ageOf(t.game)]).toEqual([age, age]);
      expect(new Set(all.map((t) => t.lesson.id)).size).toBeGreaterThan(5);
      expect(new Set(all.map((t) => t.game.id)).size).toBeGreaterThan(2);
      expect(new Set(all.map((t) => JSON.stringify(t.place))).size).toBeGreaterThan(6);
    }
  });

  it('leave out what is finished, until everything is', () => {
    const first = todayFor(days[0], 4, () => false);
    expect(todayFor(days[0], 4, (l) => l === first.lesson).lesson).not.toBe(first.lesson);
    expect(todayFor(days[0], 4, () => true)).toEqual(first);
    expect(todayFor(days[0], null, () => false).lesson).toBeTruthy();
  });
});
