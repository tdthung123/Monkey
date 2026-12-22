import { LESSONS, TOPICS } from './lessons';
import type { Lesson } from '../types';

/** 5 stands for five and six. */
export const AGES = [3, 4, 5] as const;
export type Age = (typeof AGES)[number];
export const isAge = (n: unknown): n is Age => AGES.includes(n as Age);
export const ageName = (age: Age) => (age === 5 ? '5–6 tuổi' : `${age} tuổi`);

// A rough guide for what to offer first; every lesson stays open to everyone.
const FROM_THREE = new Set(
  `numbers-1-5 big-small feed-monkey number-peekaboo colors-1 colors-2 shapes sort-colors
  color-balloons shape-peekaboo paint farm wild sea small birds fruits vegetables vehicles home
  body weather animal-peekaboo fruit-catch vehicle-balloons memory jigsaw shadows faces manners
  face-peekaboo face-balloons breathe
  fun-cook fun-dress fun-tower`.split(/\s+/),
);
const FROM_FIVE = new Set(
  `letters-5 letters-6 letter-case letter-in-word letter-trace add next-number number-dots
  patterns odd-one-out simon vanish maze order
  fun-music`.split(/\s+/),
);
export const ageOf = (lesson: Lesson): Age =>
  FROM_THREE.has(lesson.id) ? 3 : FROM_FIVE.has(lesson.id) ? 5 : 4;
export const listedIds = () => [...FROM_THREE, ...FROM_FIVE];

/** Higher levels are for older children: 1 at three, 2 at four, all from five. */
const levelsFor = (lesson: Lesson, age: Age | null) =>
  !age || age === 5 ? lesson.levels : Math.min(lesson.levels, age - 2);

/** One lesson of every topic, then the second of every topic, and so on: days are varied. */
const IN_TURN = (() => {
  const byTopic = TOPICS.map((topic) => LESSONS.filter((l) => l.topic === topic.id));
  const longest = Math.max(...byTopic.map((list) => list.length));
  return Array.from({ length: longest }, (_, i) => byTopic.flatMap((list) => list[i] ?? [])).flat();
})();

/** After a finished lesson: the next one of its topic, else of any; none when all is done. */
export function nextLesson(
  done: Lesson,
  age: Age | null,
  levelsDone: (l: Lesson) => number,
): Lesson | undefined {
  const open = suggestions(age, levelsDone).filter((l) => l !== done);
  return open.find((l) => l.topic === done.topic) ?? open[0];
}

/** What to play next, best first: unfinished lessons of this age, then younger, then older. */
export function suggestions(age: Age | null, levelsDone: (l: Lesson) => number): Lesson[] {
  const order = age
    ? AGES.toSorted(
        (a, b) => Number(a > age) - Number(b > age) || Math.abs(a - age) - Math.abs(b - age),
      ).flatMap((from) => IN_TURN.filter((l) => ageOf(l) === from))
    : IN_TURN;
  const next = order.filter((l) => levelsDone(l) < levelsFor(l, age));
  // What was left out only because of its higher levels comes after everything else.
  const later = order.filter((l) => !next.includes(l) && levelsDone(l) < l.levels);
  return [...next, ...later];
}
