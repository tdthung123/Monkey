// Small helpers to build the questions of the lessons.
import { shuffle } from '../engine/utils';
import type { ActionConfig, Activity, Lesson, OptionContent } from '../types';
import type { Word } from './vocab';

export const pick = <T>(items: readonly T[], n: number): T[] => shuffle(items).slice(0, n);
export const one = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];
export const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);
export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Pictures a child could rightly give the same name to never appear in one question. */
export const LOOKALIKES = [
  ['automobile', 'bus', 'fire-engine', 'ambulance'],
  ['airplane', 'helicopter'],
  ['bear', 'panda'],
  ['horse', 'zebra'],
  ['cow', 'water-buffalo'],
  ['dolphin', 'spouting-whale', 'shark'],
  ['tangerine', 'mango', 'lemon'],
  ['mouth', 'tongue', 'tooth'],
  ['cloud-with-rain', 'cloud-with-lightning'],
];
export const alike = (a: string, b: string) =>
  LOOKALIKES.some((g) => g.includes(a) && g.includes(b));

export const image = (id: string): OptionContent => ({ id, image_id: id });

export function choose(
  prompt: string,
  say: string,
  options: OptionContent[],
  correct: string,
  questionImage?: string,
): Activity {
  return {
    type: 'choose_correct',
    prompt,
    say,
    config: { options, correct: [correct], question_image_id: questionImage },
  };
}

export const find = (
  words: Word[],
  target: Word,
  size: number,
  prompt = `${capital(target[1])} ở đâu?`,
) => {
  const others = pick(
    words.filter((w) => w !== target && !alike(w[0], target[0])),
    size - 1,
  );
  return choose(
    prompt,
    prompt,
    shuffle([target, ...others]).map((w) => image(w[0])),
    target[0],
  );
};

export const explore = (
  cards: Array<OptionContent & { caption?: string; say: string }>,
): Activity => ({
  type: 'explore',
  prompt: 'Bé chạm vào từng hình để nghe nhé!',
  say: 'Bé chạm vào từng hình để nghe nhé!',
  config: { cards },
});

export const memory = (icons: string[]): Activity => ({
  type: 'memory_flip',
  prompt: 'Lật thẻ, tìm hai hình giống nhau!',
  say: 'Lật thẻ, tìm hai hình giống nhau!',
  config: { pairs: icons.map(image).map((o) => ({ id: o.id, image_id: o.id })) },
});

/** Meet six words, find four of them, then a memory game. */
export function wordLesson(
  id: string,
  title: string,
  icon: string,
  words: Word[],
  topic: Lesson['topic'] = 'world',
): Lesson {
  return {
    id,
    topic,
    title,
    icon,
    kind: 'lesson',
    levels: 1,
    build: () => {
      const met = pick(words, 6);
      return [
        explore(met.map(([i, name]) => ({ ...image(i), caption: name, say: `Đây là ${name}.` }))),
        ...pick(met, 4).map((w, i) => find(words, w, i < 2 ? 3 : 4)),
        memory(pick(met, 3).map((w) => w[0])),
      ];
    },
  };
}

export type Action = 'balloons' | 'peekaboo' | 'catch';
/** A game with moving pictures. `goal` grows a little and things go faster with the level. */
export const action = (
  type: Action,
  prompt: string,
  say: string,
  target: OptionContent,
  others: OptionContent[],
  level: number,
): Activity => {
  const config: ActionConfig = { target, others, goal: level + 2, speed: 0.8 + level * 0.2 };
  return { type, prompt, say, config };
};

/** Two rounds of a moving game about words with a picture. */
export const wordAction = (
  type: Action,
  words: readonly Word[],
  level: number,
  ask: (w: Word) => string,
) =>
  pick(words, 2).map((target) => {
    const others = pick(
      words.filter((w) => w !== target && !alike(w[0], target[0])),
      level + 1,
    );
    return action(
      type,
      ask(target),
      ask(target),
      image(target[0]),
      others.map((w) => image(w[0])),
      level,
    );
  });
export const whereIs = (w: Word) => `${capital(w[1])} ở đâu?`;

export const game = (
  topic: Lesson['topic'],
  id: string,
  title: string,
  icon: string,
  levels: number,
  build: Lesson['build'],
): Lesson => ({ id, topic, title, icon, kind: 'game', levels, build });
