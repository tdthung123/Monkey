import { expect, it } from 'vitest';

import { LESSONS } from './content/lessons';
import { levelFor, paceFor } from './pace';

const record = (firstTry: number, times = 1) => ({ times, firstTry, questions: 4, last: '' });

it('moving games are slower for the youngest and after a hard round', () => {
  expect(paceFor(3)).toBeLessThan(paceFor(4));
  expect(paceFor(4)).toBeLessThan(paceFor(5));
  expect(paceFor(4, record(1))).toBeLessThan(paceFor(4));
  expect(paceFor(4, record(4, 2))).toBeGreaterThan(paceFor(4));
  expect(paceFor(4, { ...record(0), questions: 0 })).toBe(paceFor(4));
});

it('offers the hard level again, but not for ever', () => {
  const lesson = LESSONS.find((l) => l.id === 'more-less')!;
  const level = (done: object) => levelFor(lesson, { done: done as never });
  expect(level({})).toBe(1);
  expect(level({ 'more-less#1': record(4) })).toBe(2);
  expect(level({ 'more-less#1': record(1) })).toBe(1);
  expect(level({ 'more-less#1': record(1, 3) })).toBe(2);
  expect(
    level({ 'more-less#1': record(4), 'more-less#2': record(4), 'more-less#3': record(4) }),
  ).toBe(3);
});
