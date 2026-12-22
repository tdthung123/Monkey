import type { Age } from './content/ages';
import type { LevelRecord, Progress } from './store';
import { levelKey } from './store';
import type { Lesson } from './types';

/** Fewer than half right at once: this level was hard. */
const HARD = 0.5;
const EASY = 0.9;
const rightAtOnce = (r?: LevelRecord) =>
  r && r.questions >= 1 && r.times > 0 ? r.firstTry / r.questions : null;

export const wasHard = (r?: LevelRecord) => {
  const share = rightAtOnce(r);
  return share !== null && r!.questions >= 2 && share < HARD;
};

/** How fast things move: by age, and by how it went last time. */
export function paceFor(age: Age | null, last?: LevelRecord): number {
  const base = age === 3 ? 0.75 : age === 5 ? 1.05 : 0.9;
  const share = rightAtOnce(last);
  if (share === null) return base;
  return share < HARD ? base * 0.85 : share >= EASY && last!.times > 1 ? base * 1.1 : base;
}

/** The level to offer: one that was hard once more, else the first one not played yet. */
export function levelFor(lesson: Lesson, p: Pick<Progress, 'done'>): number {
  let next = 0;
  for (let level = 1; level <= lesson.levels; level++) {
    const record = p.done[levelKey(lesson.id, level)];
    if (!record) {
      next = level;
      break;
    }
    // After three goes, let the child move on.
    if (wasHard(record) && record.times < 3) return level;
  }
  return next || lesson.levels;
}
