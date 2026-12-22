import { COLORS, SHAPES } from '../art';
import { shuffle } from '../engine/utils';
import type { ActionConfig, Activity, Lesson, OptionContent, Topic } from '../types';
import { DOT_PICTURES, makeMaze, PAINT_PICTURES } from './puzzles';
import {
  BIRDS,
  BODY,
  EMOTIONS,
  FARM,
  FRUITS,
  HOME,
  JOBS,
  LETTERS,
  MEALS,
  SEA,
  SMALL,
  STORY,
  VEGETABLES,
  VEHICLES,
  WEATHER,
  WILD,
  type Word,
} from './vocab';

export const TOPICS: Topic[] = [
  { id: 'letters', name: 'Chữ cái', icon: 'input-latin-letters', color: 'bg-sky' },
  { id: 'math', name: 'Số và đếm', icon: 'input-numbers', color: 'bg-mint' },
  { id: 'shapes', name: 'Màu và hình', icon: 'artist-palette', color: 'bg-sun' },
  { id: 'world', name: 'Quanh bé', icon: 'globe-showing-asia-australia', color: 'bg-peach' },
  { id: 'thinking', name: 'Trò chơi', icon: 'puzzle-piece', color: 'bg-lavender' },
  { id: 'emotions', name: 'Cảm xúc', icon: 'smiling-face-with-smiling-eyes', color: 'bg-rose' },
];

// --- helpers -----------------------------------------------------------------------------

const pick = <T>(items: readonly T[], n: number): T[] => shuffle(items).slice(0, n);
const one = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Pictures a child could rightly give the same name to never appear in one question. */
const LOOKALIKES = [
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
const alike = (a: string, b: string) => LOOKALIKES.some((g) => g.includes(a) && g.includes(b));

const image = (id: string): OptionContent => ({ id, image_id: id });

function choose(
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

const find = (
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

const explore = (cards: Array<OptionContent & { caption?: string; say: string }>): Activity => ({
  type: 'explore',
  prompt: 'Bé chạm vào từng hình để nghe nhé!',
  say: 'Bé chạm vào từng hình để nghe nhé!',
  config: { cards },
});

const memory = (icons: string[]): Activity => ({
  type: 'memory_flip',
  prompt: 'Lật thẻ, tìm hai hình giống nhau!',
  say: 'Lật thẻ, tìm hai hình giống nhau!',
  config: { pairs: icons.map(image).map((o) => ({ id: o.id, image_id: o.id })) },
});

/** Meet six words, find four of them, then a memory game. */
function wordLesson(id: string, title: string, icon: string, words: Word[]): Lesson {
  return {
    id,
    topic: 'world',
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

type Action = 'balloons' | 'peekaboo' | 'catch';
/** A game with moving pictures. `goal` grows a little and things go faster with the level. */
const action = (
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
const wordAction = (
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
const whereIs = (w: Word) => `${capital(w[1])} ở đâu?`;

const game = (
  topic: Lesson['topic'],
  id: string,
  title: string,
  icon: string,
  levels: number,
  build: Lesson['build'],
): Lesson => ({ id, topic, title, icon, kind: 'game', levels, build });

// --- letters -----------------------------------------------------------------------------

type Letter = (typeof LETTERS)[number];
const letterCard = ([letter]: Letter) => ({ id: letter, text: letter });
const findLetter = ([, sound]: Letter) => `Bé tìm chữ ${sound} nhé!`;

const matchLetters = (letters: Letter[]): Activity => ({
  type: 'drag_match',
  prompt: 'Nối chữ với hình có chữ đó!',
  say: 'Nối chữ với hình có chữ đó!',
  config: {
    pairs: letters.map(([letter, , word, , icon]) => ({
      id: letter,
      left: { text: letter },
      right: { image_id: icon, text: word },
    })),
  },
});

/** The words of the pairs may not contain each other's letter, or two answers would be right. */
function distinctLetters(pool: readonly Letter[], n: number): Letter[] {
  const base = (word: string) =>
    // Remove tone marks only: á -> a, ấ -> â, ử -> ư.
    word
      .normalize('NFD')
      .replace(/[\u0300\u0301\u0303\u0309\u0323]/g, '')
      .normalize('NFC');
  const clash = (a: Letter, b: Letter) => base(a[2]).includes(b[0]) || base(b[2]).includes(a[0]);
  let chosen: Letter[] = [];
  // Some first picks leave no room for the rest: draw again.
  for (let i = 0; i < 50 && chosen.length < n; i++) {
    chosen = shuffle(pool)
      .reduce<Letter[]>((ok, l) => (ok.some((o) => clash(o, l)) ? ok : [...ok, l]), [])
      .slice(0, n);
  }
  return chosen;
}

const letterLessons: Lesson[] = [0, 5, 10, 15, 20, 25].map((start) => {
  const group = LETTERS.slice(start, start + 5);
  return {
    id: `letters-${start / 5 + 1}`,
    topic: 'letters',
    title: group.map((l) => l[0]).join(' '),
    icon: group[0][4],
    kind: 'lesson',
    levels: 1,
    build: () => [
      explore(
        group.map(([letter, sound, word, spoken, icon]) => ({
          id: letter,
          text: letter,
          image_id: icon,
          caption: word,
          say: `Đây là chữ ${sound}, trong ${spoken}.`,
        })),
      ),
      ...pick(group, 4).map((target, i) =>
        choose(
          'Bé nghe rồi tìm chữ nhé!',
          findLetter(target),
          shuffle([
            target,
            ...pick(
              group.filter((l) => l !== target),
              i < 2 ? 1 : 2,
            ),
          ]).map(letterCard),
          target[0],
        ),
      ),
      matchLetters(distinctLetters(group, 3)),
    ],
  };
});

const letterGames: Lesson[] = [
  {
    id: 'letter-hunt',
    topic: 'letters',
    title: 'Tìm chữ',
    icon: 'magnifying-glass-tilted-left',
    kind: 'game',
    levels: 3,
    build: (level) =>
      pick(LETTERS, 6).map((target) =>
        choose(
          'Bé nghe rồi tìm chữ nhé!',
          findLetter(target),
          shuffle([
            target,
            ...pick(
              LETTERS.filter((l) => l !== target),
              level,
            ),
          ]).map(letterCard),
          target[0],
        ),
      ),
  },
  {
    id: 'letter-case',
    topic: 'letters',
    title: 'Chữ hoa, chữ thường',
    icon: 'input-latin-uppercase',
    kind: 'game',
    levels: 2,
    build: (level) =>
      [0, 1, 2].map(() => ({
        type: 'drag_match',
        prompt: 'Nối chữ hoa với chữ thường!',
        say: 'Nối chữ hoa với chữ thường!',
        config: {
          pairs: pick(LETTERS, level + 2).map(([l]) => ({
            id: l,
            left: { text: l.toUpperCase() },
            right: { text: l },
          })),
        },
      })),
  },
  {
    id: 'letter-picture',
    topic: 'letters',
    title: 'Nối chữ với hình',
    icon: 'link',
    kind: 'game',
    levels: 2,
    build: (level) => [0, 1, 2].map(() => matchLetters(distinctLetters(LETTERS, level + 2))),
  },
];

const letterAction = (type: Action, level: number) =>
  pick(LETTERS, 2).map((target) =>
    action(
      type,
      'Bé nghe rồi tìm chữ nhé!',
      findLetter(target),
      letterCard(target),
      pick(
        LETTERS.filter((l) => l !== target),
        level + 1,
      ).map(letterCard),
      level,
    ),
  );

/** Simple strokes first, letters with hats and tails later. */
const TRACE_LETTERS = ['iloctu', 'aedhnmxvs', 'ăâbđêgkôơpqrưy'];

letterGames.push(
  game('letters', 'letter-trace', 'Tô chữ', 'crayon', 3, (level) =>
    pick([...TRACE_LETTERS[level - 1]], 3).map((letter) => {
      const [, sound] = LETTERS.find((l) => l[0] === letter)!;
      const prompt = `Bé tô chữ ${sound} nhé!`;
      return { type: 'trace', prompt, say: prompt, config: { text: letter } };
    }),
  ),
  game('letters', 'letter-balloons', 'Bóng bay chữ cái', 'balloon', 3, (level) =>
    letterAction('balloons', level),
  ),
  game('letters', 'letter-peekaboo', 'Ú òa chữ cái', 'see-no-evil-monkey', 2, (level) =>
    letterAction('peekaboo', level),
  ),
  game('letters', 'letter-in-word', 'Hình nào có chữ', 'framed-picture', 2, (level) =>
    range(1, 5).map(() => {
      const [target, ...others] = distinctLetters(LETTERS, level + 2);
      const prompt = `Hình nào có chữ ${target[1]}?`;
      return choose(
        prompt,
        prompt,
        shuffle([target, ...others]).map(([, , word, , icon]) => ({
          id: icon,
          image_id: icon,
          text: word,
        })),
        target[4],
      );
    }),
  ),
);

// --- numbers -----------------------------------------------------------------------------

const COUNTABLE = [
  'red-apple',
  'duck',
  'balloon',
  'tropical-fish',
  'star',
  'strawberry',
  'butterfly',
  'cupcake',
];
export const NUMBER_WORDS = [
  'không',
  'một',
  'hai',
  'ba',
  'bốn',
  'năm',
  'sáu',
  'bảy',
  'tám',
  'chín',
  'mười',
];

const numberCard = (n: number) => ({ id: `n${n}`, text: String(n) });
/** Other numbers close to n, within [min, max]. */
const near = (n: number, howMany: number, min: number, max: number) =>
  range(min, max)
    .filter((x) => x !== n)
    .sort((a, b) => Math.abs(a - n) - Math.abs(b - n) || Math.random() - 0.5)
    .slice(0, howMany);

const count = (n: number, max: number): Activity => ({
  type: 'counting',
  prompt: 'Có bao nhiêu? Bé đếm nhé!',
  say: 'Có bao nhiêu? Bé đếm nhé!',
  config: {
    object_image_id: one(COUNTABLE),
    count: n,
    options: [n, ...near(n, 2, 1, max)].sort((a, b) => a - b),
  },
});

const numberLesson = (
  id: string,
  title: string,
  icon: string,
  from: number,
  to: number,
): Lesson => ({
  id,
  topic: 'math',
  title,
  icon,
  kind: 'lesson',
  levels: 1,
  build: () => {
    const objects = pick(COUNTABLE, to - from + 1);
    return [
      explore(
        range(from, to).map((n, i) => ({
          id: `n${n}`,
          text: String(n),
          image_id: `count:${n}:${objects[i]}`,
          say: `Đây là số ${NUMBER_WORDS[n]}.`,
        })),
      ),
      ...pick(range(from, to), 2).map((n) =>
        choose(
          'Bé nghe rồi tìm số nhé!',
          `Số ${NUMBER_WORDS[n]} ở đâu?`,
          shuffle([n, ...near(n, 2, from, to)]).map(numberCard),
          `n${n}`,
        ),
      ),
      ...pick(range(from, to), 3).map((n) => count(n, to)),
    ];
  },
});

const mathLessons: Lesson[] = [
  numberLesson('numbers-1-5', 'Số 1 đến 5', 'keycap-1', 1, 5),
  numberLesson('numbers-6-10', 'Số 6 đến 10', 'keycap-6', 6, 10),
  {
    id: 'big-small',
    topic: 'math',
    title: 'To và nhỏ',
    icon: 'elephant',
    kind: 'lesson',
    levels: 1,
    build: () =>
      pick([...FARM, ...FRUITS], 6).map(([icon], i) => {
        const big = i % 2 === 0;
        const prompt = big ? 'Hình nào to hơn?' : 'Hình nào nhỏ hơn?';
        return choose(
          prompt,
          prompt,
          shuffle([
            { id: 'big', image_id: icon },
            { id: 'small', image_id: `scale:0.45:${icon}` },
          ]),
          big ? 'big' : 'small',
        );
      }),
  },
  {
    id: 'more-less',
    topic: 'math',
    title: 'Nhiều hơn, ít hơn',
    icon: 'balance-scale',
    kind: 'game',
    levels: 3,
    build: (level) =>
      range(1, 6).map((i) => {
        const more = i % 2 === 1;
        const gap = 4 - level;
        const low = one(range(1, 9 - gap));
        const icon = one(COUNTABLE);
        const prompt = more ? 'Bên nào nhiều hơn?' : 'Bên nào ít hơn?';
        return choose(
          prompt,
          prompt,
          shuffle([
            { id: 'low', image_id: `count:${low}:${icon}` },
            { id: 'high', image_id: `count:${low + gap}:${icon}` },
          ]),
          more ? 'high' : 'low',
        );
      }),
  },
  {
    id: 'number-match',
    topic: 'math',
    title: 'Nối số với hình',
    icon: 'link',
    kind: 'game',
    levels: 3,
    build: (level) =>
      [0, 1, 2].map(() => ({
        type: 'drag_match',
        prompt: 'Nối số với số lượng đúng!',
        say: 'Nối số với số lượng đúng!',
        config: {
          pairs: pick(range(1, level === 1 ? 5 : 10), level === 3 ? 4 : 3).map((n) => ({
            id: `n${n}`,
            left: { text: String(n) },
            right: { image_id: `count:${n}:${one(COUNTABLE)}` },
          })),
        },
      })),
  },
  {
    id: 'next-number',
    topic: 'math',
    title: 'Số tiếp theo',
    icon: 'locomotive',
    kind: 'game',
    levels: 2,
    build: (level) => {
      const max = level === 1 ? 5 : 10;
      return pick(range(1, max - 1), 4).map((n) => {
        const prompt = `Sau số ${NUMBER_WORDS[n]} là số mấy?`;
        return choose(
          prompt,
          prompt,
          shuffle([n + 1, ...near(n + 1, 2, 1, max).filter((x) => x !== n), n].slice(0, 3)).map(
            numberCard,
          ),
          `n${n + 1}`,
        );
      });
    },
  },
  {
    id: 'add',
    topic: 'math',
    title: 'Gộp lại là mấy',
    icon: 'plus',
    kind: 'game',
    levels: 2,
    build: (level) => {
      const max = level === 1 ? 5 : 10;
      return range(1, 5).map(() => {
        const a = one(range(1, level === 1 ? 3 : 5));
        const b = one(range(1, Math.min(max - a, level === 1 ? 2 : 5)));
        const icon = one(COUNTABLE);
        return choose(
          'Gộp lại tất cả là mấy?',
          'Gộp lại tất cả là mấy?',
          shuffle([a + b, ...near(a + b, 2, 1, max)]).map(numberCard),
          `n${a + b}`,
          `row:count:${a}:${icon},plus,count:${b}:${icon}`,
        );
      });
    },
  },
];

const numberAction = (type: Action, level: number) => {
  const max = level === 1 ? 5 : 10;
  return pick(range(1, max), 2).map((n) =>
    action(
      type,
      'Bé nghe rồi tìm số nhé!',
      `Số ${NUMBER_WORDS[n]} ở đâu?`,
      numberCard(n),
      pick(
        range(1, max).filter((x) => x !== n),
        level + 1,
      ).map(numberCard),
      level,
    ),
  );
};

mathLessons.push(
  game('math', 'feed-monkey', 'Cho khỉ ăn', 'banana', 3, (level) => {
    const [from, to] = [
      [1, 4],
      [3, 7],
      [6, 10],
    ][level - 1];
    return pick(range(from, to), 3).map((n) => {
      const prompt = `Bạn khỉ muốn ăn ${NUMBER_WORDS[n]} quả chuối!`;
      return {
        type: 'feed',
        prompt,
        say: prompt,
        config: { food: 'banana', count: n, available: Math.min(12, n + 3) },
      };
    });
  }),
  game('math', 'number-trace', 'Tô số', 'pencil', 2, (level) =>
    pick(level === 1 ? range(1, 5) : range(6, 10), 3).map((n) => {
      const prompt = `Bé tô số ${NUMBER_WORDS[n]} nhé!`;
      return { type: 'trace', prompt, say: prompt, config: { text: String(n) } };
    }),
  ),
  game('math', 'number-dots', 'Nối điểm thành hình', 'star', 3, (level) =>
    pick(DOT_PICTURES[level - 1], 2).map((points) => ({
      type: 'dots',
      prompt: 'Chạm các số theo thứ tự nhé!',
      say: 'Chạm các số theo thứ tự nhé!',
      config: { points, color: COLORS[one(['red', 'yellow', 'blue', 'green', 'orange'])].hex },
    })),
  ),
  game('math', 'number-balloons', 'Bóng bay số', 'balloon', 3, (level) =>
    numberAction('balloons', level),
  ),
  game('math', 'number-peekaboo', 'Ú òa con số', 'hatching-chick', 2, (level) =>
    numberAction('peekaboo', level),
  ),
);

// --- colours and shapes ------------------------------------------------------------------

const colorIds = Object.keys(COLORS);
const shapeIds = Object.keys(SHAPES);
const LIVELY = ['red', 'yellow', 'blue', 'green', 'orange', 'purple'];
const dot = (color: string) => ({ id: color, image_id: `shape:circle:${color}` });

/** Neighbouring hues are easy to mix up on a phone screen: not in one question. */
const HUES = [
  ['red', 'orange', 'pink', 'brown'],
  ['orange', 'yellow'],
  ['blue', 'purple'],
];
const otherColors = (color: string, n: number) =>
  pick(
    colorIds.filter((c) => c !== color && !HUES.some((h) => h.includes(c) && h.includes(color))),
    n,
  );

const shapeLessons: Lesson[] = [
  ...[LIVELY.slice(0, 5), colorIds.slice(5)].map((group, g): Lesson => ({
    id: `colors-${g + 1}`,
    topic: 'shapes',
    title: g === 0 ? 'Màu sắc 1' : 'Màu sắc 2',
    icon: g === 0 ? 'crayon' : 'rainbow',
    kind: 'lesson',
    levels: 1,
    build: () => [
      explore(
        group.map((c) => ({
          ...dot(c),
          caption: `màu ${COLORS[c].name}`,
          say: `Đây là màu ${COLORS[c].name}.`,
        })),
      ),
      ...shuffle(group).map((c) => {
        const prompt = `Màu ${COLORS[c].name} ở đâu?`;
        return choose(prompt, prompt, shuffle([c, ...otherColors(c, 2)]).map(dot), c);
      }),
    ],
  })),
  {
    id: 'shapes',
    topic: 'shapes',
    title: 'Các hình',
    icon: 'red-triangle',
    kind: 'lesson',
    levels: 1,
    build: () => [
      explore(
        shapeIds.map((s, i) => ({
          id: s,
          image_id: `shape:${s}:${LIVELY[i % LIVELY.length]}`,
          caption: SHAPES[s].name,
          say: `Đây là ${SHAPES[s].name}.`,
        })),
      ),
      ...pick(shapeIds, 5).map((s) => {
        const prompt = `${capital(SHAPES[s].name)} ở đâu?`;
        const others = pick(
          shapeIds.filter((x) => x !== s),
          2,
        );
        const color = one(LIVELY);
        return choose(
          prompt,
          prompt,
          shuffle([s, ...others]).map((x) => ({ id: x, image_id: `shape:${x}:${color}` })),
          s,
        );
      }),
    ],
  },
  {
    id: 'sort-colors',
    topic: 'shapes',
    title: 'Xếp theo màu',
    icon: 'basket',
    kind: 'game',
    levels: 2,
    build: (level) =>
      [0, 1].map(() => {
        const colors = pick(['red', 'yellow', 'blue', 'green'], level + 1);
        return {
          type: 'sorting',
          prompt: 'Xếp hình vào đúng màu!',
          say: 'Xếp hình vào đúng màu!',
          config: {
            groups: colors.map((c) => ({ id: `g-${c}`, image_id: `shape:circle:${c}` })),
            items: colors.flatMap((c) =>
              pick(['square', 'triangle', 'star', 'heart'], level === 1 ? 3 : 2).map((s) => ({
                id: `${s}-${c}`,
                image_id: `shape:${s}:${c}`,
                group: `g-${c}`,
              })),
            ),
          },
        };
      }),
  },
  {
    id: 'sort-shapes',
    topic: 'shapes',
    title: 'Xếp theo hình',
    icon: 'card-index-dividers',
    kind: 'game',
    levels: 2,
    build: (level) =>
      [0, 1].map(() => {
        const shapes = pick(['circle', 'square', 'triangle', 'star'], level + 1);
        return {
          type: 'sorting',
          prompt: 'Xếp các hình giống nhau vào một chỗ!',
          say: 'Xếp các hình giống nhau vào một chỗ!',
          config: {
            groups: shapes.map((s) => ({ id: `g-${s}`, image_id: `shape:${s}:black` })),
            items: shapes.flatMap((s) =>
              pick(LIVELY, level === 1 ? 3 : 2).map((c) => ({
                id: `${s}-${c}`,
                image_id: `shape:${s}:${c}`,
                group: `g-${s}`,
              })),
            ),
          },
        };
      }),
  },
];

const whereColor = (c: string) => `Màu ${COLORS[c].name} ở đâu?`;
const whereShape = (s: string) => `${capital(SHAPES[s].name)} ở đâu?`;

shapeLessons.push(
  game('shapes', 'color-balloons', 'Bóng bay màu sắc', 'balloon', 3, (level) =>
    pick(LIVELY, 2).map((c) =>
      action(
        'balloons',
        whereColor(c),
        whereColor(c),
        dot(c),
        otherColors(c, level + 1).map(dot),
        level,
      ),
    ),
  ),
  game('shapes', 'shape-peekaboo', 'Ú òa hình', 'ghost', 3, (level) =>
    pick(shapeIds, 2).map((s) => {
      const color = one(LIVELY);
      const card = (x: string) => ({ id: x, image_id: `shape:${x}:${color}` });
      const others = pick(
        shapeIds.filter((x) => x !== s),
        level + 1,
      );
      return action('peekaboo', whereShape(s), whereShape(s), card(s), others.map(card), level);
    }),
  ),
  game('shapes', 'paint', 'Tô màu giống mẫu', 'paintbrush', 3, (level) =>
    pick(PAINT_PICTURES, 2).map((parts) => {
      const palette = pick(['red', 'yellow', 'blue', 'green', 'pink', 'orange'], level + 1);
      // Every colour of the box is used at least once.
      const colors = shuffle(parts.map((_, i) => palette[i % palette.length]));
      return {
        type: 'paint',
        prompt: 'Tô màu giống hình mẫu nhé!',
        say: 'Tô màu giống hình mẫu nhé!',
        config: { palette, regions: parts.map((d, i) => ({ id: `r${i}`, d, color: colors[i] })) },
      };
    }),
  ),
  game('shapes', 'shape-memory', 'Lật thẻ hình', 'joker', 3, (level) => [
    memory(
      pick(
        shapeIds.flatMap((s) => ['red', 'blue', 'green', 'yellow'].map((c) => `shape:${s}:${c}`)),
        [3, 4, 6][level - 1],
      ),
    ),
  ]),
  game('shapes', 'shape-patterns', 'Dây hình đẹp', 'prayer-beads', 2, (level) =>
    range(1, 5).map(() => {
      const [a, b] = pick(shapeIds, 2).map((s, i) => `shape:${s}:${['red', 'blue'][i]}`);
      const c = `shape:${one(shapeIds)}:yellow`;
      return nextInPattern(level, [a, b, c]);
    }),
  ),
);

// --- the world ---------------------------------------------------------------------------

const sortLesson = (
  id: string,
  title: string,
  icon: string,
  prompt: string,
  groups: Array<{ id: string; label: string; items: string[] }>,
): Lesson => ({
  id,
  topic: 'world',
  title,
  icon,
  kind: 'game',
  levels: 1,
  build: () =>
    [0, 1].map(() => ({
      type: 'sorting',
      prompt,
      say: prompt,
      config: {
        groups: groups.map((g) => ({ id: g.id, label: g.label })),
        items: groups.flatMap((g) =>
          pick(g.items, groups.length > 2 ? 2 : 3).map((i) => ({ ...image(i), group: g.id })),
        ),
      },
    })),
});

const icons = (words: readonly Word[]) => words.map((w) => w[0]);

const worldLessons: Lesson[] = [
  wordLesson('farm', 'Con vật nuôi', 'chicken', FARM),
  wordLesson('wild', 'Con vật trong rừng', 'lion', WILD),
  wordLesson('sea', 'Con vật dưới biển', 'octopus', SEA),
  wordLesson('small', 'Con vật bé nhỏ', 'lady-beetle', SMALL),
  wordLesson('birds', 'Các loài chim', 'parrot', BIRDS),
  wordLesson('story', 'Bạn trong truyện', 't-rex', STORY),
  wordLesson('fruits', 'Trái cây', 'watermelon', FRUITS),
  wordLesson('vegetables', 'Rau củ', 'carrot', VEGETABLES),
  wordLesson('vehicles', 'Xe cộ', 'bus', VEHICLES),
  wordLesson('home', 'Đồ vật trong nhà', 'chair', HOME),
  wordLesson('body', 'Cơ thể của bé', 'raised-hand', BODY),
  wordLesson('weather', 'Thời tiết', 'sun-behind-rain-cloud', WEATHER),
  {
    id: 'jobs',
    topic: 'world',
    title: 'Nghề nghiệp',
    icon: 'man-cook',
    kind: 'lesson',
    levels: 1,
    build: () => {
      const people = JOBS.map(([icon, name]): Word => [icon, name]);
      const met = pick(JOBS, 6);
      return [
        explore(met.map(([i, name]) => ({ ...image(i), caption: name, say: `Đây là ${name}.` }))),
        ...pick(met, 3).map((job) =>
          find(
            people,
            people.find((p) => p[0] === job[0])!,
            3,
          ),
        ),
        {
          type: 'drag_match',
          prompt: 'Ai dùng đồ vật nào? Bé nối nhé!',
          say: 'Ai dùng đồ vật nào? Bé nối nhé!',
          config: {
            pairs: pick(met, 3).map(([icon, , tool]) => ({
              id: icon,
              left: { image_id: icon },
              right: { image_id: tool },
            })),
          },
        },
      ];
    },
  },
  sortLesson('land-water', 'Trên cạn, dưới nước', 'dolphin', 'Con vật sống ở đâu? Bé xếp nhé!', [
    { id: 'land', label: 'Trên cạn', items: icons([...FARM, ...WILD]).filter((i) => i !== 'duck') },
    { id: 'water', label: 'Dưới nước', items: icons(SEA).filter((i) => i !== 'seal') },
  ]),
  sortLesson('road-sky-water', 'Xe đi ở đâu', 'sailboat', 'Xe nào đi ở đâu? Bé xếp nhé!', [
    { id: 'road', label: 'Trên đường', items: ['automobile', 'bus', 'bicycle', 'motor-scooter'] },
    { id: 'sky', label: 'Trên trời', items: ['airplane', 'helicopter', 'rocket'] },
    { id: 'water', label: 'Trên nước', items: ['sailboat', 'ferry', 'canoe'] },
  ]),
];

worldLessons.push(
  game('world', 'animal-peekaboo', 'Ú òa con vật', 'tiger', 3, (level) =>
    wordAction('peekaboo', one([FARM, WILD, SMALL, BIRDS]), level, whereIs),
  ),
  game('world', 'fruit-catch', 'Hứng trái cây', 'basket', 3, (level) =>
    wordAction('catch', FRUITS, level, (w) => `Bé hứng ${w[1]} vào giỏ nhé!`),
  ),
  game('world', 'vehicle-balloons', 'Bóng bay xe cộ', 'balloon', 2, (level) =>
    wordAction('balloons', VEHICLES, level, whereIs),
  ),
  game('world', 'story-peekaboo', 'Ú òa cổ tích', 'castle', 2, (level) =>
    wordAction('peekaboo', STORY, level, whereIs),
  ),
  game('world', 'meals', 'Bạn nào ăn gì', 'honey-pot', 2, (level) =>
    [0, 1].map(() => ({
      type: 'drag_match',
      prompt: 'Bạn nào thích ăn gì? Bé nối nhé!',
      say: 'Bạn nào thích ăn gì? Bé nối nhé!',
      config: {
        pairs: pick(MEALS, level + 2).map(([animal, food]) => ({
          id: animal,
          left: { image_id: animal },
          right: { image_id: food },
        })),
      },
    })),
  ),
);

// --- thinking games ----------------------------------------------------------------------

const PICTURES: Array<{ backdrop: string; pool: [string[], string[], string[]] }> = [
  {
    backdrop: 'farm',
    pool: [
      ['sun-with-face', 'cloud', 'rainbow', 'balloon', 'kite', 'butterfly'],
      ['house-with-garden', 'deciduous-tree', 'horse', 'cow', 'tractor', 'goat'],
      ['chicken', 'pig', 'tulip', 'rabbit', 'sunflower', 'duck'],
    ],
  },
  {
    backdrop: 'sea',
    pool: [
      ['sailboat', 'sun', 'cloud', 'ferry', 'airplane', 'helicopter'],
      ['tropical-fish', 'dolphin', 'octopus', 'shark', 'jellyfish', 'turtle'],
      ['crab', 'shrimp', 'spiral-shell', 'coral', 'snail', 'lobster'],
    ],
  },
  {
    backdrop: 'town',
    pool: [
      ['house', 'school', 'hospital', 'castle', 'ferris-wheel', 'convenience-store'],
      ['deciduous-tree', 'dog', 'cat', 'fountain', 'bicycle', 'sunflower'],
      ['bus', 'automobile', 'ambulance', 'fire-engine', 'motor-scooter', 'police-car'],
    ],
  },
];
const picture = () => {
  const { backdrop, pool } = one(PICTURES);
  return { backdrop, pool, places: pool.flatMap((row) => pick(row, 3)) };
};
const gridId = (backdrop: string, places: string[]) => `grid:${backdrop}:${places.join(',')}`;

function spotDifference(howMany: number): Activity {
  const { backdrop, pool, places } = picture();
  const changed = [...places];
  const spots = pick(range(0, 8), howMany);
  spots.forEach((spot, i) => {
    // Sometimes the picture is gone, sometimes it is another one.
    changed[spot] =
      i % 2 === 0
        ? one(pool[Math.floor(spot / 3)].filter((p) => !places.includes(p) && !changed.includes(p)))
        : '';
  });
  const prompt = `Tìm ${NUMBER_WORDS[howMany]} chỗ khác nhau!`;
  return {
    type: 'spot_difference',
    prompt,
    say: prompt,
    config: {
      image_a_id: gridId(backdrop, places),
      image_b_id: gridId(backdrop, changed),
      differences: spots.map((s) => ({
        id: `d${s}`,
        x: ((s % 3) + 0.5) / 3,
        y: (Math.floor(s / 3) + 0.5) / 3,
        r: 0.165,
      })),
    },
  };
}

const PATTERNS: string[][] = [
  ['ABABA', 'BABAB'],
  ['ABCAB', 'BCABC'],
  ['AABAA', 'ABBAB'],
];
/** What follows each pattern above. */
const PATTERN_NEXT: Record<string, string> = {
  ABABA: 'B',
  BABAB: 'A',
  ABCAB: 'C',
  BCABC: 'A',
  AABAA: 'B',
  ABBAB: 'B',
};

function nextInPattern(level: number, [a, b, c]: string[]): Activity {
  const pattern = one(PATTERNS[level - 1]);
  const of: Record<string, string> = { A: a, B: b, C: c };
  return choose(
    'Tiếp theo là hình nào?',
    'Tiếp theo là hình nào?',
    shuffle(level === 2 ? [a, b, c] : [a, b]).map(image),
    of[PATTERN_NEXT[pattern]],
    `row:${[...pattern].map((k) => of[k]).join(',')},?`,
  );
}

const KINDS = [
  icons([...FARM, ...WILD]),
  icons(FRUITS),
  icons(VEHICLES),
  ['t-shirt', 'jeans', 'socks', 'dress', 'gloves', 'scarf'],
  ['chair', 'bed', 'television', 'spoon', 'broom', 'key'],
];

const thinkingGames: Lesson[] = [
  {
    id: 'memory',
    topic: 'thinking',
    title: 'Lật thẻ',
    icon: 'joker',
    kind: 'game',
    levels: 3,
    build: (level) => [memory(pick(icons([...FARM, ...WILD, ...FRUITS]), [3, 4, 6][level - 1]))],
  },
  {
    id: 'jigsaw',
    topic: 'thinking',
    title: 'Ghép hình',
    icon: 'puzzle-piece',
    kind: 'game',
    levels: 3,
    build: (level) => {
      const { backdrop, places } = picture();
      const [rows, cols] = [
        [2, 2],
        [2, 3],
        [3, 3],
      ][level - 1];
      return [
        {
          type: 'jigsaw',
          prompt: 'Ghép các mảnh thành bức tranh!',
          say: 'Ghép các mảnh thành bức tranh!',
          config: { image_id: gridId(backdrop, places), rows, cols },
        },
      ];
    },
  },
  {
    id: 'spot',
    topic: 'thinking',
    title: 'Tìm điểm khác',
    icon: 'eyes',
    kind: 'game',
    levels: 3,
    build: (level) => [spotDifference(level + 1), spotDifference(level + 1)],
  },
  {
    id: 'shadows',
    topic: 'thinking',
    title: 'Bóng của ai',
    icon: 'bust-in-silhouette',
    kind: 'game',
    levels: 2,
    build: (level) =>
      pick([...FARM, ...WILD, ...SMALL], 5).map((target, _, all) => {
        const others = pick(
          [...FARM, ...WILD, ...SMALL].filter((w) => !all.includes(w) && !alike(w[0], target[0])),
          level + 1,
        );
        return choose(
          'Đâu là bóng của bạn này?',
          'Đâu là bóng của bạn này?',
          shuffle([target, ...others]).map(([i]) => ({ id: i, image_id: `shadow:${i}` })),
          target[0],
          target[0],
        );
      }),
  },
  {
    id: 'patterns',
    topic: 'thinking',
    title: 'Hình tiếp theo',
    icon: 'train',
    kind: 'game',
    levels: 3,
    build: (level) =>
      range(1, 5).map(() => {
        return nextInPattern(level, pick(icons([...FRUITS, ...SMALL]), 3));
      }),
  },
  {
    id: 'odd-one-out',
    topic: 'thinking',
    title: 'Hình nào khác loại',
    icon: 'red-question-mark',
    kind: 'game',
    levels: 1,
    build: () =>
      range(1, 5).map(() => {
        const [same, other] = pick(KINDS, 2);
        const odd = one(other);
        return choose(
          'Hình nào khác loại với các hình kia?',
          'Hình nào khác loại với các hình kia?',
          shuffle([...pick(same, 3), odd]).map(image),
          odd,
        );
      }),
  },
];

const HEROES = [
  ...MEALS,
  ['man-astronaut', 'rocket'],
  ['princess', 'castle'],
  ['t-rex', 'nest-with-eggs'],
  ['racing-car', 'chequered-flag'],
] as const;
const FRIENDS = icons([...FARM, ...WILD, ...SEA, ...SMALL, ...BIRDS, ...STORY]);

thinkingGames.push(
  game('thinking', 'maze', 'Mê cung', 'racing-car', 4, (level) =>
    pick(HEROES, 2).map(([hero, goal]) => ({
      type: 'maze',
      prompt: 'Đưa bạn đi tới đích nhé!',
      say: 'Đưa bạn đi tới đích nhé!',
      config: { size: level + 2, open: makeMaze(level + 2), hero, goal },
    })),
  ),
  game('thinking', 'simon', 'Nhớ thứ tự', 'musical-notes', 3, (level) => [
    {
      type: 'simon',
      prompt: 'Nhìn kỹ rồi làm theo nhé!',
      say: 'Nhìn kỹ rồi làm theo nhé!',
      config: { image_ids: pick(FRIENDS, 4), length: level + 2 },
    },
  ]),
  game('thinking', 'vanish', 'Ai trốn mất rồi', 'magic-wand', 3, (level) =>
    range(1, 3).map(() => {
      const all = pick(FRIENDS, level + 5);
      const shown = all.slice(0, level + 2);
      const missing = one(shown);
      return {
        type: 'vanish',
        prompt: 'Nhớ kỹ nhé! Bạn nào sẽ trốn mất?',
        say: 'Nhớ kỹ nhé! Bạn nào sẽ trốn mất?',
        config: {
          image_ids: shown,
          missing,
          // The others were never there: only memory helps.
          options: shuffle([missing, ...all.slice(level + 2, level + 4)]),
        },
      };
    }),
  ),
  game('thinking', 'order', 'Từ nhỏ đến to', 'nesting-dolls', 3, (level) =>
    pick(FRIENDS, 3).map((image_id) => ({
      type: 'order',
      prompt: 'Chạm từ nhỏ đến to nhé!',
      say: 'Chạm từ nhỏ đến to nhé!',
      config: {
        image_id,
        sizes: shuffle(
          [
            [0.35, 0.65, 1],
            [0.3, 0.5, 0.75, 1],
            [0.28, 0.44, 0.62, 0.8, 1],
          ][level - 1],
        ),
      },
    })),
  ),
);

// --- emotions ----------------------------------------------------------------------------

const [HAPPY, SAD, ANGRY, SCARED, SURPRISED] = icons(EMOTIONS);

const FEELINGS: Array<[scene: string, story: string, right: string, wrong: string]> = [
  ['rabbit-face,wrapped-gift', 'Bạn Thỏ được tặng quà. Bạn Thỏ thấy thế nào?', HAPPY, SAD],
  ['bear,balloon', 'Quả bóng của bạn Gấu bay mất rồi. Bạn Gấu thấy thế nào?', SAD, HAPPY],
  ['cat-face,cloud-with-lightning', 'Sấm nổ rất to. Bạn Mèo thấy thế nào?', SCARED, HAPPY],
  ['dog-face,teddy-bear', 'Bạn Chó bị giật mất đồ chơi. Bạn Chó thấy thế nào?', ANGRY, HAPPY],
  [
    'monkey-face,party-popper',
    'Mọi người bất ngờ hát mừng bạn Khỉ. Bạn Khỉ thấy thế nào?',
    SURPRISED,
    ANGRY,
  ],
  [
    'panda,birthday-cake',
    'Hôm nay là sinh nhật bạn Gấu Trúc. Bạn Gấu Trúc thấy thế nào?',
    HAPPY,
    SCARED,
  ],
];

/** Both answers are read aloud, in the order shown on screen. The first number is the good one. */
const MANNERS: Array<
  [question: string, first: OptionContent, second: OptionContent, right: 0 | 1]
> = [
  [
    'Bà cho bé quà. Bé nói con cảm ơn bà, hay bé quay đi?',
    { id: 'a', image_id: 'folded-hands', text: 'Cảm ơn bà' },
    { id: 'b', image_id: 'person-walking', text: 'Quay đi' },
    0,
  ],
  [
    'Bé lỡ làm bạn ngã. Bé chạy đi, hay bé nói xin lỗi bạn?',
    { id: 'a', image_id: 'person-running', text: 'Chạy đi' },
    { id: 'b', image_id: 'folded-hands', text: 'Xin lỗi bạn' },
    1,
  ],
  [
    'Bé gặp ông bà. Bé chào ông bà, hay bé im lặng?',
    { id: 'a', image_id: 'waving-hand', text: 'Chào ông bà' },
    { id: 'b', image_id: 'zipper-mouth-face', text: 'Im lặng' },
    0,
  ],
  [
    'Bé đang rất giận. Bé ném đồ chơi, hay bé hít thở thật sâu?',
    { id: 'a', image_id: 'collision', text: 'Ném đồ chơi' },
    { id: 'b', image_id: 'relieved-face', text: 'Hít thở sâu' },
    1,
  ],
  [
    'Bé thấy sợ. Bé nói với bố mẹ, hay bé trốn một mình?',
    { id: 'a', image_id: 'people-hugging', text: 'Nói với bố mẹ' },
    { id: 'b', image_id: 'door', text: 'Trốn một mình' },
    0,
  ],
  [
    'Bạn đang buồn. Bé trêu bạn, hay bé hỏi thăm bạn?',
    { id: 'a', image_id: 'squinting-face-with-tongue', text: 'Trêu bạn' },
    { id: 'b', image_id: 'people-hugging', text: 'Hỏi thăm bạn' },
    1,
  ],
  [
    'Bạn cũng muốn chơi bóng. Bé chơi cùng bạn, hay bé giữ bóng một mình?',
    { id: 'a', image_id: 'handshake', text: 'Chơi cùng bạn' },
    { id: 'b', image_id: 'locked', text: 'Giữ một mình' },
    0,
  ],
];

const emotionLessons: Lesson[] = [
  {
    id: 'faces',
    topic: 'emotions',
    title: 'Các khuôn mặt',
    icon: 'smiling-face-with-smiling-eyes',
    kind: 'lesson',
    levels: 1,
    build: () => [
      explore(
        EMOTIONS.map(([i, name]) => ({ ...image(i), caption: name, say: `Bạn này đang ${name}.` })),
      ),
      ...shuffle(EMOTIONS).map((e) => find(EMOTIONS, e, 3, `Bạn nào đang ${e[1]}?`)),
    ],
  },
  {
    id: 'feelings',
    topic: 'emotions',
    title: 'Bạn thấy thế nào',
    icon: 'rabbit-face',
    kind: 'lesson',
    levels: 1,
    build: () =>
      pick(FEELINGS, 5).map(([scene, story, right, wrong]) =>
        choose(story, story, shuffle([right, wrong]).map(image), right, `row:${scene}`),
      ),
  },
  {
    id: 'manners',
    topic: 'emotions',
    title: 'Bé ngoan',
    icon: 'folded-hands',
    kind: 'lesson',
    levels: 1,
    build: () =>
      pick(MANNERS, 5).map(([question, first, second, right]) =>
        choose(question, question, [first, second], right === 0 ? first.id : second.id),
      ),
  },
  {
    id: 'face-memory',
    topic: 'emotions',
    title: 'Lật thẻ khuôn mặt',
    icon: 'joker',
    kind: 'game',
    levels: 1,
    build: () => [memory(pick(icons(EMOTIONS), 4))],
  },
];

const whoFeels = (w: Word) => `Bạn nào đang ${w[1]}?`;
emotionLessons.push(
  game('emotions', 'face-peekaboo', 'Ú òa khuôn mặt', 'see-no-evil-monkey', 2, (level) =>
    wordAction('peekaboo', EMOTIONS, level, whoFeels),
  ),
  game('emotions', 'face-balloons', 'Bóng bay cảm xúc', 'balloon', 2, (level) =>
    wordAction('balloons', EMOTIONS, level, whoFeels),
  ),
  game('emotions', 'breathe', 'Hít thở cùng bạn', 'relieved-face', 1, () => [
    {
      type: 'breathe',
      prompt: 'Cùng hít thở thật chậm nhé!',
      say: 'Cùng hít thở thật chậm nhé!',
      config: { rounds: 3, breatheIn: 'Hít vào', breatheOut: 'Thở ra' },
    },
  ]),
);

export const LESSONS: Lesson[] = [
  ...letterLessons,
  ...letterGames,
  ...mathLessons,
  ...shapeLessons,
  ...worldLessons,
  ...thinkingGames,
  ...emotionLessons,
];

/** Sentences the app itself says, outside the questions. */
export const PRAISE = ['Giỏi quá!', 'Đúng rồi!', 'Hay lắm!'];
export const TRY_AGAIN = 'Bé thử lại nhé!';
export const GIFT = 'Có quà cho bé! Bé mở ra xem nhé!';
export const HOUSE_HELLO = 'Chào bé! Đây là nhà của khỉ con.';
export const THANKS = 'Ngon quá! Cảm ơn bé!';
export const FINISHED = 'Bé giỏi lắm! Bé được tặng một hình dán.';
