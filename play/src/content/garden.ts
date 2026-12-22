/** What the child can plant: icon and name. */
export const SEEDS: Array<[icon: string, name: string]> = [
  ['sunflower', 'hoa hướng dương'],
  ['strawberry', 'dâu tây'],
  ['carrot', 'cà rốt'],
  ['tulip', 'hoa tu líp'],
  ['watermelon', 'dưa hấu'],
  ['ear-of-corn', 'bắp ngô'],
];
export const PLOTS = 6;
/** Watered on this many different days, a plant is ready. */
export const GROWN = 3;
export const HARVEST_BANANAS = 3;

export const GARDEN_HELLO = 'Đây là vườn của bé! Mỗi ngày bé tưới một lần, cây sẽ lớn dần nhé!';
export const CHOOSE_SEED = 'Bé muốn trồng cây gì?';
export const WATERED = 'Cây uống no nước rồi! Ngày mai bé lại tưới nhé!';
export const HARVESTED = 'Bé thu hoạch được rồi! Giỏi quá!';
export const gardenSentences = () => [GARDEN_HELLO, CHOOSE_SEED, WATERED, HARVESTED];
