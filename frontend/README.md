# AI Kids – Frontend

React 19 + Vite 8 + TypeScript 6, React Router 8, Tailwind CSS 4, TanStack Query, Axios,
React Hook Form + Zod, i18next (vi/en), Lucide. Tests: Vitest + Testing Library + MSW.

## Chạy

Cần Node ≥ 22.22 và backend chạy ở `http://localhost:8000` (xem `backend/README.md`).

```bash
cd frontend
npm ci
cp .env.example .env.local   # tùy chọn; không chứa bí mật nào
npm run dev                  # http://localhost:5173
```

Vite chuyển tiếp `/api` sang Django, nên cookie refresh (`HttpOnly`, `SameSite=Strict`,
`path=/api/v1/auth`) luôn cùng nguồn. Hoặc chạy cả hệ thống: `docker compose -f infra/docker-compose.yml up`.

Biến môi trường (đều công khai, nằm trong bundle): `VITE_API_BASE_URL` (mặc định `/api/v1`),
`VITE_DEV_API_PROXY` (chỉ dev), `VITE_SUPPORT_EMAIL` (để trống thì dùng email hỗ trợ chủ dự án cung cấp, khai báo trong `src/lib/config.ts`).

## Kiểm tra

```bash
npm run lint        # ESLint (cấm dangerouslySetInnerHTML, innerHTML)
npm run typecheck
npm test            # Vitest
npm run format:check
npm run build
```

CI: `.github/workflows/frontend-ci.yml` chạy các lệnh trên.

## Cấu trúc

```
src/
├── app/               # providers, query client, bản đồ URL (routes.tsx, tách mã theo khu vực)
├── design-system/     # Button, TextField, PasswordField, Checkbox, Card, Alert, Badge, Modal,
│                      # Toast, Skeleton, EmptyState, ErrorState, Spinner, Logo
├── features/auth/     # AuthProvider, guards (RequireRole, RequireChildMode, GuestOnly)
├── features/child/    # ChildLayout (toàn màn hình, tắt/bật tiếng, báo mất mạng), ParentGate,
│                      # PlayRun (chơi + gửi kết quả + màn hoàn thành), màn nghỉ, màn bắt đầu
├── features/learning/ # 8 trình chạy (engine/), ActivityPlayer, âm thanh, hàng đợi offline
├── i18n/              # vi.json, en.json (test đảm bảo hai file cùng khóa)
├── layouts/           # PublicLayout, AuthLayout, AppShell (sidebar / thanh dưới / ngăn kéo)
├── pages/             # public, auth, parent, teacher, admin, child
├── services/api/      # axios client, lỗi thống nhất, phiên, endpoints, kiểu dữ liệu
└── test/              # MSW server, tiện ích render
```

## Token và lỗi

- Access token (15 phút) chỉ ở bộ nhớ JS. Khi tải trang, `AuthProvider` gọi `/auth/refresh`
  (cookie) để khôi phục phiên.
- Gặp 401: interceptor gọi `/auth/refresh` **một lần**, các request khác xếp hàng chờ rồi chạy lại.
  Refresh thất bại → về trạng thái chưa đăng nhập, thông báo "Phiên đăng nhập đã hết hạn".
- Chế độ trẻ: child token (4 giờ, chỉ dùng cho `/child/*`) lưu ở `localStorage` để tải lại trang
  vẫn ở chế độ trẻ; token phụ huynh bị xóa khỏi bộ nhớ. Backend từ chối `/auth/refresh` trong lúc
  chế độ trẻ đang mở, nên chỉ có cổng PIN mới đưa về khu vực phụ huynh. Quên PIN: đăng nhập lại bằng mật khẩu.
- Mọi lỗi API được chuẩn hóa thành `ApiError {status, code, message, details, requestId}`; lỗi
  kiểm tra dữ liệu được gắn vào đúng ô của form, lỗi mạng/máy chủ có thông điệp tiếng Việt dễ hiểu.
- Mọi màn hình dữ liệu có đủ trạng thái: đang tải (skeleton), rỗng, lỗi + "Thử lại", toast.

## URL

| URL                                                                                                                                     | Màn hình                                                                                                         |
| --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `/`, `/danh-cho-phu-huynh`, `/danh-cho-giao-vien`, `/chinh-sach-quyen-rieng-tu`, `/dieu-khoan`, `/hoi-dap`                              | S-01 → S-06                                                                                                      |
| `/dang-nhap`, `/dang-ky`, `/dang-ky-giao-vien`, `/kiem-tra-email`, `/xac-minh-email`, `/quen-mat-khau`, `/dat-lai-mat-khau`             | S-10 → S-15                                                                                                      |
| `/giao-vien/cho-xac-minh`                                                                                                               | S-16                                                                                                             |
| `/phu-huynh`, `/phu-huynh/cho-be-hoc`                                                                                                   | Phụ huynh: trang chủ, mở chế độ trẻ                                                                              |
| `/phu-huynh/bat-dau`, `/phu-huynh/tre`, `/tre/them`, `/tre/:id`, `/tre/:id/sua`, `/tre/:id/luot-hoc/:resultId`                          | Phụ huynh: bắt đầu (PIN, đồng ý, hồ sơ trẻ), danh sách trẻ, tiến độ có biểu đồ, chi tiết lượt học                |
| `/phu-huynh/hoat-dong`, `/giao-vien`, `/loi-moi`, `/thong-bao`, `/cai-dat`, `/quyen-rieng-tu`                                           | Phụ huynh: hoạt động tại nhà, giáo viên và quyền chia sẻ, lời mời, thông báo, cài đặt, quyền riêng tư và dữ liệu |
| `/giao-vien`, `/giao-vien/lop/:id` (`?tab=members\|invite\|assignments\|report`)                                                        | Giáo viên: danh sách lớp, lớp (trẻ, mời, bài giao, báo cáo)                                                      |
| `/giao-vien/lop/:id/giao-bai`, `/bai-giao/:assignmentId`, `/tre/:childId`, `/tre/:childId/luot-hoc/:resultId`, `/in-ma-lop`             | Giáo viên: giao bài (xem trước, chạy thử), kết quả bài giao, tiến độ một trẻ, in mã lớp                          |
| `/giao-vien/hoat-dong`, `/thong-bao`, `/ho-so`, `/cai-dat`                                                                              | Giáo viên: hoạt động tại nhà, thông báo, hồ sơ, cài đặt                                                          |
| `/quan-tri`, `/nguoi-dung`, `/tre`                                                                                                      | Quản trị: bảng điều khiển, người dùng và xác minh giáo viên, tra cứu hồ sơ trẻ                                   |
| `/quan-tri/duyet`, `/linh-vuc`, `/bai-hoc(/moi\|/:id)`, `/tro-choi(/moi\|/:id)`, `/hoat-dong-tai-nha(/moi\|/:id)`, `/cam-xuc`, `/media` | Quản trị nội dung: hàng chờ duyệt, lĩnh vực và kỹ năng, soạn bài học/trò chơi/hoạt động, cảm xúc, thư viện media |
| `/quan-tri/yeu-cau-du-lieu`, `/nhat-ky`, `/bao-cao`, `/cai-dat`                                                                         | Quản trị cấp cao: yêu cầu dữ liệu, nhật ký, báo cáo sử dụng                                                      |
| `/be`                                                                                                                                   | S-41, S-50                                                                                                       |
| `/be/chu-de`, `/be/chu-de/:code`                                                                                                        | S-42, S-43                                                                                                       |
| `/be/bai-hoc/:id` (`?giao=` bài được giao)                                                                                              | S-44, S-47, S-49                                                                                                 |
| `/be/tro-choi/:id` (`?man=` mở thẳng một màn)                                                                                           | S-45, S-47, S-49                                                                                                 |
| `/be/cam-xuc`, `/be/bo-suu-tap`, `/be/bai-duoc-giao`                                                                                    | S-46, S-48, S-41                                                                                                 |

`/xac-minh-email`, `/dat-lai-mat-khau`, `/dieu-khoan`, `/chinh-sach-quyen-rieng-tu` được backend dùng trong
email và cấu hình, không được đổi.

## Chế độ trẻ (Sprint 5)

- **8 trình chạy** dùng chung cho bài học và 10 loại trò chơi: chọn đúng, nghe và chọn, nối cặp, đếm,
  phân loại, lật thẻ, tìm điểm khác, ghép hình. Mọi thao tác kéo đều làm được bằng **chạm 2 lần**
  (chạm hình rồi chạm chỗ đặt), nên bé nhỏ và thiết bị không kéo được vẫn chơi được.
- Sai: viền cam nhạt + "Thử lại nhé!" (không dùng màu đỏ). Sai 2 lần thì gợi ý nhấp nháy vàng;
  kết quả gửi lên ghi `hint_used`. Đúng: sao + "Đúng rồi!". Tiến độ là các chấm, không có đồng hồ.
- **Âm thanh:** đọc hướng dẫn bằng file ghi âm nếu nội dung có, nếu không thì dùng giọng đọc có sẵn
  trên máy (văn bản không gửi ra ngoài). Hiệu ứng là âm tạo bằng Web Audio. Nút loa ở góc tắt/bật,
  lựa chọn được nhớ trên máy. Trình duyệt điện thoại/máy tính bảng chỉ cho phát tiếng sau lần chạm
  đầu tiên, vì vậy mỗi bài có màn "Bắt đầu".
- **Offline:** kết quả được ghi vào `localStorage` trước rồi mới gửi. Mất mạng thì màn "Đang chờ mạng…"
  hiện ra và kết quả tự gửi khi có mạng lại (gửi lại không bị trùng nhờ `client_attempt_id`). Máy chủ
  từ chối hẳn (400/404/409, ví dụ quá 30 ngày) thì bỏ kết quả đó.
- **Giới hạn thời gian:** nếu phụ huynh đặt số phút mỗi ngày và hôm nay đã đủ, bài mới mở ra màn nghỉ.
- Thoát giữa chừng: nếu bé đã làm ít nhất 1 câu thì gửi lượt "bỏ dở"; trò chơi chưa làm câu nào thì đóng phiên.

Chạy thử thật (Chromium giả lập iPad gen 7 ngang và Pixel 7, có cảm ứng): đăng nhập → vào chế độ trẻ →
bài "[Demo] Hình và màu" qua 5 trình chạy (câu nối cặp đầu tiên dùng **kéo bằng cảm ứng thật**) → trò chơi
chọn màn → mất mạng giữa bài rồi có mạng lại → bộ sưu tập → cảm xúc → tắt tiếng. Không lỗi console,
không tràn ngang.

**Cần làm trên máy thật** trước khi coi Sprint 5 là xong theo tiêu chí ở `docs/12`: mở bằng iPad/Android
thật trong cùng mạng LAN (`npm run dev -- --host`, mở `http://<IP máy>:5173`), kiểm tra giọng đọc tiếng
Việt có sẵn trên máy, kéo-thả bằng ngón tay, và âm lượng.

## Phụ huynh, giáo viên, quản trị (Sprint 6)

- **Phụ huynh:** bắt đầu theo từng bước (đặt PIN, đồng ý, tạo hồ sơ trẻ), sửa/xóa hồ sơ trẻ, tiến độ có
  biểu đồ (theo ngày/tuần/tháng, có bảng ẩn cho trình đọc màn hình), lịch sử và chi tiết từng lượt học,
  hoạt động tại nhà, chấp nhận lời mời và vào lớp bằng mã, chọn hoặc thu hồi quyền của giáo viên, thông báo
  (có phân trang), cài đặt tài khoản, quyền riêng tư (đồng ý, tải dữ liệu, xóa tài khoản).
- **Giáo viên:** tạo/sửa/lưu trữ lớp; mã lớp (xem, sao chép, in, đổi, tắt); mời phụ huynh bằng email;
  giao bài kèm xem trước và chạy thử; kết quả bài giao; tiến độ từng trẻ trong phạm vi phụ huynh cho phép;
  báo cáo lớp 8 tuần; hồ sơ giáo viên (đổi trường thì cần xác minh lại).
- **Quản trị:** menu chỉ hiện mục mà nhóm quyền của tài khoản được dùng (hỗ trợ, soạn nội dung, duyệt,
  cấp cao). Khóa tài khoản phải ghi lý do; xác minh hoặc từ chối giáo viên; xem hồ sơ trẻ cần lý do (≥10 ký
  tự) và được ghi nhật ký. Soạn bài học, trò chơi, hoạt động tại nhà; gửi duyệt, duyệt, trả lại, lưu trữ.
  Thư viện media bắt buộc ghi nguồn/giấy phép và mô tả ảnh; tải lên một tệp đã có thì mở tệp sẵn có thay vì
  tạo bản trùng. Xử lý yêu cầu dữ liệu, xem nhật ký, báo cáo sử dụng (chỉ số tổng hợp).

Đã chạy thử bằng Playwright với backend thật, ở 390 px và 1280 px, cho cả 3 khu vực: mọi nút trong luồng
đều bấm được và có kết quả (toast, chuyển trang hoặc thông báo lỗi rõ ràng), không tràn ngang.

## AI gợi ý (Sprint 7)

- **Phụ huynh:** trang chủ có "Gợi ý nổi bật"; trang "Gợi ý cho bé" (`/phu-huynh/tre/:childId/goi-y`, có nút
  "Gợi ý" ở trang tiến độ) hiện lý do, dữ liệu dùng để gợi ý (số lượt, số câu, số ngày) và mức dữ liệu; các nút
  "Cho bé học", "Xem hoạt động", "Đã làm", "Ẩn", "Phân tích lại". Khi chưa bật phân tích AI, trang báo rõ và có
  đường dẫn tới Quyền riêng tư.
- **Bé:** ô "Hôm nay học gì" trên trang chủ mở `/be/hom-nay` với tối đa 3 thẻ lớn.
- **Quản trị:** "Cấu hình AI" (`/quan-tri/cau-hinh-ai`): mẫu câu (tạo phiên bản, duyệt, ngừng dùng), ngưỡng,
  trọng số và từ cấm (chỉ admin cấp cao), chạy thử 8 kịch bản trước khi lưu.

Đã chạy thử bằng Playwright với backend thật ở 390 px và 1280 px: luồng tắt AI → bật AI → gợi ý "Luyện thêm"
→ đã làm / ẩn → phân tích lại (lần 2 bị giới hạn) → chế độ bé mở thẻ; admin tạo mẫu câu bị chặn từ cấm, chạy
thử 8/8 đạt, duyệt, đổi ngưỡng và áp dụng.

## Kiểm thử E2E (Sprint 8)

`e2e/` chứa bộ Playwright chạy với backend thật và bản build production có header bảo mật (CSP…) ở 3 cỡ
màn hình. Cách chạy: [e2e/README.md](e2e/README.md). Kết quả: `docs/14-kiem-thu-sprint-8.md`.

## Triển khai lên Vercel (Sprint 9)

`vercel.json` không nằm trong git: workflow deploy sinh tệp này cho từng môi trường.

```bash
VITE_API_BASE_URL=https://api.example.vn/api/v1 MEDIA_ORIGINS=https://cdn.example.vn \
DEPLOY_ENV=production node scripts/write-vercel-config.ts
```

Tệp sinh ra gồm:

- rewrite SPA;
- cache dài hạn cho `/assets`;
- các header bảo mật lấy từ `security-headers.ts`, cùng nguồn với header mà `vite preview` (bộ E2E) dùng. CSP được thêm origin của API và CDN, kèm HSTS. Staging có thêm `X-Robots-Tag: noindex`.

Trình duyệt gọi thẳng API ở `api.<tên-miền>` (cùng site, cookie `SameSite=Strict` vẫn chạy). Dữ liệu học tập của trẻ không đi qua Vercel. Xem `docs/16-van-hanh-production.md`.

Trang **Bảo mật tài khoản** (`/quan-tri/bao-mat`) dùng để bật xác thực 2 lớp cho quản trị viên. Khi máy chủ bắt buộc 2FA mà tài khoản chưa bật, khu quản trị chỉ mở được trang này.

## Giới hạn hiện tại (theo kế hoạch)

- Quản lý nhóm quyền admin (S-95) vẫn làm trong Django admin (mặc định `/django-admin/`, đổi bằng biến `DJANGO_ADMIN_URL`), vì API chưa có màn này.
- Cấu hình câu hỏi của bài học/màn chơi được soạn bằng ô JSON có mẫu sẵn cho 8 kiểu tương tác, nút chèn
  ảnh/âm thanh từ thư viện và nút chạy thử ngay bằng trình chạy của bé; chưa có trình soạn kéo-thả.
- Avatar, hình dán và khuôn mặt cảm xúc tạm hiển thị bằng emoji cho tới khi có bộ hình minh họa.
- Chưa có nhạc nền (chưa có file
  âm thanh có giấy phép). "Nghe và chọn" chưa có bài mẫu vì chưa có file ghi âm; trình chạy đã có test.
- Trang Chính sách/Điều khoản là bản tóm tắt cam kết thiết kế; văn bản pháp lý đầy đủ cần luật sư rà soát trước khi ra mắt.
