// "Chơi cùng bố mẹ": games for a child and a grown-up on one device. In every pair of sentences
// the first is about the child, the second about the grown-up.
import { shuffle } from '../engine/utils';
import type { Word } from './vocab';

export type Side = 0 | 1;
export const other = (side: Side): Side => (side === 0 ? 1 : 0);
type Pair = readonly [child: string, parent: string];

export interface DuoGame {
  id: string;
  name: string;
  icon: string;
  /** Together against nobody, or one against the other. */
  team: boolean;
  /** Read aloud before the first round. */
  how: string;
}
export const DUO_GAMES: DuoGame[] = [
  {
    id: 'act',
    name: 'Diễn và đoán',
    icon: 'performing-arts',
    team: true,
    how: 'Một người xem hình rồi diễn, không được nói. Người kia đoán xem là gì nhé!',
  },
  {
    id: 'know',
    name: 'Hiểu ý nhau',
    icon: 'two-hearts',
    team: true,
    how: 'Một người chọn thứ mình thích. Người kia đoán xem là gì nhé!',
  },
  {
    id: 'move',
    name: 'Cả nhà vận động',
    icon: 'person-cartwheeling',
    team: true,
    how: 'Mina bảo gì, cả nhà cùng làm theo nhé! Nhớ đứng xa bàn ghế.',
  },
  {
    id: 'draw',
    name: 'Vẽ chung một bức',
    icon: 'artist-palette',
    team: true,
    how: 'Bé và bố mẹ thay nhau vẽ, thành một bức tranh chung nhé!',
  },
  {
    id: 'hide',
    name: 'Trốn tìm',
    icon: 'see-no-evil-monkey',
    team: false,
    how: 'Một người cho Mina đi trốn. Người kia đi tìm, càng nhanh càng nhiều sao nhé!',
  },
  {
    id: 'rps',
    name: 'Oẳn tù tì',
    icon: 'victory-hand',
    team: false,
    how: 'Mỗi người chọn búa, kéo hoặc bao, đừng cho người kia thấy. Ai thắng ba lần trước là thắng nhé!',
  },
  {
    id: 'tug',
    name: 'Kéo co',
    icon: 'flexed-biceps',
    team: false,
    how: 'Mỗi người bấm nút bên mình thật nhanh để kéo dây. Bé được Mina giúp nên kéo khỏe hơn nhé!',
  },
  {
    id: 'memory',
    name: 'Lật thẻ tìm đôi',
    icon: 'joker',
    team: false,
    how: 'Thay nhau lật hai thẻ. Ai tìm được hai hình giống nhau thì được lật tiếp nhé!',
  },
  {
    id: 'oanquan',
    name: 'Ô ăn quan',
    icon: 'rock',
    team: false,
    how: 'Chọn một ô bên mình rồi chọn hướng rải sỏi. Ai ăn được nhiều sỏi hơn là thắng nhé!',
  },
];

/** The grown-up, whoever it is. */
export const PARENT = 'person-superhero';
export const DUO_HELLO = 'Bé rủ bố mẹ chơi cùng nhé!';
export const TURN: Pair = ['Đến lượt bé!', 'Đến lượt bố mẹ!'];
export const WON: Pair = ['Bé thắng rồi! Giỏi quá!', 'Bố mẹ thắng rồi! Giỏi quá!'];
export const DRAW_GAME = 'Hai bên bằng điểm nhau! Cả hai đều giỏi!';
export const TEAM_WON = 'Cả nhà mình phối hợp giỏi quá!';
export const CLOSE_EYES: Pair = ['Bé nhắm mắt lại nhé!', 'Bố mẹ nhắm mắt lại nhé!'];

// --- act ---------------------------------------------------------------------------------

export const ACT_ROUNDS = 6;
export const ACT_OPTIONS = 4;
export const GUESS_IT: Pair = ['Bé đoán xem là gì nào?', 'Bố mẹ đoán xem là gì nào?'];
/** Only what somebody can show with the body. */
export const ACTS: Word[] = [
  ['frog', 'con ếch'],
  ['rabbit', 'con thỏ'],
  ['elephant', 'con voi'],
  ['monkey', 'con khỉ'],
  ['penguin', 'chim cánh cụt'],
  ['crab', 'con cua'],
  ['snail', 'con ốc sên'],
  ['butterfly', 'con bướm'],
  ['chicken', 'con gà'],
  ['cat', 'con mèo'],
  ['airplane', 'máy bay'],
  ['bicycle', 'đạp xe'],
  ['soccer-ball', 'đá bóng'],
  ['toothbrush', 'đánh răng'],
  ['guitar', 'chơi đàn'],
  ['drum', 'đánh trống'],
  ['broom', 'quét nhà'],
  ['umbrella', 'che ô'],
  ['person-swimming', 'bơi'],
  ['sleeping-face', 'đi ngủ'],
  ['soft-ice-cream', 'ăn kem'],
  ['crying-face', 'khóc nhè'],
];

// --- know --------------------------------------------------------------------------------

/** Each one is asked about the child, then about the grown-up. */
export const KNOW_TOPICS = 3;
export const GUESS_CHOICE: Pair = [
  'Bé đoán xem bố mẹ chọn gì nào?',
  'Bố mẹ đoán xem bé chọn gì nào?',
];
export const KNEW = 'Đúng rồi! Hai người hiểu nhau quá!';
export const DID_NOT_KNOW = 'Chưa đúng! Giờ thì mình biết thêm về nhau rồi!';
export const LIKES: Array<{ ask: Pair; options: string[] }> = [
  {
    ask: ['Bé thích ăn món nào nhất?', 'Bố mẹ thích ăn món nào nhất?'],
    options: ['steaming-bowl', 'pizza', 'nem-ran', 'cooked-rice'],
  },
  {
    ask: ['Bé thích quả nào nhất?', 'Bố mẹ thích quả nào nhất?'],
    options: ['mango', 'watermelon', 'banana', 'strawberry'],
  },
  {
    ask: ['Bé muốn nuôi con vật nào?', 'Bố mẹ muốn nuôi con vật nào?'],
    options: ['cat', 'dog', 'rabbit', 'tropical-fish'],
  },
  {
    ask: ['Bé thích đi chơi ở đâu nhất?', 'Bố mẹ thích đi chơi ở đâu nhất?'],
    options: ['umbrella-on-ground', 'playground-slide', 'mountain', 'ferris-wheel'],
  },
  {
    ask: ['Bé thích trời như thế nào nhất?', 'Bố mẹ thích trời như thế nào nhất?'],
    options: ['sun', 'cloud-with-rain', 'snowflake', 'rainbow'],
  },
  {
    ask: ['Bé muốn lái xe nào nhất?', 'Bố mẹ muốn lái xe nào nhất?'],
    options: ['racing-car', 'fire-engine', 'rocket', 'sailboat'],
  },
  {
    ask: ['Bé thích làm gì buổi tối nhất?', 'Bố mẹ thích làm gì buổi tối nhất?'],
    options: ['open-book', 'television', 'musical-notes', 'bed'],
  },
];

// --- move --------------------------------------------------------------------------------

export const MOVE_ROUNDS = 6;
export const MOVE_SECONDS = 15;
export const MOVES: Array<readonly [icon: string, say: string]> = [
  ['frog', 'Cả nhà cùng nhảy như con ếch nào!'],
  ['turtle', 'Cả nhà đi thật chậm như con rùa nào!'],
  ['airplane', 'Cả nhà dang tay bay như máy bay nào!'],
  ['flamingo', 'Cả nhà đứng một chân như chim hồng hạc nào!'],
  ['penguin', 'Cả nhà đi lạch bạch như chim cánh cụt nào!'],
  ['crab', 'Cả nhà đi ngang như con cua nào!'],
  ['giraffe', 'Cả nhà vươn thật cao như hươu cao cổ nào!'],
  ['snowman', 'Cả nhà đứng im như người tuyết nào!'],
  ['duck', 'Cả nhà lắc mông như con vịt nào!'],
  ['elephant', 'Cả nhà bước thật nặng như con voi nào!'],
  ['clapping-hands', 'Bé và bố mẹ vỗ tay vào nhau nào!'],
  ['woman-dancing', 'Bé và bố mẹ nắm tay nhau nhảy múa nào!'],
  ['rocket', 'Cả nhà ngồi xuống, rồi bật lên như tên lửa nào!'],
];
/** Always the last one. */
export const LAST_MOVE = ['people-hugging', 'Bé và bố mẹ ôm nhau thật chặt nào!'] as const;

// --- draw --------------------------------------------------------------------------------

/** Who draws what, in turns; the child begins. */
export const DRAW_IDEAS: string[][] = [
  [
    'Bé vẽ ông mặt trời nhé!',
    'Bố mẹ vẽ một ngôi nhà nhé!',
    'Bé vẽ những bông hoa nhé!',
    'Bố mẹ vẽ một cái cây nhé!',
    'Bé vẽ những đám mây nhé!',
    'Bố mẹ vẽ cả nhà mình nhé!',
  ],
  [
    'Bé vẽ nước biển nhé!',
    'Bố mẹ vẽ một chiếc thuyền nhé!',
    'Bé vẽ những con cá nhé!',
    'Bố mẹ vẽ một con bạch tuộc nhé!',
    'Bé vẽ bong bóng nhé!',
    'Bố mẹ vẽ một hòn đảo nhé!',
  ],
  [
    'Mình vẽ quái vật dễ thương! Bé vẽ cái đầu thật to nhé!',
    'Bố mẹ vẽ thân của quái vật nhé!',
    'Bé vẽ mắt, mấy mắt cũng được nhé!',
    'Bố mẹ vẽ tay và chân nhé!',
    'Bé vẽ tóc cho quái vật nhé!',
    'Bố mẹ vẽ một cái miệng cười nhé!',
  ],
];
export const DRAW_DONE = 'Xong rồi! Mình treo tranh lên nhà Mina nhé!';

// --- hide -------------------------------------------------------------------------------

/** Everybody looks this often. */
export const SEEKS = 2;
export const SPOT_COLUMNS = 4;
export const SPOTS = [
  'deciduous-tree',
  'house',
  'bed',
  'couch-and-lamp',
  'basket',
  'tent',
  'umbrella-on-ground',
  'door',
  'wrapped-gift',
  'mushroom',
  'cactus',
  'sailboat',
];
export const HIDE_IT: Pair = ['Bé cho Mina trốn ở đâu nào?', 'Bố mẹ cho Mina trốn ở đâu nào?'];
export const SEEK_IT: Pair = ['Bé đi tìm Mina nào!', 'Bố mẹ đi tìm Mina nào!'];
export const NEAR = 'Gần lắm rồi!';
export const FAR = 'Còn xa lắm!';
export const FOUND = 'Tìm thấy Mina rồi!';
/** Next to it, also across a corner. */
export const isNear = (a: number, b: number) =>
  Math.abs((a % SPOT_COLUMNS) - (b % SPOT_COLUMNS)) <= 1 &&
  Math.abs(Math.floor(a / SPOT_COLUMNS) - Math.floor(b / SPOT_COLUMNS)) <= 1;
export const starsFor = (looks: number) => Math.max(1, 6 - looks);

// --- rps --------------------------------------------------------------------------------

export const RPS_GOAL = 3;
export const RPS_GO = 'Oẳn tù tì, ra cái gì, ra cái này!';
/** Each one beats the next; the last one beats the first. */
export const HANDS = [
  { icon: 'raised-fist', name: 'Búa', wins: 'Búa đập được kéo!' },
  { icon: 'victory-hand', name: 'Kéo', wins: 'Kéo cắt được bao!' },
  { icon: 'raised-hand', name: 'Bao', wins: 'Bao bọc được búa!' },
];
export const SAME_HAND = 'Giống nhau rồi! Mình ra lại nhé!';
export const winner = (child: number, parent: number): Side | null =>
  child === parent ? null : (child + 1) % HANDS.length === parent ? 0 : 1;

// --- tug --------------------------------------------------------------------------------

export const TUG_GOAL = 2;
export const TUG_GO = 'Chuẩn bị, kéo nào!';
/** How far one tap pulls; 1 is a win. A grown-up taps about twice as fast as a small child. */
const PULL: readonly [number, number] = [0.05, 0.022];
/** Every tap pulls more as time goes by, so that no pull lasts for ever. */
export const pullOf = (side: Side, seconds: number) => PULL[side] * (1 + seconds / 12);

/** `n` different ones, in any order. */
export const some = <T>(items: readonly T[], n: number): T[] => shuffle(items).slice(0, n);

/** Every sentence here that is read aloud. */
export const duoSentences = () => [
  DUO_HELLO,
  ...DUO_GAMES.map((g) => g.how),
  ...TURN,
  ...WON,
  DRAW_GAME,
  TEAM_WON,
  ...CLOSE_EYES,
  ...GUESS_IT,
  ...GUESS_CHOICE,
  KNEW,
  DID_NOT_KNOW,
  ...LIKES.flatMap((l) => l.ask),
  ...MOVES.map(([, text]) => text),
  LAST_MOVE[1],
  ...DRAW_IDEAS.flat(),
  DRAW_DONE,
  ...HIDE_IT,
  ...SEEK_IT,
  NEAR,
  FAR,
  FOUND,
  RPS_GO,
  ...HANDS.map((h) => h.wins),
  SAME_HAND,
  TUG_GO,
];
