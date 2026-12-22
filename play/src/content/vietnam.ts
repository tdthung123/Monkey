// The lessons and games of Mina's journey through Vietnam. Rhymes are traditional; the riddles
// are written in the style of folk riddles.
import type { Activity, Lesson } from '../types';
import { choose, game, image, memory, one, pick, range, wordAction, wordLesson } from './build';
import { shuffle } from '../engine/utils';
import { makeMaze } from './puzzles';
import { FRUITS, VEGETABLES, VN_FOOD, VN_TET, VN_THINGS } from './vocab';
import { VN_SCENES } from './vietnam-art';

/** Each rhyme and a question about it: right answer first. */
const RHYMES: Array<{ icon: string; lines: string[]; ask: string; answers: string[] }> = [
  {
    icon: 'drum',
    lines: [
      'Nu na nu nống',
      'Đánh trống phất cờ',
      'Mở cuộc thi đua',
      'Chân ai sạch sẽ',
      'Gót đỏ hồng hào',
      'Không bẩn tí nào',
      'Được vào đánh trống',
    ],
    ask: 'Chân sạch thì được chơi cái gì?',
    answers: ['drum', 'guitar', 'violin'],
  },
  {
    icon: 'chicken',
    lines: [
      'Dung dăng dung dẻ',
      'Dắt trẻ đi chơi',
      'Đến ngõ nhà trời',
      'Lạy cậu lạy mợ',
      'Cho cháu về quê',
      'Cho dê đi học',
      'Cho cóc ở nhà',
      'Cho gà bới bếp',
    ],
    ask: 'Bạn nào bới bếp?',
    answers: ['chicken', 'goat', 'frog'],
  },
  {
    icon: 'cooked-rice',
    lines: [
      'Kéo cưa lừa xẻ',
      'Ông thợ nào khỏe',
      'Về ăn cơm vua',
      'Ông thợ nào thua',
      'Về bú tí mẹ',
    ],
    ask: 'Ông thợ khỏe được ăn gì?',
    answers: ['cooked-rice', 'cupcake', 'pizza'],
  },
  {
    icon: 'ant',
    lines: [
      'Con kiến mà leo cành đa',
      'Leo phải cành cộc leo ra leo vào',
      'Con kiến mà leo cành đào',
      'Leo phải cành cộc leo vào leo ra',
    ],
    ask: 'Con gì leo cành đa?',
    answers: ['ant', 'snail', 'butterfly'],
  },
  {
    icon: 'dragon',
    lines: [
      'Rồng rắn lên mây',
      'Có cây lúc lắc',
      'Có nhà hiển vinh',
      'Thầy thuốc có nhà hay không?',
    ],
    ask: 'Con gì lên mây?',
    answers: ['dragon', 'fish', 'pig'],
  },
];

const RIDDLES: Array<[question: string, right: string, ...wrong: string[]]> = [
  ['Con gì đuôi ngắn, tai dài, thích ăn cà rốt?', 'rabbit', 'pig', 'cat'],
  ['Con gì mào đỏ, gáy ò ó o, gọi mọi người thức dậy?', 'rooster', 'duck', 'owl'],
  ['Con gì có cái vòi dài, bốn chân to như cột nhà?', 'elephant', 'horse', 'giraffe'],
  ['Con gì kêu meo meo, thích nằm sưởi nắng?', 'cat', 'dog', 'rabbit'],
  ['Con gì chân có màng, kêu cạp cạp, bơi dưới ao?', 'duck', 'rooster', 'cow'],
  ['Con gì đi chậm, cõng nhà trên lưng?', 'snail', 'ant', 'frog'],
  ['Quả gì nhiều mắt, đội vương miện lá xanh?', 'pineapple', 'red-apple', 'banana'],
  ['Quả gì vỏ xanh, ruột đỏ, hạt đen?', 'watermelon', 'lemon', 'grapes'],
  ['Cái gì che nắng che mưa, chóp thì nhọn, vành thì tròn?', 'non-la', 'ao-dai', 'drum'],
  ['Bánh gì vuông vuông, gói lá xanh, ăn trong ngày Tết?', 'banh-chung', 'pizza', 'cupcake'],
];

/** A star lantern: five points, the middle and the handle. */
const STAR_LANTERN = [
  'M47 78h6v20h-6Z',
  'M50 4 60 34H40Z',
  'M96 38 70 57 60 34Z',
  'M78 92 50 71 70 57Z',
  'M22 92 30 57 50 71Z',
  'M4 38 40 34 30 57Z',
  'M40 34h20l10 23-20 14-20-14Z',
];
const LANTERN = [
  'M46 4h8v12h-8Z',
  'M34 16h32v8H34Z',
  'M34 24Q6 50 34 76h11Q30 50 45 24Z',
  'M45 24h10q15 26 0 52H45q-15-26 0-52Z',
  'M66 24q28 26 0 52H55q15-26 0-52Z',
  'M34 76h32v8H34Z',
  'M46 84h8v14h-8Z',
];

const PLACES = Object.keys(VN_SCENES);

export const VIETNAM_LESSONS: Lesson[] = [
  wordLesson('vn-food', 'Món ngon quê mình', 'steaming-bowl', VN_FOOD, 'vietnam'),
  wordLesson('vn-things', 'Đồ vật quê mình', 'non-la', VN_THINGS, 'vietnam'),
  wordLesson('vn-tet', 'Ngày Tết', 'banh-chung', VN_TET, 'vietnam'),
  game('vietnam', 'vn-rhymes', 'Đồng dao', 'drum', RHYMES.length, (level) => {
    const { icon, lines, ask, answers } = RHYMES[level - 1];
    return [
      {
        type: 'rhyme',
        prompt: 'Bé gõ trống và đọc cùng Mina nhé!',
        say: 'Bé gõ trống và đọc cùng Mina nhé!',
        config: { image_id: icon, lines },
      },
      choose(ask, ask, shuffle(answers).map(image), answers[0]),
    ];
  }),
  game('vietnam', 'vn-o-an-quan', 'Ô ăn quan', 'gem-stone', 2, (level) => [
    {
      type: 'o_an_quan',
      prompt: 'Bé chọn một ô, rồi chọn hướng rải sỏi!',
      say: 'Bé chọn một ô, rồi chọn hướng rải sỏi!',
      config: level === 1 ? { stones: 3, quan: 5, turns: 6 } : { stones: 5, quan: 10, turns: 15 },
    },
  ]),
  game('vietnam', 'vn-riddles', 'Đố vui cùng Mina', 'red-question-mark', 2, (level) =>
    pick(RIDDLES, 5).map(([question, right, ...wrong]) =>
      choose(question, question, shuffle([right, ...wrong.slice(0, level)]).map(image), right),
    ),
  ),
  game('vietnam', 'vn-market', 'Chợ nổi', 'gio-trai-cay', 2, (level) => {
    const counting = [0, 1].map((): Activity => {
      const n = one(level === 1 ? range(2, 5) : range(5, 9));
      return {
        type: 'counting',
        prompt: 'Thuyền chở bao nhiêu quả? Bé đếm nhé!',
        say: 'Thuyền chở bao nhiêu quả? Bé đếm nhé!',
        config: { object_image_id: one(FRUITS)[0], count: n, options: [n - 1, n, n + 1] },
      };
    });
    const boats: Activity = {
      type: 'sorting',
      prompt: 'Xếp trái cây và rau củ lên thuyền!',
      say: 'Xếp trái cây và rau củ lên thuyền!',
      config: {
        groups: [
          { id: 'fruit', label: 'Trái cây', image_id: 'thuyen-buom' },
          { id: 'vegetable', label: 'Rau củ', image_id: 'thuyen-buom' },
        ],
        items: [
          ...pick(FRUITS, level + 1).map(([i]) => ({ ...image(i), group: 'fruit' })),
          // A tomato, a cucumber and an aubergine are "quả" too: only clear vegetables here.
          ...pick(
            VEGETABLES.filter(([, name]) => !name.startsWith('quả')),
            level + 1,
          ).map(([i]) => ({ ...image(i), group: 'vegetable' })),
        ],
      },
    };
    return [...counting, boats];
  }),
  game('vietnam', 'vn-jigsaw', 'Ghép tranh quê hương', 'puzzle-piece', 3, (level) => [
    {
      type: 'jigsaw',
      prompt: 'Ghép các mảnh thành bức tranh!',
      say: 'Ghép các mảnh thành bức tranh!',
      config: {
        image_id: `scene:${one(PLACES)}:square`,
        rows: level === 3 ? 3 : 2,
        cols: level === 1 ? 2 : 3,
      },
    },
  ]),
  game('vietnam', 'vn-lantern', 'Tô đèn Trung thu', 'den-ong-sao', 2, (level) => {
    const parts = level === 1 ? STAR_LANTERN : LANTERN;
    const palette = pick(['red', 'yellow', 'blue', 'green', 'pink', 'orange'], level + 1);
    const colors = shuffle(parts.map((_, i) => palette[i % palette.length]));
    return [
      {
        type: 'paint',
        prompt: 'Tô màu giống hình mẫu nhé!',
        say: 'Tô màu giống hình mẫu nhé!',
        config: { palette, regions: parts.map((d, i) => ({ id: `r${i}`, d, color: colors[i] })) },
      },
    ];
  }),
  game('vietnam', 'vn-memory', 'Lật thẻ quê hương', 'red-paper-lantern', 3, (level) => [
    memory(
      pick(
        [...new Set([...VN_FOOD, ...VN_THINGS, ...VN_TET].map(([i]) => i))],
        [3, 4, 6][level - 1],
      ),
    ),
  ]),
  game('vietnam', 'vn-gongs', 'Nhịp cồng chiêng', 'chieng', 3, (level) => [
    {
      type: 'simon',
      prompt: 'Nhìn kỹ rồi làm theo nhé!',
      say: 'Nhìn kỹ rồi làm theo nhé!',
      config: { image_ids: ['chieng', 'trong-dong', 'drum', 'khen'], length: level + 2 },
    },
  ]),
  game('vietnam', 'vn-road', 'Đường về bản', 'elephant', 3, (level) =>
    shuffle([
      ['monkey-face', 'golden-banana'],
      ['elephant', 'hut'],
    ])
      .slice(0, 1)
      .map(([hero, goal]) => ({
        type: 'maze',
        prompt: 'Đưa bạn đi tới đích nhé!',
        say: 'Đưa bạn đi tới đích nhé!',
        config: { size: level + 3, open: makeMaze(level + 3), hero, goal },
      })),
  ),
  game('vietnam', 'vn-tet-hunt', 'Tìm đồ ngày Tết', 'red-envelope', 2, (level) =>
    wordAction('peekaboo', VN_TET, level, (w) => `${w[1][0].toUpperCase()}${w[1].slice(1)} ở đâu?`),
  ),
];
