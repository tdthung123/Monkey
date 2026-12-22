const STRINGS = {
  'runner.done': 'Xong rồi',
  'runner.next': 'Tiếp tục',
  'runner.countThese': 'Đếm các hình này',
  'runner.tapToCount': 'Chạm vào từng hình để đếm',
  'runner.matchFrom': 'Hình cần nối',
  'runner.matchTo': 'Nối vào đây',
  'runner.itemsToSort': 'Các hình cần xếp',
  'runner.memoryCards': 'Các thẻ',
  'runner.cardNumber': 'Thẻ số {{n}}',
  'runner.foundOf': 'Đã tìm được {{found}}/{{total}}',
  'runner.pictureA': 'Hình thứ nhất',
  'runner.pictureB': 'Hình thứ hai (chạm vào chỗ khác)',
  'runner.board': 'Khung ghép hình',
  'runner.slot': 'Ô số {{n}}',
  'runner.pieces': 'Các mảnh ghép',
  'runner.piece': 'Mảnh số {{n}}',
  'runner.listenAgain': 'Nghe lại',
  'runner.progress': 'Câu {{n}} trên {{total}}',
};

export function t(key: keyof typeof STRINGS, vars: Record<string, number> = {}): string {
  return STRINGS[key].replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(vars[name] ?? ''));
}
