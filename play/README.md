# Bé vui học

Bản rút gọn của AI Kids để chơi ngay trên GitHub Pages: không máy chủ, không đăng nhập. Tiến độ lưu trong `localStorage` của trình duyệt, không gửi đi đâu.

Địa chỉ sau khi bật Pages: https://tdthung123.github.io/Monkey/

## Bật GitHub Pages (một lần)

1. Vào **Settings > Pages** của repo, mục **Source** chọn **GitHub Actions**.
2. Gộp thay đổi vào `main`. Workflow `play-pages` tự kiểm tra và đăng trang.

Mỗi lần đăng, trang tự tải bản mới ở phía sau rồi tự mở lại khi bé không đang chơi dở (`src/sw.js`, `src/update.ts`).

## Chạy trên máy

```bash
cd play
npm ci
npm run dev      # mở http://localhost:5173
npm test         # kiểm tra mọi câu hỏi có đáp án, hình và tiếng
npm run build    # ra thư mục dist/
```

## Sửa nội dung

- Từ vựng, chữ cái, hình dán: `src/content/vocab.ts`
- Bài học và trò chơi: `src/content/lessons.ts`; hình nối điểm, tô màu, mê cung: `src/content/puzzles.ts`
- Cảnh nền và con vật của từng chủ đề: `src/worlds.ts`
- Chuyến đi của Mina (truyện, bản đồ, quà lưu niệm): `src/content/journey.ts`; trò chơi và đồng dao của từng chặng:
  `src/content/vietnam.ts`; hình tự vẽ: `src/content/vietnam-art.ts`
- Đồ trong nhà Mina, giá và đồ chơi thưởng: `src/content/house.ts`

Đừng đổi `id` của bài học đã có: tiến độ của bé lưu theo `id` đó.

Các câu hỏi được trộn ngẫu nhiên mỗi lần chơi. Sau khi thêm hình mới, chạy `npm run icons`. Sau khi thêm hoặc sửa câu nói, tạo lại tiếng theo hướng dẫn ở đầu `scripts/make-audio.py`; `npm test` sẽ báo câu nào còn thiếu tiếng.

Một phần trình chạy trò chơi trong `src/engine/` lấy từ `frontend/src/features/learning/engine/` của bản đầy đủ (nhánh `sprint-10-legal`).

## Nguồn

- Chủ đề bài học theo Chương trình giáo dục mầm non (01/VBHN-BGDĐT). Câu hỏi chưa được giáo viên mầm non duyệt.
- Hình: [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) của Microsoft, giấy phép MIT.
- Tiếng: giọng Piper `vi_VN-vais1000-medium`, huấn luyện từ VAIS-1000, giấy phép CC BY 4.0.
- Phông chữ: Nunito và Be Vietnam Pro, giấy phép OFL.
