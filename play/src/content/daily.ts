import type { TopicId } from '../types';

/** One small thing to do each day. Missing a day costs nothing. */
export interface Quest {
  id: string;
  text: string;
  /** Finishing any round of this topic does it; `draw` is saving a drawing. */
  topic: TopicId | 'draw';
  icon: string;
}

export const QUESTS: Quest[] = [
  {
    id: 'letters',
    topic: 'letters',
    icon: 'input-latin-letters',
    text: 'Hôm nay bé chơi một bài chữ cái nhé!',
  },
  {
    id: 'draw',
    topic: 'draw',
    icon: 'artist-palette',
    text: 'Hôm nay bé vẽ tặng Mina một bức tranh nhé!',
  },
  { id: 'math', topic: 'math', icon: 'input-numbers', text: 'Hôm nay bé chơi một bài đếm số nhé!' },
  {
    id: 'world',
    topic: 'world',
    icon: 'elephant',
    text: 'Hôm nay mình khám phá thế giới quanh bé nhé!',
  },
  {
    id: 'vietnam',
    topic: 'vietnam',
    icon: 'non-la',
    text: 'Hôm nay bé chơi một trò trên bản đồ của Mina nhé!',
  },
  {
    id: 'shapes',
    topic: 'shapes',
    icon: 'rainbow',
    text: 'Hôm nay bé chơi một bài màu và hình nhé!',
  },
  {
    id: 'thinking',
    topic: 'thinking',
    icon: 'puzzle-piece',
    text: 'Hôm nay bé chơi một trò chơi trí tuệ nhé!',
  },
  {
    id: 'fun',
    topic: 'fun',
    icon: 'ferris-wheel',
    text: 'Hôm nay bé vào khu vui chơi cùng Mina nhé!',
  },
  {
    id: 'emotions',
    topic: 'emotions',
    icon: 'smiling-face-with-smiling-eyes',
    text: 'Hôm nay bé chơi một bài cảm xúc nhé!',
  },
];

/** The surprise in the box: something true and a little strange. */
export const FACTS: Array<[icon: string, text: string]> = [
  ['octopus', 'Bé có biết? Bạch tuộc có tới ba trái tim!'],
  ['butterfly', 'Bé có biết? Bướm nếm thức ăn bằng chân đấy!'],
  ['zebra', 'Bé có biết? Mỗi bạn ngựa vằn có những chiếc sọc khác nhau!'],
  ['penguin', 'Bé có biết? Chim cánh cụt không biết bay, nhưng bơi rất giỏi!'],
  ['honeybee', 'Bé có biết? Con ong nhảy múa để chỉ đường cho bạn!'],
  ['owl', 'Bé có biết? Cú mèo quay đầu nhìn được ra sau lưng!'],
  ['dolphin', 'Bé có biết? Cá heo vừa ngủ vừa mở một mắt!'],
  ['ant', 'Bé có biết? Con kiến nhỏ xíu mà rất khỏe!'],
  ['giraffe', 'Bé có biết? Hươu cao cổ mỗi ngày chỉ ngủ rất ít!'],
  ['sun', 'Bé có biết? Mặt Trời to hơn Trái Đất rất nhiều!'],
  ['watermelon', 'Bé có biết? Trong quả dưa hấu có rất nhiều nước!'],
  ['snowflake', 'Bé có biết? Bông tuyết thường có sáu cánh!'],
  ['snail', 'Bé có biết? Con ốc sên mang cả ngôi nhà trên lưng!'],
  ['elephant', 'Bé có biết? Voi dùng vòi để uống nước và để tắm!'],
];

/** Days since 1970 of a local day like 2026-12-22. */
const dayNumber = (day: string) => Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
export const questOf = (day: string) => QUESTS[dayNumber(day) % QUESTS.length];
export const factOf = (day: string) => FACTS[dayNumber(day) % FACTS.length];

export const QUEST_DONE = 'Bé làm xong nhiệm vụ hôm nay rồi! Bé mở hộp bất ngờ nhé!';
export const WELCOME = 'Chào bé! Đây là khỉ con Mina. Mình cùng chơi nhé!';
export const ASK_ANIMAL = 'Bé thích con vật nào?';
export const ASK_AGE = 'Năm nay bé mấy tuổi?';
export const READY = 'Mina rất vui được làm bạn với bé!';
export const WHO = 'Hôm nay bạn nào chơi cùng Mina?';
export const REST = 'Mắt mình mỏi rồi. Bé nghỉ một chút, uống nước và chạy nhảy nhé!';
export const RESTED = 'Mina dậy rồi! Mình chơi tiếp nhé!';
export const DRAW_HELLO = 'Bé vẽ gì cũng được. Vẽ xong, mình treo lên nhà Mina nhé!';
export const DRAW_SAVED = 'Bức tranh đẹp quá! Mina treo lên tường nhé!';
/** Games for two on one device. */
export const DUO_GAMES = [
  { id: 'memory', name: 'Lật thẻ tìm đôi', icon: 'joker' },
  { id: 'oanquan', name: 'Ô ăn quan', icon: 'rock' },
];
/** The grown-up in them, whoever it is. */
export const PARENT = 'person-superhero';
export const DUO_HELLO = 'Bé rủ bố mẹ chơi cùng nhé!';
export const TURN: [string, string] = ['Đến lượt bé!', 'Đến lượt bố mẹ!'];
export const WON: [string, string] = ['Bé thắng rồi! Giỏi quá!', 'Bố mẹ thắng rồi! Giỏi quá!'];
export const DRAW_GAME = 'Hai bên bằng điểm nhau! Cả hai đều giỏi!';

/** Every sentence here that is read aloud. */
export const dailySentences = () => [
  ...QUESTS.map((q) => q.text),
  ...FACTS.map(([, text]) => text),
  QUEST_DONE,
  WELCOME,
  ASK_ANIMAL,
  ASK_AGE,
  READY,
  WHO,
  REST,
  RESTED,
  DRAW_HELLO,
  DRAW_SAVED,
  DUO_HELLO,
  ...TURN,
  ...WON,
  DRAW_GAME,
];
