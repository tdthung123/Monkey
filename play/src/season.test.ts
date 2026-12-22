import { describe, expect, it } from 'vitest';

import { FACTS, factOf, QUESTS, questOf } from './content/daily';
import { seasonOf } from './season';

describe('holidays', () => {
  it.each([
    [2026, 12, 22, 'noel'],
    [2026, 12, 27, undefined],
    [2027, 1, 22, undefined],
    [2027, 1, 23, 'tet'],
    [2027, 2, 6, 'tet'],
    [2027, 2, 13, 'tet'],
    [2027, 2, 14, undefined],
    [2027, 6, 1, 'thieunhi'],
    [2027, 9, 5, 'trungthu'],
    [2027, 9, 15, 'trungthu'],
    [2028, 9, 5, 'khaigiang'],
  ])('%i-%i-%i', (y, m, d, id) => {
    for (const hour of [0, 12, 23]) expect(seasonOf(new Date(y, m - 1, d, hour))?.id).toBe(id);
  });
});

it('every task and every surprise has its turn', () => {
  const days = Array.from({ length: 60 }, (_, i) =>
    new Date(Date.UTC(2026, 11, 22 + i)).toISOString().slice(0, 10),
  );
  expect(new Set(days.map(questOf)).size).toBe(QUESTS.length);
  expect(new Set(days.map(factOf)).size).toBe(FACTS.length);
});
