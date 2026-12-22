import { shuffle } from '../engine/utils';

type Points = Array<[number, number]>;

/** A star or a round shape: corners at the given distances from the centre, in turn. */
const around = (count: number, radii: number[]): Points =>
  Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * 2 * Math.PI - Math.PI / 2;
    const r = radii[i % radii.length];
    return [Math.round(50 + r * Math.cos(angle)), Math.round(50 + r * Math.sin(angle))];
  });

/** "Join the dots" outlines per level: up to 5, up to 8 and 10 corners. */
export const DOT_PICTURES: Points[][] = [
  [
    // house, kite, tent
    [
      [20, 88],
      [20, 45],
      [50, 12],
      [80, 45],
      [80, 88],
    ],
    [
      [50, 8],
      [80, 38],
      [50, 92],
      [20, 38],
    ],
    [
      [50, 14],
      [90, 84],
      [10, 84],
    ],
  ],
  [
    // crown, boat, fish
    [
      [12, 82],
      [10, 28],
      [32, 52],
      [50, 16],
      [68, 52],
      [90, 28],
      [88, 82],
    ],
    [
      [10, 62],
      [44, 62],
      [44, 12],
      [82, 46],
      [62, 62],
      [90, 62],
      [74, 88],
      [26, 88],
    ],
    [
      [10, 50],
      [30, 26],
      [54, 28],
      [70, 44],
      [90, 24],
      [90, 76],
      [70, 58],
      [40, 78],
    ],
  ],
  [
    // star, heart, tree
    around(10, [44, 22]),
    [
      [50, 32],
      [64, 14],
      [84, 18],
      [92, 40],
      [76, 66],
      [50, 90],
      [24, 66],
      [8, 40],
      [16, 18],
      [36, 14],
    ],
    [
      [50, 8],
      [72, 36],
      [62, 50],
      [86, 74],
      [60, 74],
      [60, 92],
      [40, 92],
      [40, 74],
      [14, 74],
      [38, 50],
    ],
  ],
];

const disc = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

/** Pictures to paint, one path per part, back to front. Every part is a big target. */
export const PAINT_PICTURES: string[][] = [
  // house with sun
  [
    disc(82, 18, 13),
    'M22 48H78V94H22Z',
    'M12 48 50 14 88 48Z',
    'M42 66H58V94H42Z',
    'M27 56H39V68H27Z',
    'M62 56H74V68H62Z',
  ],
  // sailing boat
  [disc(18, 18, 13), 'M46 12V64H14Z', 'M52 12V64H86Z', 'M8 68H92L78 88H22Z', 'M4 88H96V98H4Z'],
  // flower in a pot
  [
    'M46 50H54V72H46Z',
    disc(50, 16, 13),
    disc(72, 32, 13),
    disc(64, 54, 13),
    disc(36, 54, 13),
    disc(28, 32, 13),
    disc(50, 36, 14),
    'M28 72H72L64 97H36Z',
  ],
  // fish
  [
    'M66 50 94 26V74Z',
    'M36 26Q52 4 62 28Z',
    'M6 50Q36 12 72 50Q36 88 6 50Z',
    'M44 34Q58 50 44 66Q34 50 44 34Z',
    disc(22, 45, 6),
  ],
  // caterpillar
  [
    disc(84, 66, 13),
    disc(66, 60, 14),
    disc(48, 66, 14),
    disc(26, 48, 20),
    disc(12, 20, 7),
    disc(38, 18, 7),
  ],
  // ice cream
  ['M28 54H72L50 97Z', disc(36, 42, 17), disc(64, 42, 17), disc(50, 24, 17), disc(50, 7, 6)],
  // car
  [
    'M24 50 34 26H66L78 50Z',
    'M8 50H92V74H8Z',
    'M36 32H48V48H30Z',
    'M53 32H63L70 48H53Z',
    disc(28, 76, 11),
    disc(72, 76, 11),
  ],
];

/** A maze where every cell can be reached, as the list of open sides of each cell. */
export function makeMaze(size: number): string[] {
  const open = Array.from({ length: size * size }, () => '');
  const seen = new Set([0]);
  const path = [0];
  const back: Record<string, string> = { u: 'd', d: 'u', l: 'r', r: 'l' };
  while (path.length) {
    const cell = path[path.length - 1];
    const [row, col] = [Math.floor(cell / size), cell % size];
    const ways: Array<[string, number]> = [];
    if (row > 0) ways.push(['u', cell - size]);
    if (row < size - 1) ways.push(['d', cell + size]);
    if (col > 0) ways.push(['l', cell - 1]);
    if (col < size - 1) ways.push(['r', cell + 1]);
    const next = shuffle(ways).find(([, to]) => !seen.has(to));
    if (!next) {
      path.pop();
      continue;
    }
    open[cell] += next[0];
    open[next[1]] += back[next[0]];
    seen.add(next[1]);
    path.push(next[1]);
  }
  return open;
}
