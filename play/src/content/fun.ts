// "Khu vui chơi": games where something moves, cooks or plays music. Tunes are traditional.
import { COLORS } from '../art';
import { shuffle } from '../engine/utils';
import type { CookConfig, DressConfig, FishKind, Lesson, Wear } from '../types';
import { game, pick, range } from './build';

const NUMBERS = 'một hai ba bốn năm sáu bảy tám chín mười'.split(' ');

/** [result, its name, what goes in: the first three are the easy recipe] */
const DISHES: Array<[dish: string, name: string, recipe: string[]]> = [
  ['steaming-bowl', 'phở', ['spaghetti', 'cut-of-meat', 'onion', 'herb', 'lemon']],
  ['pot-of-food', 'canh chua', ['fish', 'tomato', 'pineapple', 'herb', 'hot-pepper']],
  ['banh-xeo', 'bánh xèo', ['egg', 'shrimp', 'leafy-green', 'mushroom', 'onion']],
  ['nem-ran', 'nem rán', ['cut-of-meat', 'egg', 'carrot', 'mushroom', 'onion']],
  ['shallow-pan-of-food', 'cơm rang', ['cooked-rice', 'egg', 'carrot', 'ear-of-corn', 'shrimp']],
];
const NOT_FOOD = ['rock', 'running-shoe', 'crayon', 'soccer-ball', 'balloon', 'books'];

const cook = (level: number, [dish, , recipe]: (typeof DISHES)[number]): CookConfig => {
  const steps = recipe.slice(0, level + 2);
  const others = DISHES.flatMap((d) => d[2]).filter((i) => !recipe.includes(i));
  // Funny things at first, real food that does not belong here later.
  const extra = level === 1 ? pick(NOT_FOOD, 1) : pick([...new Set(others)], 8 - steps.length);
  return { dish, recipe: steps, shelf: shuffle([...steps, ...extra]) };
};

const C = 261.63;
const D = 293.66;
const E = 329.63;
const F = 349.23;
const G = 392;
const A = 440;
type Tune = Array<[hz: number, beats: number]>;
const STAR: Tune = [
  [C, 1],
  [C, 1],
  [G, 1],
  [G, 1],
  [A, 1],
  [A, 1],
  [G, 2],
  [F, 1],
  [F, 1],
  [E, 1],
  [E, 1],
  [D, 1],
  [D, 1],
  [C, 2],
];
const twice = (t: Tune): Tune => [...t, ...t];
const BROTHER: Tune = [
  ...twice([
    [C, 1],
    [D, 1],
    [E, 1],
    [C, 1],
  ]),
  ...twice([
    [E, 1],
    [F, 1],
    [G, 2],
  ]),
];
const BELLS: Tune = [
  ...twice([
    [E, 1],
    [E, 1],
    [E, 2],
  ]),
  [E, 1],
  [G, 1],
  [C, 1],
  [D, 1],
  [E, 3],
  [F, 1],
  [F, 1],
  [F, 1],
  [F, 1],
  [F, 1],
  [E, 1],
  [E, 2],
  [G, 1],
  [G, 1],
  [F, 1],
  [D, 1],
  [C, 3],
];
export const TUNES = [STAR, BROTHER, BELLS];
const DRUMS = ['drum', 'trong-dong', 'bellhop-bell', 'guitar'];

const color = (id: string): FishKind => ({ id, color: id });
const numbered = (n: number): FishKind => ({
  id: String(n),
  label: String(n),
  color: ['red', 'orange', 'green', 'purple', 'pink', 'blue'][n % 6],
});
const FISH_COLORS = ['red', 'yellow', 'green', 'purple', 'orange', 'pink'];

const w = (icon: string, place: Wear['place']): Wear => ({ icon, place });
const UMBRELLA = w('umbrella', 'hand');
const BOOTS = w('womans-boot', 'feet');
const COAT = w('coat', 'body');
const SCARF = w('scarf', 'neck');
const GLOVES = w('gloves', 'hand');
const CAP = w('billed-cap', 'head');
const GLASSES = w('sunglasses', 'face');
const SHORTS = w('shorts', 'body');
const SANDALS = w('thong-sandal', 'feet');
const SWIM = w('one-piece-swimsuit', 'body');
const GOGGLES = w('goggles', 'face');
const WEATHERS: Array<{
  weather: DressConfig['weather'];
  sky: string;
  ask: string;
  right: Wear[];
  wrong: Wear[];
}> = [
  {
    weather: 'rain',
    sky: 'cloud-with-rain',
    ask: 'Trời mưa rồi! Mina cần mang gì?',
    right: [UMBRELLA, BOOTS],
    wrong: [GLASSES, SWIM, SANDALS, GOGGLES],
  },
  {
    weather: 'cold',
    sky: 'snowflake',
    ask: 'Trời lạnh quá! Mina cần mặc gì cho ấm?',
    right: [COAT, SCARF, GLOVES],
    wrong: [SHORTS, SWIM, SANDALS, GLASSES],
  },
  {
    weather: 'sun',
    sky: 'sun',
    ask: 'Trời nắng to! Mina cần mang gì khi ra ngoài?',
    right: [CAP, GLASSES, SANDALS],
    wrong: [COAT, SCARF, GLOVES, BOOTS],
  },
  {
    weather: 'sea',
    sky: 'umbrella-on-ground',
    ask: 'Mina đi bơi! Mina cần mặc gì?',
    right: [GOGGLES, SWIM],
    wrong: [COAT, SCARF, GLOVES, BOOTS],
  },
];

const RUNS = [
  { food: 'banana', stones: ['rock', 'wood'], trees: ['deciduous-tree', 'palm-tree'] },
  { food: 'strawberry', stones: ['mushroom', 'wood'], trees: ['evergreen-tree', 'mountain'] },
  { food: 'watermelon', stones: ['rock', 'cactus'], trees: ['palm-tree', 'house-with-garden'] },
];

const same = (text: string) => ({ prompt: text, say: text });

export const FUN_LESSONS: Lesson[] = [
  game('fun', 'fun-run', 'Mina chạy và nhảy', 'running-shoe', 3, (level) => [
    {
      type: 'run',
      ...same('Bé chạm để Mina nhảy qua, và nhặt đồ ăn nhé!'),
      config: { ...RUNS[level - 1], goal: 3 + level * 2, speed: 0.85 + level * 0.15 },
    },
  ]),
  game('fun', 'fun-cook', 'Bếp của Mina', 'cooking', 3, (level) =>
    pick(DISHES, 2).map((dish) => ({
      type: 'cook',
      ...same(`Mình cùng nấu ${dish[1]} nhé! Bé cho từng món vào nồi.`),
      config: cook(level, dish),
    })),
  ),
  game('fun', 'fun-fish', 'Mina câu cá', 'fishing-pole', 3, (level) =>
    range(1, 2).map(() => {
      const pool =
        level === 1
          ? pick(FISH_COLORS, 3).map(color)
          : pick(range(1, level === 2 ? 5 : 10), 4).map(numbered);
      const [target, ...others] = pool;
      return {
        type: 'fish',
        ...same(
          level === 1
            ? `Bé câu cá màu ${COLORS[target.id].name} nhé!`
            : `Bé câu cá số ${NUMBERS[Number(target.id) - 1]} nhé!`,
        ),
        config: { target, others, goal: level === 1 ? 2 : 3, speed: 0.8 + level * 0.2 },
      };
    }),
  ),
  game('fun', 'fun-music', 'Ban nhạc của Mina', 'musical-notes', 3, (level) => [
    {
      type: 'rhythm',
      ...same('Khi nốt nhạc rơi tới trống, bé gõ nhé!'),
      config: {
        tune: TUNES[level - 1],
        drums: DRUMS.slice(0, level + 1),
        beat: 0.75,
        speed: 0.9 + level * 0.1,
      },
    },
  ]),
  game('fun', 'fun-tower', 'Xây tháp thật cao', 'building-construction', 3, (level) => [
    {
      type: 'stack',
      ...same('Bé chạm để thả từng tầng nhà xuống nhé!'),
      config: { goal: 3 + level * 2, speed: 0.7 + level * 0.25 },
    },
  ]),
  game('fun', 'fun-dress', 'Mina mặc gì nhỉ', 't-shirt', 2, (level) =>
    pick(WEATHERS, level + 1).map(({ weather, sky, ask, right, wrong }) => ({
      type: 'dress',
      ...same(ask),
      config: {
        weather,
        sky,
        right: right.map((r) => r.icon),
        closet: shuffle([
          ...right,
          ...pick(wrong, level === 1 ? 5 - right.length : 6 - right.length),
        ]),
      },
    })),
  ),
];
