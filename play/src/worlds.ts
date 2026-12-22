/** The painted world behind each page. Every topic has its own. */
export interface World {
  /** Top and bottom of the sky. */
  sky: [string, string];
  /** Far, middle and near hills. */
  hills: [string, string, string];
  clouds?: boolean;
  stars?: boolean;
  /** Standing on the ground: picture, left %, bottom %, size in vmin. */
  ground: Array<[icon: string, left: number, bottom: number, size: number]>;
  /** Floating in the air: picture, left %, top %, size in vmin. */
  air: Array<[icon: string, left: number, top: number, size: number]>;
  /** The animal on the topic's card. */
  hero: string;
}

export const WORLDS = {
  home: {
    sky: ['#5cc3ff', '#d6f3ff'],
    hills: ['#a5e07a', '#7bcf56', '#54b63d'],
    clouds: true,
    ground: [
      ['deciduous-tree', 0, 12, 24],
      ['palm-tree', 82, 13, 26],
      ['tulip', 20, 4, 10],
      ['sunflower', 72, 3, 12],
      ['mushroom', 48, 2, 8],
    ],
    air: [
      ['sun-with-face', 78, 11, 20],
      ['butterfly', 8, 44, 9],
    ],
    hero: 'monkey-face',
  },
  letters: {
    sky: ['#38a9f8', '#c8ecff'],
    hills: ['#9fdcf5', '#8edb7d', '#5bbd4c'],
    clouds: true,
    ground: [
      ['house-with-garden', 2, 9, 22],
      ['deciduous-tree', 80, 10, 24],
      ['tulip', 56, 3, 10],
    ],
    air: [
      ['balloon', 86, 22, 15],
      ['kite', 3, 38, 14],
      ['balloon', 74, 50, 10],
    ],
    hero: 'parrot',
  },
  math: {
    sky: ['#6fd8c4', '#e4fbd8'],
    hills: ['#a9e58a', '#6fcf6a', '#35a852'],
    clouds: true,
    ground: [
      ['evergreen-tree', 0, 12, 26],
      ['mushroom', 26, 4, 11],
      ['evergreen-tree', 80, 11, 24],
      ['rabbit', 62, 4, 13],
    ],
    air: [
      ['butterfly', 88, 26, 11],
      ['lady-beetle', 4, 46, 9],
    ],
    hero: 'rabbit-face',
  },
  shapes: {
    sky: ['#ffb8d9', '#fff3c4'],
    hills: ['#ffd76e', '#ffb04f', '#ff8f5a'],
    clouds: true,
    ground: [
      ['lollipop', 2, 9, 22],
      ['cupcake', 78, 5, 18],
      ['soft-ice-cream', 58, 4, 12],
    ],
    air: [
      ['rainbow', 66, 14, 30],
      ['star', 6, 44, 10],
    ],
    hero: 'unicorn',
  },
  world: {
    sky: ['#ff9d5c', '#ffe9a8'],
    hills: ['#f7c35f', '#e3a640', '#b98a35'],
    clouds: true,
    ground: [
      ['palm-tree', 0, 12, 28],
      ['giraffe', 78, 10, 26],
      ['elephant', 52, 4, 16],
    ],
    air: [
      ['sun-with-face', 80, 14, 20],
      ['airplane', 5, 40, 12],
    ],
    hero: 'elephant',
  },
  thinking: {
    sky: ['#2c1f7a', '#8b5fd6'],
    hills: ['#7a5cc9', '#5f44b0', '#46308f'],
    stars: true,
    ground: [
      ['robot', 4, 7, 18],
      ['tent', 76, 7, 20],
    ],
    air: [
      ['ringed-planet', 78, 14, 20],
      ['rocket', 4, 36, 15],
      ['crescent-moon', 84, 50, 11],
    ],
    hero: 'robot',
  },
  emotions: {
    sky: ['#ff9ec4', '#ffe6ee'],
    hills: ['#ffc2d8', '#c5e59a', '#86cb6c'],
    clouds: true,
    ground: [
      ['cherry-blossom', 4, 5, 14],
      ['teddy-bear', 78, 5, 20],
      ['tulip', 30, 3, 11],
      ['tulip', 62, 4, 11],
    ],
    air: [
      ['balloon', 86, 20, 14],
      ['butterfly', 4, 42, 11],
    ],
    hero: 'teddy-bear',
  },
  vietnam: {
    sky: ['#58c4f0', '#fdf3cf'],
    hills: ['#8fcf8a', '#f0d150', '#7fbd45'],
    clouds: true,
    ground: [
      ['palm-tree', 0, 13, 27],
      ['water-buffalo', 74, 7, 19],
      ['lotus', 30, 2, 12],
    ],
    air: [
      ['kite', 82, 14, 16],
      ['red-paper-lantern', 5, 40, 11],
    ],
    hero: 'non-la',
  },
  fun: {
    sky: ['#ff8fc0', '#ffeb9c'],
    hills: ['#8fd9f0', '#7fd36b', '#4fb54a'],
    clouds: true,
    ground: [
      ['ferris-wheel', 0, 11, 28],
      ['circus-tent', 74, 9, 26],
    ],
    air: [
      ['balloon', 86, 18, 14],
      ['balloon', 4, 40, 11],
      ['kite', 80, 48, 11],
    ],
    hero: 'ferris-wheel',
  },
  sea: {
    sky: ['#8be4f5', '#1c8fd6'],
    hills: ['#177cc0', '#f0d38a', '#e2bb66'],
    ground: [
      ['coral', 2, 4, 20],
      ['spiral-shell', 40, 2, 9],
      ['octopus', 78, 5, 20],
    ],
    air: [
      ['tropical-fish', 84, 24, 13],
      ['fish', 3, 40, 11],
      ['bubbles', 88, 52, 12],
    ],
    hero: 'octopus',
  },
  night: {
    sky: ['#3a1a78', '#d65a9e'],
    hills: ['#a23f8f', '#7d2f80', '#5a226c'],
    stars: true,
    ground: [
      ['ferris-wheel', 0, 9, 28],
      ['circus-tent', 74, 8, 28],
    ],
    air: [
      ['party-popper', 4, 38, 13],
      ['balloon', 84, 24, 15],
    ],
    hero: 'wrapped-gift',
  },
} satisfies Record<string, World>;

export type WorldId = keyof typeof WORLDS;
export const world = (id: WorldId): World => WORLDS[id];
