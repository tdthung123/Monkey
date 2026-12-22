export interface Season {
  id: 'noel' | 'tet' | 'trungthu' | 'thieunhi' | 'khaigiang';
  name: string;
  /** Worn while the child has not chosen a hat. */
  hat?: string;
  /** In Mina's hand. */
  prop: string;
  hello: string;
  /** Falls slowly over the home page. */
  falling: string[];
}

const SEASONS: Record<Season['id'], Season> = {
  noel: {
    id: 'noel',
    name: 'Giáng sinh an lành',
    hat: 'mu-noel',
    prop: 'wrapped-gift',
    hello: 'Giáng sinh vui vẻ, bé nhé!',
    falling: ['snowflake', 'snowflake', 'star'],
  },
  tet: {
    id: 'tet',
    name: 'Chúc mừng năm mới',
    hat: 'khan-dong',
    prop: 'red-envelope',
    hello: 'Chúc mừng năm mới! Mina chúc bé hay ăn chóng lớn!',
    falling: ['hoa-mai', 'cherry-blossom'],
  },
  trungthu: {
    id: 'trungthu',
    name: 'Trung thu vui vẻ',
    prop: 'den-ong-sao',
    hello: 'Trung thu rồi! Mình cùng rước đèn nhé!',
    falling: ['star', 'red-paper-lantern'],
  },
  thieunhi: {
    id: 'thieunhi',
    name: 'Ngày của các bé',
    hat: 'mu-tiec',
    prop: 'balloon',
    hello: 'Chúc mừng ngày Quốc tế Thiếu nhi!',
    falling: ['balloon', 'star'],
  },
  khaigiang: {
    id: 'khaigiang',
    name: 'Chào năm học mới',
    hat: 'graduation-cap',
    prop: 'open-book',
    hello: 'Năm học mới rồi! Mình cùng học thật vui nhé!',
    falling: ['pencil', 'star'],
  },
};

/** First day of the lunar year, and the full moon of the eighth lunar month, in Vietnam. */
const TET =
  '2027-02-06 2028-01-26 2029-02-13 2030-02-02 2031-01-23 2032-02-11 2033-01-31 2034-02-19 2035-02-08 2036-01-28';
const MID_AUTUMN =
  '2026-09-25 2027-09-15 2028-10-03 2029-09-22 2030-09-12 2031-10-01 2032-09-19 2033-09-08 2034-09-27 2035-09-16';

const DAY_MS = 24 * 60 * 60 * 1000;
const near = (today: Date, days: string, before: number, after: number) =>
  days.split(' ').some((day) => {
    const [y, m, d] = day.split('-').map(Number);
    const distance = Math.round((today.getTime() - new Date(y, m - 1, d, 12).getTime()) / DAY_MS);
    return distance >= -before && distance <= after;
  });

export function seasonOf(date: Date): Season | null {
  const at = (date.getMonth() + 1) * 100 + date.getDate();
  if (near(date, TET, 14, 7)) return SEASONS.tet;
  if (near(date, MID_AUTUMN, 10, 1)) return SEASONS.trungthu;
  if (at >= 1215 && at <= 1226) return SEASONS.noel;
  if (at >= 528 && at <= 603) return SEASONS.thieunhi;
  if (at >= 901 && at <= 910) return SEASONS.khaigiang;
  return null;
}
export const allSeasons = () => Object.values(SEASONS);
