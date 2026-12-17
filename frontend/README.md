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
`VITE_DEV_API_PROXY` (chỉ dev), `VITE_SUPPORT_EMAIL` (để trống đến khi chủ dự án cung cấp email thật).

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
├── features/child/    # ChildLayout (toàn màn hình), ParentGate (bàn phím PIN)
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
| `/be`                                                                                                                       | S-41 (khung), S-50 |

`/xac-minh-email`, `/dat-lai-mat-khau`, `/dieu-khoan`, `/chinh-sach-quyen-rieng-tu` được backend dùng trong
email và cấu hình, không được đổi.

## Giới hạn hiện tại (theo kế hoạch)

- Các trang phụ huynh/giáo viên/admin mới là khung với dữ liệu thật; tạo hồ sơ trẻ, đặt PIN, đồng ý,
  quản lý lớp, CRUD nội dung thuộc Sprint 6. Trình chạy bài học và trò chơi thuộc Sprint 5.
- Liên kết lời mời lớp học trong email (`/phu-huynh/loi-moi`) sẽ có màn hình ở Sprint 6 (S-28/S-29).
- Avatar tạm hiển thị bằng emoji cho tới khi có bộ hình minh họa (Sprint 5).
- Trang Chính sách/Điều khoản là bản tóm tắt cam kết thiết kế; văn bản pháp lý đầy đủ cần luật sư rà soát trước khi ra mắt.
- Email hỗ trợ chưa có: đặt `VITE_SUPPORT_EMAIL` khi có địa chỉ thật.
