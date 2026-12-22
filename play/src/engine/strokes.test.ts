import { describe, expect, it } from 'vitest';

import { Follower, strokesOf, type Point } from './strokes';

const TEXTS = [...'iloctuaedhnmxvsăâbđêgkôơpqrưy', ...'123456789', '10'];
/** About as large as Trace draws them. */
const lines = (text: string) =>
  strokesOf(text).map((l) => l.map(([x, y]): Point => [x * 0.75 + 50, 580 - y * 0.75]));
const follower = (text: string) => new Follower(lines(text), 97);

const write = (f: Follower, line: Point[]) => {
  f.down(line[0]);
  line.forEach((p) => f.move(p));
  f.up();
};

describe('writing', () => {
  it.each(TEXTS)('%s: done after its strokes, not before', (text) => {
    const f = follower(text);
    const all = lines(text);
    expect(all.length).toBeGreaterThan(0);
    all.forEach((line, i) => {
      expect(f.stroke).toBe(i);
      write(f, line);
    });
    expect(f.done).toBe(true);
  });

  it.each(TEXTS)('%s: a shaky finger that stops early is fine', (text) => {
    const f = follower(text);
    for (const line of lines(text)) {
      const wobbly = line.map(([x, y], i): Point => [x + (i % 2 ? 25 : -25), y + (i % 3) * 12]);
      write(f, wobbly);
    }
    expect(f.done).toBe(true);
  });

  it.each(TEXTS)('%s: scribbling over it is not writing', (text) => {
    const f = follower(text);
    f.down([20, 20]);
    for (let y = 20; y <= 620; y += 20) f.move([(y / 20) % 2 ? 20 : 620, y]);
    f.up();
    expect(f.done).toBe(false);
  });

  it('backwards does not count, and a lifted finger goes on where it was', () => {
    const [line] = lines('l');
    const f = follower('l');
    write(f, line.toReversed());
    expect(f.at).toBe(0);
    const half = Math.floor(line.length / 2);
    write(f, line.slice(0, half));
    expect(f.done).toBe(false);
    write(f, [f.ahead[0], ...line.slice(half)]);
    expect(f.done).toBe(true);
  });

  describe('slipping off a straight line', () => {
    const halfway = () => {
      const f = new Follower(
        [
          [
            [300, 50],
            [300, 600],
          ],
        ],
        97,
      );
      f.down([300, 50]);
      f.move([300, 300]);
      return f;
    };

    it('and coming straight back goes on without lifting', () => {
      const f = halfway();
      f.move([430, 300]);
      expect(f.writing).toBe(false);
      f.move([300, 300]);
      expect(f.writing).toBe(true);
      f.move([300, 600]);
      expect(f.done).toBe(true);
    });

    it('and wandering far off does not', () => {
      const f = halfway();
      f.move([700, 300]);
      f.move([300, 300]);
      f.move([300, 600]);
      expect(f.done).toBe(false);
    });
  });

  it('every try that fails gives more room, up to a limit', () => {
    const [line] = lines('l');
    const beside = (by: number) => line.map(([x, y]): Point => [x + by, y]);
    const f = follower('l');
    write(f, beside(130));
    expect(f.at).toBe(0);
    write(f, beside(130));
    write(f, beside(130));
    write(f, beside(130));
    expect(f.done).toBe(true);
    const g = follower('l');
    for (let i = 0; i < 20; i++) write(g, beside(200));
    expect(g.done).toBe(false);
  });
});
