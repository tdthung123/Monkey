import { describe, expect, it } from 'vitest';

import { choices, isOver, minaMove, move, refill, settle, start, type Board } from './o-an-quan';

const QUAN = 10;
const worth = (b: Board) =>
  b.dan.reduce((a, n) => a + n, 0) +
  Object.values(b.quan).filter(Boolean).length * QUAN +
  b.won[0] +
  b.won[1];
const board = (dan: number[], quan = { 5: true, 11: true }): Board => ({ dan, quan, won: [0, 0] });

describe('ô ăn quan', () => {
  it('sows one stone in each next square and goes on from a full one', () => {
    const steps = move(start(5), 0, 0, 1, QUAN);
    // 0 is spread over 1..5; then square 6 is picked up.
    expect(steps.slice(0, 6).map((s) => s.at)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(steps[6]).toMatchObject({ at: 6, kind: 'take' });
  });

  it('stops before a big square that is not empty', () => {
    const steps = move(board([0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0]), 0, 3, 1, QUAN);
    expect(steps.at(-1)!.board.won).toEqual([0, 0]);
  });

  it('wins the stones after an empty square, twice in a row when it can', () => {
    const b = board([1, 0, 0, 4, 0, 2, 0, 0, 0, 0, 0, 0]);
    const last = move(b, 0, 0, 1, QUAN).at(-1)!.board;
    expect(last.won[0]).toBe(4 + 2 + QUAN);
    expect(last.quan[5]).toBe(false);
  });

  it('does not win after two empty squares', () => {
    const b = board([1, 0, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0]);
    expect(move(b, 0, 0, 1, QUAN).at(-1)!.board.won[0]).toBe(0);
  });

  it('never loses a stone, and always offers a move, in many whole games', () => {
    for (let g = 0; g < 200; g++) {
      let b = start(g % 2 ? 5 : 3);
      const total = worth(b);
      let turn = 0;
      for (; turn < 200 && !isOver(b); turn++) {
        const player = (turn % 2) as 0 | 1;
        b = refill(b, player);
        const all = choices(b, player);
        expect(all.length).toBeGreaterThan(0);
        const from = player ? minaMove(b, QUAN).from : all[Math.floor(Math.random() * all.length)];
        b = move(b, player, from, Math.random() < 0.5 ? 1 : -1, QUAN).at(-1)!.board;
        expect(worth(b)).toBe(total);
      }
      const end = settle(b);
      expect(worth(end)).toBe(total);
    }
  });
});
