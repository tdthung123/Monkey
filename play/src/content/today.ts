// The few things that stand out on the home page, other ones every day.
import { ageOf, type Age } from './ages';
import { DUO_GAMES } from './duo';
import { LESSONS } from './lessons';
import type { Lesson } from '../types';

/** Not a lesson but somewhere to go. */
export type Place = 'garden' | 'drawing' | 'journey' | { duo: string };
export interface Today {
  lesson: Lesson;
  game: Lesson;
  place: Place;
}

const PLACES = ['duo', 'garden', 'duo', 'drawing', 'duo', 'journey'] as const;

/** The same number for the same words, spread out well enough to choose by. */
function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}
const oneOf = <T>(day: string, items: readonly T[], id: (item: T) => string): T =>
  items.reduce((best, x) => (hash(day + id(x)) < hash(day + id(best)) ? x : best));

/**
 * `finished` tells what was done before today: what is finished today stays where it is, so the
 * page does not change under the fingers of the child.
 */
export function todayFor(day: string, age: Age | null, finished: (l: Lesson) => boolean): Today {
  const choose = (topics: (topic: string) => boolean) => {
    const all = LESSONS.filter((l) => topics(l.topic) && (!age || ageOf(l) === age));
    const open = all.filter((l) => !finished(l));
    return oneOf(day, open.length ? open : all, (l) => l.id);
  };
  const lesson = choose((t) => !['fun', 'thinking', 'vietnam'].includes(t));
  const game = choose((t) => ['fun', 'thinking'].includes(t));
  const place = PLACES[Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000) % PLACES.length];
  return {
    lesson,
    game,
    place: place === 'duo' ? { duo: oneOf(day, DUO_GAMES, (g) => g.id).id } : place,
  };
}
