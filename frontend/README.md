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

| URL                                                                                                                         | Màn hình           |
| --------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| `/`, `/danh-cho-phu-huynh`, `/danh-cho-giao-vien`, `/chinh-sach-quyen-rieng-tu`, `/dieu-khoan`, `/hoi-dap`                  | S-01 → S-06        |
| `/dang-nhap`, `/dang-ky`, `/dang-ky-giao-vien`, `/kiem-tra-email`, `/xac-minh-email`, `/quen-mat-khau`, `/dat-lai-mat-khau` | S-10 → S-15        |
| `/giao-vien/cho-xac-minh`                                                                                                   | S-16               |
| `/phu-huynh`, `/phu-huynh/cho-be-hoc`                                                                                       | S-21 (khung), S-33 |
| `/giao-vien`                                                                                                                | S-60 (khung)       |
| `/quan-tri`                                                                                                                 | S-80               |
| `/be`                                                                                                                       | S-41, S-50         |
| `/be/chu-de`, `/be/chu-de/:code`                                                                                            | S-42, S-43         |
| `/be/bai-hoc/:id` (`?giao=` bài được giao)                                                                                  | S-44, S-47, S-49   |
| `/be/tro-choi/:id` (`?man=` mở thẳng một màn)                                                                               | S-45, S-47, S-49   |
| `/be/cam-xuc`, `/be/bo-suu-tap`, `/be/bai-duoc-giao`                                                                        | S-46, S-48, S-41   |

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

## Giới hạn hiện tại (theo kế hoạch)

- Các trang phụ huynh/giáo viên/admin mới là khung với dữ liệu thật; tạo hồ sơ trẻ, đặt PIN, đồng ý,
  quản lý lớp, CRUD nội dung thuộc Sprint 6.
- Liên kết lời mời lớp học trong email (`/phu-huynh/loi-moi`) sẽ có màn hình ở Sprint 6 (S-28/S-29).
- Avatar, hình dán và khuôn mặt cảm xúc tạm hiển thị bằng emoji cho tới khi có bộ hình minh họa.
- Ô "Hôm nay học gì" trên trang chủ của bé cần bộ gợi ý (Sprint 7). Chưa có nhạc nền (chưa có file
  âm thanh có giấy phép). "Nghe và chọn" chưa có bài mẫu vì chưa có file ghi âm; trình chạy đã có test.
- Trang Chính sách/Điều khoản là bản tóm tắt cam kết thiết kế; văn bản pháp lý đầy đủ cần luật sư rà soát trước khi ra mắt.
