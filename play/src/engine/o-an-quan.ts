// The rules of "ô ăn quan", without any drawing. Squares go round the board:
// 0..4 the child's, 5 the right big square, 6..10 Mina's (right to left), 11 the left big one.

export type Player = 0 | 1;
export interface Board {
  /** Small stones in each square. */
  dan: number[];
  /** Whether the big stone is still in squares 5 and 11. */
  quan: Record<number, boolean>;
  won: [number, number];
}
export type Direction = 1 | -1;
export interface Step {
  board: Board;
  /** The square something just happened in. */
  at: number;
  kind: 'take' | 'sow' | 'win';
}

const SQUARES = 12;
export const isBig = (i: number) => i === 5 || i === 11;
export const own = (player: Player) => (player === 0 ? [0, 1, 2, 3, 4] : [6, 7, 8, 9, 10]);
const wrap = (i: number) => (i + SQUARES) % SQUARES;

export const start = (stones: number): Board => ({
  dan: Array.from({ length: SQUARES }, (_, i) => (isBig(i) ? 0 : stones)),
  quan: { 5: true, 11: true },
  won: [0, 0],
});

const copy = (b: Board): Board => ({ dan: [...b.dan], quan: { ...b.quan }, won: [...b.won] });
const isEmpty = (b: Board, i: number) => b.dan[i] === 0 && !b.quan[i];

/** Squares the player may start from. */
export const choices = (b: Board, player: Player) => own(player).filter((i) => b.dan[i] > 0);

/** With an empty side, a player puts one won stone back in each square before moving. */
export function refill(b: Board, player: Player): Board {
  if (choices(b, player).length) return b;
  const next = copy(b);
  for (const i of own(player)) next.dan[i] = 1;
  // Goes below zero when the player has too few: borrowed, and paid back by later wins.
  next.won[player] -= 5;
  return next;
}

/** Everything that happens in one move, step by step. */
export function move(
  board: Board,
  player: Player,
  from: number,
  direction: Direction,
  quanWorth: number,
): Step[] {
  const b = copy(board);
  const steps: Step[] = [];
  const show = (at: number, kind: Step['kind']) => steps.push({ board: copy(b), at, kind });

  let at = from;
  // Sow, and go on from the next square while it holds small stones.
  // The limit only guards against a round that would never stop.
  for (let laps = 0; laps < 50; laps++) {
    let hand = b.dan[at];
    b.dan[at] = 0;
    show(at, 'take');
    while (hand > 0) {
      at = wrap(at + direction);
      b.dan[at]++;
      hand--;
      show(at, 'sow');
    }
    at = wrap(at + direction);
    if (isBig(at) || isEmpty(b, at)) break;
  }
  // An empty square and then a full one: win what is in it, and look again.
  while (isEmpty(b, at)) {
    const prize = wrap(at + direction);
    if (isEmpty(b, prize)) break;
    b.won[player] += b.dan[prize] + (b.quan[prize] ? quanWorth : 0);
    b.dan[prize] = 0;
    if (isBig(prize)) b.quan[prize] = false;
    show(prize, 'win');
    at = wrap(prize + direction);
  }
  return steps;
}

export const isOver = (b: Board) => isEmpty(b, 5) && isEmpty(b, 11);

/** At the end everyone keeps the small stones on their own side. */
export function settle(b: Board): Board {
  const next = copy(b);
  for (const player of [0, 1] as const)
    for (const i of own(player)) {
      next.won[player] += next.dan[i];
      next.dan[i] = 0;
    }
  return next;
}

/** Mina is a beginner too: often the best move, sometimes just any. */
export function minaMove(b: Board, quanWorth: number): { from: number; direction: Direction } {
  const all = choices(b, 1).flatMap((from) =>
    ([1, -1] as const).map((direction) => ({
      from,
      direction,
      gain: move(b, 1, from, direction, quanWorth).at(-1)!.board.won[1],
    })),
  );
  if (Math.random() < 0.5) return all[Math.floor(Math.random() * all.length)];
  return all.reduce((best, m) => (m.gain > best.gain ? m : best));
}
