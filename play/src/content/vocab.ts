/** [icon in icons.json, spoken name] */
export type Word = readonly [icon: string, name: string];

export const FARM: Word[] = [
  ['cat', 'con mèo'],
  ['dog', 'con chó'],
  ['chicken', 'con gà'],
  ['duck', 'con vịt'],
  ['pig', 'con lợn'],
  ['cow', 'con bò'],
  ['water-buffalo', 'con trâu'],
  ['horse', 'con ngựa'],
  ['goat', 'con dê'],
  ['rabbit', 'con thỏ'],
];
export const WILD: Word[] = [
  ['elephant', 'con voi'],
  ['tiger', 'con hổ'],
  ['lion', 'con sư tử'],
  ['monkey', 'con khỉ'],
  ['bear', 'con gấu'],
  ['giraffe', 'con hươu cao cổ'],
  ['zebra', 'con ngựa vằn'],
  ['fox', 'con cáo'],
  ['panda', 'con gấu trúc'],
  ['kangaroo', 'con chuột túi'],
];
export const SEA: Word[] = [
  ['octopus', 'con bạch tuộc'],
  ['crab', 'con cua'],
  ['shrimp', 'con tôm'],
  ['dolphin', 'con cá heo'],
  ['spouting-whale', 'con cá voi'],
  ['shark', 'con cá mập'],
  ['jellyfish', 'con sứa'],
  ['seal', 'con hải cẩu'],
];
export const SMALL: Word[] = [
  ['butterfly', 'con bướm'],
  ['honeybee', 'con ong'],
  ['ant', 'con kiến'],
  ['snail', 'con ốc sên'],
  ['lady-beetle', 'con bọ rùa'],
  ['spider', 'con nhện'],
  ['frog', 'con ếch'],
  ['turtle', 'con rùa'],
];
export const FRUITS: Word[] = [
  ['red-apple', 'quả táo'],
  ['banana', 'quả chuối'],
  ['tangerine', 'quả cam'],
  ['grapes', 'chùm nho'],
  ['watermelon', 'quả dưa hấu'],
  ['pineapple', 'quả dứa'],
  ['mango', 'quả xoài'],
  ['strawberry', 'quả dâu tây'],
  ['lemon', 'quả chanh'],
  ['coconut', 'quả dừa'],
];
export const VEGETABLES: Word[] = [
  ['carrot', 'củ cà rốt'],
  ['ear-of-corn', 'bắp ngô'],
  ['tomato', 'quả cà chua'],
  ['cucumber', 'quả dưa chuột'],
  ['potato', 'củ khoai tây'],
  ['eggplant', 'quả cà tím'],
  ['leafy-green', 'rau cải'],
  ['onion', 'củ hành tây'],
];
export const VEHICLES: Word[] = [
  ['automobile', 'xe ô tô'],
  ['bus', 'xe buýt'],
  ['bicycle', 'xe đạp'],
  ['motor-scooter', 'xe máy'],
  ['locomotive', 'tàu hỏa'],
  ['airplane', 'máy bay'],
  ['sailboat', 'thuyền buồm'],
  ['helicopter', 'máy bay trực thăng'],
  ['fire-engine', 'xe cứu hỏa'],
  ['ambulance', 'xe cứu thương'],
];
export const HOME: Word[] = [
  ['chair', 'cái ghế'],
  ['bed', 'cái giường'],
  ['television', 'cái ti vi'],
  ['alarm-clock', 'cái đồng hồ'],
  ['spoon', 'cái thìa'],
  ['broom', 'cái chổi'],
  ['toothbrush', 'bàn chải đánh răng'],
  ['umbrella', 'cái ô'],
  ['key', 'cái chìa khóa'],
  ['light-bulb', 'cái bóng đèn'],
];
export const JOBS: Array<readonly [icon: string, name: string, tool: string]> = [
  ['woman-health-worker', 'bác sĩ', 'stethoscope'],
  ['woman-teacher', 'cô giáo', 'open-book'],
  ['man-farmer', 'bác nông dân', 'sheaf-of-rice'],
  ['man-cook', 'đầu bếp', 'cooking'],
  ['man-firefighter', 'lính cứu hỏa', 'fire-extinguisher'],
  ['man-police-officer', 'chú công an', 'police-car'],
  ['woman-pilot', 'phi công', 'airplane'],
  ['woman-artist', 'họa sĩ', 'artist-palette'],
];
export const BODY: Word[] = [
  ['eye', 'con mắt'],
  ['ear', 'cái tai'],
  ['nose', 'cái mũi'],
  ['mouth', 'cái miệng'],
  ['tooth', 'cái răng'],
  ['tongue', 'cái lưỡi'],
  ['raised-hand', 'bàn tay'],
  ['foot', 'bàn chân'],
];
export const WEATHER: Word[] = [
  ['sun', 'trời nắng'],
  ['cloud-with-rain', 'trời mưa'],
  ['wind-face', 'gió thổi'],
  ['snowflake', 'tuyết rơi'],
  ['rainbow', 'cầu vồng'],
  ['cloud-with-lightning', 'sấm sét'],
];
export const EMOTIONS: Word[] = [
  ['smiling-face-with-smiling-eyes', 'vui vẻ'],
  ['crying-face', 'buồn'],
  ['pouting-face', 'tức giận'],
  ['fearful-face', 'sợ hãi'],
  ['astonished-face', 'ngạc nhiên'],
];

/** The 29 letters: [letter, sound read aloud, word shown, words read aloud, icon]. Each word contains the letter. */
export const LETTERS: Array<
  readonly [letter: string, sound: string, word: string, spoken: string, icon: string]
> = [
  ['a', 'a', 'áo', 'cái áo', 't-shirt'],
  ['ă', 'á', 'trăng', 'mặt trăng', 'crescent-moon'],
  ['â', 'ớ', 'ấm trà', 'ấm trà', 'teapot'],
  ['b', 'bờ', 'bướm', 'con bướm', 'butterfly'],
  ['c', 'cờ', 'cá', 'con cá', 'tropical-fish'],
  ['d', 'dờ', 'dê', 'con dê', 'goat'],
  ['đ', 'đờ', 'đèn', 'cái đèn', 'light-bulb'],
  ['e', 'e', 'em bé', 'em bé', 'baby'],
  ['ê', 'ê', 'ếch', 'con ếch', 'frog'],
  ['g', 'gờ', 'gà', 'con gà', 'chicken'],
  ['h', 'hờ', 'hoa', 'bông hoa', 'cherry-blossom'],
  ['i', 'i', 'khỉ', 'con khỉ', 'monkey'],
  ['k', 'ca', 'kem', 'que kem', 'soft-ice-cream'],
  ['l', 'lờ', 'lá', 'chiếc lá', 'leaf-fluttering-in-wind'],
  ['m', 'mờ', 'mèo', 'con mèo', 'cat'],
  ['n', 'nờ', 'nấm', 'cây nấm', 'mushroom'],
  ['o', 'o', 'ong', 'con ong', 'honeybee'],
  ['ô', 'ô', 'ô tô', 'xe ô tô', 'automobile'],
  ['ơ', 'ơ', 'nơ', 'cái nơ', 'ribbon'],
  ['p', 'pờ', 'pin', 'cục pin', 'battery'],
  ['q', 'quy', 'quà', 'hộp quà', 'wrapped-gift'],
  ['r', 'rờ', 'rùa', 'con rùa', 'turtle'],
  ['s', 'sờ', 'sao', 'ngôi sao', 'star'],
  ['t', 'tờ', 'táo', 'quả táo', 'red-apple'],
  ['u', 'u', 'đu quay', 'cái đu quay', 'ferris-wheel'],
  ['ư', 'ư', 'sư tử', 'con sư tử', 'lion'],
  ['v', 'vờ', 'voi', 'con voi', 'elephant'],
  ['x', 'xờ', 'xe đạp', 'xe đạp', 'bicycle'],
  ['y', 'i dài', 'máy bay', 'máy bay', 'airplane'],
];

export const STICKERS = [
  'glowing-star',
  'rocket',
  'unicorn',
  'balloon',
  'sun-with-face',
  'rainbow',
  'tulip',
  'teddy-bear',
  'kite',
  'cupcake',
  'crown',
  'soccer-ball',
  'penguin',
  'sauropod',
  'sunflower',
  'lollipop',
  'trophy',
  'robot',
  'parrot',
  'koala',
  'guitar',
  'castle',
  'doughnut',
  'party-popper',
];

export const ICON_NAMES: Record<string, string> = Object.fromEntries(
  [FARM, WILD, SEA, SMALL, FRUITS, VEGETABLES, VEHICLES, HOME, BODY, WEATHER, EMOTIONS, JOBS]
    .flat()
    .map((w) => [w[0], w[1]]),
);
