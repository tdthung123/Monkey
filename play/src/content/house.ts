/** Things for the monkey's house. Paid with bananas, or found in a gift. */
export interface HouseItem {
  icon: string;
  name: string;
  price: number;
  /** `hat` and `face` are worn by the monkey, the rest stands in the room. */
  kind: 'hat' | 'face' | 'friend' | 'thing';
}

export const HOUSE_ITEMS: HouseItem[] = [
  { icon: 'billed-cap', name: 'mũ lưỡi trai', price: 4, kind: 'hat' },
  { icon: 'womans-hat', name: 'mũ rộng vành', price: 6, kind: 'hat' },
  { icon: 'top-hat', name: 'mũ ảo thuật', price: 8, kind: 'hat' },
  { icon: 'graduation-cap', name: 'mũ cử nhân', price: 10, kind: 'hat' },
  { icon: 'crown', name: 'vương miện', price: 15, kind: 'hat' },
  { icon: 'glasses', name: 'kính mắt', price: 4, kind: 'face' },
  { icon: 'sunglasses', name: 'kính râm', price: 6, kind: 'face' },
  { icon: 'balloon', name: 'bóng bay', price: 3, kind: 'thing' },
  { icon: 'soccer-ball', name: 'quả bóng đá', price: 3, kind: 'thing' },
  { icon: 'potted-plant', name: 'chậu cây', price: 4, kind: 'thing' },
  { icon: 'teddy-bear', name: 'gấu bông', price: 5, kind: 'thing' },
  { icon: 'framed-picture', name: 'bức tranh', price: 5, kind: 'thing' },
  { icon: 'drum', name: 'cái trống', price: 6, kind: 'thing' },
  { icon: 'guitar', name: 'đàn ghi ta', price: 7, kind: 'thing' },
  { icon: 'television', name: 'ti vi', price: 8, kind: 'thing' },
  { icon: 'bed', name: 'cái giường', price: 8, kind: 'thing' },
  { icon: 'couch-and-lamp', name: 'ghế và đèn', price: 9, kind: 'thing' },
  { icon: 'birthday-cake', name: 'bánh sinh nhật', price: 9, kind: 'thing' },
  { icon: 'christmas-tree', name: 'cây thông', price: 10, kind: 'thing' },
  { icon: 'playground-slide', name: 'cầu trượt', price: 12, kind: 'thing' },
  { icon: 'carousel-horse', name: 'ngựa gỗ', price: 12, kind: 'thing' },
  { icon: 'rocket', name: 'tên lửa', price: 14, kind: 'thing' },
  { icon: 'hatching-chick', name: 'gà con', price: 6, kind: 'friend' },
  { icon: 'cat', name: 'bạn mèo', price: 8, kind: 'friend' },
  { icon: 'dog', name: 'bạn chó', price: 8, kind: 'friend' },
  { icon: 'rabbit', name: 'bạn thỏ', price: 8, kind: 'friend' },
  { icon: 'penguin', name: 'bạn cánh cụt', price: 10, kind: 'friend' },
  { icon: 'panda', name: 'bạn gấu trúc', price: 10, kind: 'friend' },
  { icon: 'robot', name: 'bạn người máy', price: 12, kind: 'friend' },
  { icon: 'sauropod', name: 'bạn khủng long', price: 15, kind: 'friend' },
  { icon: 'dragon', name: 'bạn rồng', price: 18, kind: 'friend' },
  { icon: 'unicorn', name: 'bạn ngựa một sừng', price: 18, kind: 'friend' },
];

export const isWorn = (item: HouseItem) => item.kind === 'hat' || item.kind === 'face';

/** Toys in the house open after this many finished rounds. */
export const TOYS = {
  bubbles: { rounds: 3, icon: 'bubbles', name: 'Bong bóng' },
  piano: { rounds: 6, icon: 'musical-keyboard', name: 'Đàn' },
  drawing: { rounds: 10, icon: 'artist-palette', name: 'Bảng vẽ' },
};
export type Toy = keyof typeof TOYS;
