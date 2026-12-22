# Bé vui học

Bản rút gọn của AI Kids để chơi ngay trên GitHub Pages: không máy chủ, không đăng nhập. Tiến độ của từng bé lưu trong `localStorage` của trình duyệt, tranh vẽ lưu trong `IndexedDB`; không gửi đi đâu.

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

## Nhiều bé, ngày lễ, giờ nghỉ

- `src/profiles.ts`: danh sách bé trên máy. Bé đầu tiên dùng khóa cũ `be-vui-hoc.v1`, nên tiến độ có từ trước vẫn còn.
- `src/content/daily.ts`: nhiệm vụ và điều bất ngờ mỗi ngày. Câu nào đọc lên cũng phải có trong `dailySentences()`.
- `src/season.ts`: ngày lễ và đồ của Mina. Ngày Tết và Trung thu theo âm lịch được ghi sẵn đến đầu năm 2036.
- `src/rest.ts`: đếm giờ chơi và giờ nghỉ, riêng cho từng bé. Cài đặt chung cho cả máy của bản cũ vẫn có hiệu lực cho đến khi đổi riêng.
- `src/pin.ts`, `src/PinForms.tsx`: mã 4 số của phụ huynh từng bé. Quên mã thì xin đặt lại và chờ một ngày. Mã chỉ để trẻ không tự vào, không phải khóa bảo mật.

## Lần đầu vào, chia sẻ, âm nhạc

- `src/WelcomePage.tsx` chào bé mới; `src/content/ages.ts` xếp bài theo tuổi để gợi ý (gợi ý thôi, bài nào cũng mở).
- `src/AboutPage.tsx` (`#/about`) giới thiệu cho bố mẹ.
- `public/share/`: `link.jpg` hiện khi gửi đường dẫn, `1.jpg`–`3.jpg` hiện trong khung cài đặt của Android. Đổi tên repo hoặc tên miền thì sửa địa chỉ `og:` trong `index.html`.
- `src/music.ts`: nhạc nền do trình duyệt tự chơi từng nốt, không có tệp nhạc.

## Khu vui chơi, vườn, độ khó

- `src/content/fun.ts` và `src/engine/{Run,Cook,Fish,Rhythm,Stack,Dress}.tsx`: sáu trò trong Khu vui chơi. Thêm món ăn, bài nhạc hay thời tiết thì sửa ở `fun.ts`.
- `src/GardenPage.tsx`, `src/content/garden.ts`: cây lớn một bậc mỗi ngày được tưới, bỏ ngày nào cũng không héo.
- Mỗi trò phải nằm gọn trong màn hình 360×640, 740×360 (điện thoại xoay ngang) và 1366×650: khi kéo thả trang không tự cuộn, nên chỗ thả phải luôn nhìn thấy được.
- `src/engine/strokes.ts`: nét viết của từng chữ và số trong trò tô chữ, tô số, đo theo phông Nunito đậm 800. Đổi phông hoặc thêm chữ thì sửa ở đây.
- `src/pace.ts`: tốc độ của trò chuyển động và màn nên chơi, theo tuổi và kết quả lần trước.

## Chơi cùng bố mẹ

- `src/content/duo.ts`: danh sách trò, luật chơi và mọi câu nói. Thêm hình để diễn, câu hỏi, động tác hay đề vẽ thì sửa ở đây.
- `src/duo/*.tsx`: mỗi trò một tệp. Bé được lợi một chút trong kéo co (`pullOf`).

## Trang chủ, sao lưu

- `src/content/today.ts`: ba thứ nổi bật mỗi ngày trên trang chủ, theo ngày và tuổi của bé. Các nơi khác ở phần “Đi đâu nữa nào?”; bài học theo chủ đề ở `#/lessons`.
- `src/backup.ts`, `src/BackupSection.tsx`: lưu một bé ra tệp `.json` và lấy lại. Tệp không chứa mã của phụ huynh. Thêm trường mới vào `Progress` thì thêm vào `tidy()` để tệp hỏng không làm hỏng trang.

## Nguồn

- Chủ đề bài học theo Chương trình giáo dục mầm non (01/VBHN-BGDĐT). Câu hỏi chưa được giáo viên mầm non duyệt.
- Hình: [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) của Microsoft, giấy phép MIT.
- Tiếng: giọng Piper `vi_VN-vais1000-medium`, huấn luyện từ VAIS-1000, giấy phép CC BY 4.0.
- Phông chữ: Nunito và Be Vietnam Pro, giấy phép OFL.
