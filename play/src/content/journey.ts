// "Mina du lịch Việt Nam": Mina travels from north to south to spend Tết with grandmother,
// and finds one golden banana at every stop.
import type { HouseItem } from './house';

/** Someone or something on a page: picture (or `mina`, `ba`), left %, top % and width % of it. */
export type Actor = [who: string, x: number, y: number, size: number];
export interface StoryPage {
  scene: string;
  text: string;
  actors: Actor[];
}

export interface Stop {
  id: string;
  name: string;
  /** Place on the map, see Journey.tsx. */
  at: [x: number, y: number];
  /** Finished rounds, in any lesson, before the road to here opens. */
  rounds: number;
  story: StoryPage[];
  /** Things to look behind for the golden banana, left % and top %. */
  hiding: Actor[];
  lessons: string[];
  souvenir: HouseItem;
}

const gift = (icon: string, name: string, kind: HouseItem['kind'] = 'thing'): HouseItem => ({
  icon,
  name,
  price: 0,
  kind,
});

export const INTRO: StoryPage[] = [
  {
    scene: 'hagiang',
    text: 'Đây là Mina. Mina là một bạn khỉ con rất tò mò và rất mê chuối.',
    actors: [
      ['mina', 50, 62, 26],
      ['banana', 72, 74, 11],
    ],
  },
  {
    scene: 'camau',
    text: 'Bà của Mina sống ở Cà Mau, xa thật là xa.',
    actors: [
      ['ba', 34, 66, 24],
      ['chicken', 62, 80, 11],
      ['duck', 75, 82, 9],
    ],
  },
  {
    scene: 'tet',
    text: 'Bà kể, nếu tìm đủ tám quả chuối vàng, cả nhà sẽ có một cái Tết thật vui.',
    actors: [
      ['ba', 32, 64, 24],
      ['golden-banana', 56, 40, 15],
      ['mina', 76, 68, 22],
    ],
  },
  {
    scene: 'hagiang',
    text: 'Thế là Mina đeo ba lô lên đường. Bé đi cùng Mina nhé!',
    actors: [
      ['mina', 46, 62, 26],
      ['backpack', 66, 72, 12],
      ['world-map', 26, 74, 12],
    ],
  },
];

export const STOPS: Stop[] = [
  {
    id: 'hagiang',
    name: 'Hà Giang',
    at: [28, 14],
    rounds: 0,
    story: [
      {
        scene: 'hagiang',
        text: 'Chào Hà Giang! Ở đây núi đá cao chạm tới mây.',
        actors: [['mina', 40, 64, 24]],
      },
      {
        scene: 'hagiang',
        text: 'Ruộng bậc thang uốn lượn như những bậc cầu thang khổng lồ.',
        actors: [
          ['water-buffalo', 30, 74, 17],
          ['mina', 68, 66, 22],
        ],
      },
      {
        scene: 'hagiang',
        text: 'Tiếng khèn vang khắp núi. Mina nhún nhảy theo điệu nhạc.',
        actors: [
          ['mina', 48, 64, 24],
          ['khen', 70, 62, 14],
          ['musical-notes', 28, 40, 11],
        ],
      },
    ],
    hiding: [
      ['cherry-blossom', 18, 78, 16],
      ['water-buffalo', 50, 72, 20],
      ['basket', 82, 78, 16],
    ],
    lessons: ['vn-things', 'vn-riddles'],
    souvenir: gift('khen', 'cái khèn'),
  },
  {
    id: 'hanoi',
    name: 'Hà Nội',
    at: [34, 38],
    rounds: 1,
    story: [
      {
        scene: 'hanoi',
        text: 'Đến Hà Nội rồi! Giữa hồ có Tháp Rùa cổ kính.',
        actors: [['mina', 24, 74, 22]],
      },
      {
        scene: 'hanoi',
        text: 'Ngày xưa, vua Lê Lợi được mượn một thanh gươm thần để giữ nước.',
        actors: [
          ['person-with-crown', 34, 76, 20],
          ['dagger', 56, 74, 15],
        ],
      },
      {
        scene: 'hanoi',
        text: 'Khi đất nước bình yên, Rùa Vàng nổi lên xin lại thanh gươm.',
        actors: [
          ['rua-vang', 56, 80, 24],
          ['dagger', 60, 58, 12],
          ['person-with-crown', 20, 76, 18],
        ],
      },
      {
        scene: 'hanoi',
        text: 'Vua trả gươm cho Rùa Vàng. Từ đó, hồ có tên là Hồ Gươm.',
        actors: [
          ['rua-vang', 66, 82, 20],
          ['mina', 30, 74, 22],
        ],
      },
    ],
    hiding: [
      ['steaming-bowl', 20, 80, 15],
      ['bicycle', 48, 80, 19],
      ['potted-plant', 78, 78, 15],
    ],
    lessons: ['vn-food', 'vn-rhymes'],
    souvenir: gift('rua-vang', 'bạn Rùa Vàng', 'friend'),
  },
  {
    id: 'halong',
    name: 'Hạ Long',
    at: [62, 40],
    rounds: 3,
    story: [
      {
        scene: 'halong',
        text: 'Mina đi thuyền trên vịnh Hạ Long. Biển xanh và mát quá!',
        actors: [['mina', 48, 74, 20]],
      },
      {
        scene: 'halong',
        text: 'Chuyện kể rằng, rồng mẹ và đàn rồng con bay xuống giúp người dân.',
        actors: [
          ['dragon', 42, 40, 30],
          ['dragon', 72, 34, 16],
          ['dragon', 16, 32, 14],
        ],
      },
      {
        scene: 'halong',
        text: 'Rồng phun ra ngọc quý. Ngọc rơi xuống biển, biến thành đảo đá.',
        actors: [
          ['dragon', 28, 36, 26],
          ['gem-stone', 52, 46, 9],
          ['gem-stone', 64, 60, 10],
          ['gem-stone', 76, 74, 11],
        ],
      },
      {
        scene: 'halong',
        text: 'Hạ Long nghĩa là rồng bay xuống. Tên đẹp quá, bé nhỉ?',
        actors: [
          ['mina', 34, 74, 20],
          ['dolphin', 70, 78, 16],
        ],
      },
    ],
    hiding: [
      ['spiral-shell', 18, 82, 14],
      ['crab', 50, 80, 16],
      ['thuyen-buom', 82, 74, 18],
    ],
    lessons: ['vn-jigsaw', 'sea'],
    souvenir: gift('thuyen-buom', 'thuyền buồm'),
  },
  {
    id: 'hue',
    name: 'Huế',
    at: [41, 78],
    rounds: 5,
    story: [
      {
        scene: 'hue',
        text: 'Chào xứ Huế! Ngày xưa, vua ở trong kinh thành này đây.',
        actors: [
          ['mina', 34, 76, 22],
          ['crown', 62, 78, 12],
        ],
      },
      {
        scene: 'hue',
        text: 'Ôi, trời mưa rồi! Mina ướt hết cả đầu.',
        actors: [
          ['cloud-with-rain', 48, 22, 24],
          ['mina', 48, 74, 22],
        ],
      },
      {
        scene: 'hue',
        text: 'Cô bán hàng tặng Mina một chiếc nón lá. Mina nói: Con cảm ơn cô ạ!',
        actors: [
          ['mina:non-la', 38, 74, 24],
          ['ao-dai', 72, 72, 18],
        ],
      },
    ],
    hiding: [
      ['lotus', 20, 80, 15],
      ['non-la', 50, 80, 18],
      ['umbrella', 80, 78, 16],
    ],
    lessons: ['vn-o-an-quan', 'manners'],
    souvenir: gift('non-la', 'nón lá', 'hat'),
  },
  {
    id: 'hoian',
    name: 'Hội An',
    at: [69, 90],
    rounds: 8,
    story: [
      {
        scene: 'hoian',
        text: 'Hội An về đêm lung linh ánh đèn. Đúng dịp Trung thu rồi!',
        actors: [
          ['mina', 36, 76, 22],
          ['den-ong-sao', 56, 74, 14],
        ],
      },
      {
        scene: 'hoian',
        text: 'Ngày xưa, chú Cuội có một cây đa thần, lá chữa được mọi bệnh.',
        actors: [
          ['deciduous-tree', 60, 62, 30],
          ['man-farmer', 34, 76, 18],
        ],
      },
      {
        scene: 'hoian',
        text: 'Một hôm cây đa bay lên trời. Chú Cuội bám vào rễ cây, bay tới tận cung trăng.',
        actors: [
          ['deciduous-tree', 66, 30, 21],
          ['man-farmer', 62, 55, 13],
        ],
      },
      {
        scene: 'hoian',
        text: 'Đêm trăng tròn, bé nhìn lên xem có thấy chú Cuội không nhé!',
        actors: [
          ['mina', 34, 76, 22],
          ['moon-cake', 58, 82, 12],
          ['rabbit', 76, 80, 13],
        ],
      },
    ],
    hiding: [
      ['red-paper-lantern', 20, 76, 15],
      ['moon-cake', 50, 82, 15],
      ['basket', 80, 78, 16],
    ],
    lessons: ['vn-lantern', 'vn-memory'],
    souvenir: gift('den-ong-sao', 'đèn ông sao'),
  },
  {
    id: 'taynguyen',
    name: 'Tây Nguyên',
    at: [42, 107],
    rounds: 11,
    story: [
      {
        scene: 'taynguyen',
        text: 'Tây Nguyên có đất đỏ, có nhà rông mái cao vút.',
        actors: [['mina', 36, 72, 22]],
      },
      {
        scene: 'taynguyen',
        text: 'Bạn voi chào Mina bằng cái vòi dài. Chào voi nhé!',
        actors: [
          ['elephant', 34, 70, 28],
          ['mina', 66, 74, 20],
        ],
      },
      {
        scene: 'taynguyen',
        text: 'Tối đến, mọi người đốt lửa, đánh cồng chiêng và cùng nhau nhảy múa.',
        actors: [
          ['fire', 50, 78, 14],
          ['chieng', 26, 72, 18],
          ['mina', 74, 72, 20],
        ],
      },
    ],
    hiding: [
      ['drum', 18, 78, 16],
      ['elephant', 48, 74, 24],
      ['rock', 80, 80, 16],
    ],
    lessons: ['vn-gongs', 'vn-road'],
    souvenir: gift('chieng', 'cái chiêng'),
  },
  {
    id: 'cantho',
    name: 'Cần Thơ',
    at: [49, 143],
    rounds: 15,
    story: [
      {
        scene: 'cantho',
        text: 'Sáng sớm ở Cần Thơ, thuyền bè tấp nập trên sông. Đây là chợ nổi!',
        actors: [['mina', 50, 76, 20]],
      },
      {
        scene: 'cantho',
        text: 'Thuyền bán thứ gì thì treo thứ đó lên cây sào cho mọi người nhìn thấy.',
        actors: [
          ['pineapple', 30, 78, 12],
          ['mango', 48, 80, 11],
          ['watermelon', 66, 80, 12],
        ],
      },
      {
        scene: 'cantho',
        text: 'Mina mua một giỏ trái cây để biếu bà. Thơm quá đi thôi!',
        actors: [
          ['mina', 36, 74, 22],
          ['gio-trai-cay', 62, 78, 17],
        ],
      },
    ],
    hiding: [
      ['coconut', 18, 82, 14],
      ['gio-trai-cay', 50, 78, 18],
      ['pineapple', 82, 78, 14],
    ],
    lessons: ['vn-market', 'fruits'],
    souvenir: gift('gio-trai-cay', 'giỏ trái cây'),
  },
  {
    id: 'camau',
    name: 'Cà Mau',
    at: [20, 158],
    rounds: 20,
    story: [
      {
        scene: 'camau',
        text: 'Tới Cà Mau rồi, nơi tận cùng phía nam của đất liền!',
        actors: [
          ['mina', 34, 74, 22],
          ['crab', 72, 84, 11],
        ],
      },
      {
        scene: 'camau',
        text: 'Bà ơi! Mina chạy thật nhanh tới ôm bà.',
        actors: [
          ['ba', 40, 70, 24],
          ['mina', 60, 74, 20],
          ['red-heart', 50, 36, 11],
        ],
      },
      {
        scene: 'tet',
        text: 'Cả nhà gói bánh, cắm hoa mai và chúc nhau năm mới vui khỏe.',
        actors: [
          ['cay-mai', 14, 66, 18],
          ['ba', 38, 66, 22],
          ['mina', 62, 70, 20],
          ['banh-chung', 82, 82, 12],
        ],
      },
    ],
    hiding: [
      ['cay-mai', 20, 72, 18],
      ['banh-chung', 50, 80, 16],
      ['cay-quat', 80, 72, 18],
    ],
    lessons: ['vn-tet', 'vn-tet-hunt'],
    souvenir: gift('cay-mai', 'cây mai'),
  },
];

/** Shown and read after the last golden banana. */
export const ENDING: StoryPage = {
  scene: 'tet',
  text: 'Đủ tám quả chuối vàng rồi! Cảm ơn bé đã đi cùng Mina. Chúc mừng năm mới!',
  actors: [
    ['ba', 26, 66, 22],
    ['mina', 50, 68, 22],
    ['golden-banana', 72, 74, 15],
    ['fireworks', 50, 26, 17],
    ['cay-mai', 88, 62, 17],
  ],
};

export const SOUVENIRS = STOPS.map((s) => s.souvenir);
export const stopOf = (lessonId: string) => STOPS.find((s) => s.lessons.includes(lessonId));

export const HUNT = 'Chuối vàng trốn ở đâu nhỉ? Bé tìm giúp Mina nhé!';
export const NOT_HERE = 'Không có ở đây rồi. Bé tìm chỗ khác nhé!';
export const FOUND = 'A, chuối vàng đây rồi! Mina tặng bé một món quà lưu niệm.';
export const NEXT_STOP = 'Đi tiếp thôi! Bé chọn chặng mới trên bản đồ nhé!';
export const MORE_ROUNDS = 'Bé chơi thêm vài bài nữa, rồi mình đi tiếp nhé!';

/** What Mina says when the child taps it on the home page. */
export const MINA_SAYS = [
  'Chào bé! Mình là Mina đây!',
  'Hôm nay mình học gì nhỉ?',
  'Mina đói bụng quá! Bé có chuối không?',
  'Mina thích chơi với bé lắm!',
  'Ha ha! Mina buồn cười quá!',
  'Bé ơi, đi du lịch với Mina nhé!',
];

/** Every sentence of the journey that is read aloud. */
export const sentences = () => [
  ...[...INTRO, ...STOPS.flatMap((s) => s.story), ENDING].map((p) => p.text),
  ...MINA_SAYS,
  HUNT,
  NOT_HERE,
  FOUND,
  NEXT_STOP,
  MORE_ROUNDS,
];
