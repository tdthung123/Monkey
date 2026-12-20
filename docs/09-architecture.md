# 09. Kiến trúc tổng thể hệ thống

## 9.1. Sơ đồ triển khai

```mermaid
flowchart LR
    subgraph Client["Thiết bị người dùng"]
        B1[Trình duyệt điện thoại / tablet / PC]
    end
    subgraph Edge["Lớp biên"]
        V[Vercel: React SPA tĩnh + CDN]
        CDN[CDN media]
    end
    subgraph VN["Hạ tầng backend (khuyến nghị đặt tại Việt Nam)"]
        RP[Reverse proxy Nginx/Caddy: HTTPS, HSTS, nén, giới hạn kích thước]
        API1[Django + DRF / Gunicorn - instance 1]
        API2[Django + DRF / Gunicorn - instance N]
        W[Celery worker: AI Engine, email, xuất dữ liệu]
        BEAT[Celery Beat: tác vụ định kỳ]
        R[(Redis: cache, rate limit, hàng đợi)]
        PG[(PostgreSQL)]
        OS[(Object Storage S3-compatible)]
        BK[(Kho backup tách biệt)]
    end
    subgraph Ext["Dịch vụ ngoài"]
        MAIL[Email giao dịch]
        LLM[LLM API - tùy chọn, có thể tắt]
        MON[Giám sát lỗi và uptime]
    end
    B1 -->|HTTPS| V
    B1 -->|HTTPS /api/v1| RP
    B1 -->|HTTPS| CDN
    CDN --> OS
    RP --> API1
    RP --> API2
    API1 --> PG
    API2 --> PG
    API1 --> R
    API2 --> R
    API1 -->|presigned URL| OS
    R --> W
    BEAT --> R
    W --> PG
    W --> OS
    W --> MAIL
    W -.-> LLM
    PG -->|WAL + base backup| BK
    API1 -.-> MON
    W -.-> MON
```

## 9.2. Thành phần và trách nhiệm

| Thành phần | Công nghệ | Trách nhiệm |
|---|---|---|
| Frontend | React + Vite, TypeScript, React Router, Tailwind CSS, Axios, Recharts, Lucide React, React Hook Form | 4 khu vực giao diện, gọi API, trình chạy hoạt động/trò chơi |
| API | Django 5.2 LTS + DRF, SimpleJWT, drf-spectacular, django-filter | Nghiệp vụ, xác thực, phân quyền, validation |
| AI Engine | Python thuần trong `backend/ai_engine/` | Phân tích, quy tắc, đề xuất, giải thích |
| Worker | Celery + Redis | Chạy AI bất đồng bộ, gửi email, tạo file xuất dữ liệu, job định kỳ |
| Database | PostgreSQL | Dữ liệu quan hệ |
| Media | Object Storage S3-compatible + CDN, `django-storages` | Ảnh, âm thanh; tải lên qua presigned URL |
| Giám sát | Sentry (hoặc GlitchTip tự host) + uptime check + log JSON | Lỗi, hiệu năng, cảnh báo |

### Công nghệ bổ sung so với danh sách đã thống nhất (cần xác nhận)
| Bổ sung | Lý do | Phương án nếu không dùng |
|---|---|---|
| **Redis** | Rate limit và cache dùng chung khi chạy nhiều instance; broker cho Celery | Cache bằng DB, rate limit kém chính xác hơn |
| **Celery** | AI chạy nền, email, xuất dữ liệu, job đêm | Chạy AI đồng bộ + cron gọi management command (chấp nhận được cho MVP nhỏ) |
| **Vite** | Công cụ build React chuẩn hiện nay (Create React App đã ngừng phát triển) | – |
| **TypeScript** | Yêu cầu cho phép JS hoặc TS; chọn TS để giảm lỗi khi dự án lớn, sinh type từ OpenAPI | JavaScript |
| **i18next (react-i18next)** | Đa ngôn ngữ giao diện | Tự viết bộ dịch đơn giản |
| **TanStack Query** | Quản lý trạng thái dữ liệu server (cache, loading, retry) gọn hơn tự viết bằng Context | Context + hook tự viết |
| **dnd-kit** | Kéo-thả hỗ trợ cảm ứng và khả năng tiếp cận tốt | Tự viết bằng Pointer Events |
| **Argon2 (argon2-cffi)** | Thuật toán hash mật khẩu được khuyến nghị | PBKDF2 mặc định của Django |

## 9.3. Cấu trúc thư mục

### Monorepo
```
ai-kids/
├── backend/
├── frontend/
├── docs/                 # 12 tài liệu giai đoạn 1 + ADR (Architecture Decision Records)
├── infra/                # docker-compose, nginx/caddy, script backup
├── .github/workflows/    # CI: lint, test, build
└── README.md
```

### Backend (mở rộng từ cấu trúc tham khảo)
```
backend/
├── config/
│   ├── settings/ (base.py, dev.py, test.py, prod.py)
│   ├── urls.py, celery.py, wsgi.py, asgi.py
├── apps/
│   ├── core/            # BaseModel, lỗi thống nhất, phân trang, audit log, permission dùng chung
│   ├── accounts/        # users, auth_sessions, consents, data_requests, auth API
│   ├── children/        # child_profiles, goals, child session
│   ├── teachers/        # teacher_profiles, xác minh
│   ├── classrooms/      # classrooms, invitations, permissions, members, assignments
│   ├── learning/        # categories, skills, lessons, contents, media_assets, home_activities
│   ├── games/           # games, game_levels, game_sessions
│   ├── emotions/        # emotions, emotion_activities
│   ├── progress/        # learning_results, skill_progress, báo cáo
│   ├── recommendations/ # ai_recommendations, templates, rule settings, task gọi ai_engine
│   ├── notifications/
│   └── admin_panel/     # API riêng cho Admin Dashboard
├── ai_engine/
│   ├── analyzer.py, rules.py, recommendation.py, explanation.py
│   ├── safety.py        # bộ lọc từ cấm, kiểm tra số liệu
│   ├── schemas.py       # dataclass đầu vào/đầu ra
│   └── tests/
├── requirements/ (base.txt, dev.txt, prod.txt)
└── manage.py
```
Mỗi app: `models.py`, `serializers.py`, `services.py` (nghiệp vụ, giao dịch), `selectors.py` (truy vấn đọc có lọc quyền), `views.py` (mỏng), `permissions.py`, `urls.py`, `tests/`.

### Frontend
Giữ cấu trúc tham khảo, bổ sung:
```
src/
├── features/learning/engine/   # trình chạy theo interaction_type (choose_correct, drag_match, ...)
├── services/api/               # axios instance, interceptor token, client sinh từ OpenAPI
├── i18n/                       # vi.json, en.json
├── design-system/              # token màu, Button, Card, Modal... (khu vực trẻ và người lớn)
```

## 9.4. Xác thực & phân quyền

```mermaid
flowchart TD
    A[Đăng nhập] --> B[Access token 15 phút trong bộ nhớ JS]
    A --> C[Refresh token 7 ngày trong cookie HttpOnly Secure SameSite=Strict, path=/api/v1/auth]
    B --> D{Gọi API}
    D -- 401 hết hạn --> E[Interceptor gọi /auth/refresh 1 lần, xếp hàng các request khác]
    E --> B
    F[Phụ huynh mở chế độ trẻ] --> G[Child token 4 giờ: scope=child, child_id]
    G --> H[Chỉ gọi được /api/v1/child/*]
    H --> I[Thoát: PIN + refresh cookie → access token phụ huynh mới]
```

Lớp phân quyền ở backend (không tin dữ liệu từ frontend):
1. `IsAuthenticated` + kiểm tra `role` (`IsParent`, `IsTeacher`, `IsAdmin`, `IsChildSession`).
2. **Phạm vi đối tượng qua selector**: mọi truy vấn hồ sơ trẻ đi qua `children_visible_to(user)`; không tìm thấy → **404** (không 403, tránh lộ sự tồn tại).
3. Giáo viên: `teacher_can(user, child, scope)` truy vấn trực tiếp `teacher_child_permissions` mỗi request.
4. Admin: quyền chi tiết qua Django Groups; truy cập dữ liệu trẻ chi tiết yêu cầu `reason` và ghi audit.
5. Test IDOR tự động: với mỗi endpoint có `{id}`, test truy cập bằng người dùng khác phải trả 404.

## 9.5. Bảo mật – tóm tắt biện pháp
| Rủi ro | Biện pháp |
|---|---|
| Lộ mật khẩu | Argon2id, chính sách mật khẩu ≥ 12 ký tự (Sprint 8, theo OWASP ASVS L1; bản duyệt ban đầu là 8) + kiểm tra danh sách mật khẩu phổ biến |
| Đánh cắp token | Access token ngắn hạn trong bộ nhớ; refresh trong cookie HttpOnly; xoay vòng + blacklist; phát hiện tái sử dụng refresh token → thu hồi toàn bộ phiên |
| CSRF với cookie refresh | SameSite=Strict + kiểm tra header `X-Requested-With`/Origin cho endpoint refresh |
| XSS | React escape mặc định, cấm `dangerouslySetInnerHTML` (lint), CSP nghiêm ngặt, làm sạch SVG tải lên |
| IDOR | Selector theo người dùng, UUID, test tự động |
| Brute force / lạm dụng | DRF throttling + Redis: đăng nhập 5/phút/IP, quên mật khẩu 3/giờ/email, API chung 120/phút/người |
| Tải file độc hại | Kiểm tra MIME thật (magic bytes), giới hạn dung lượng, chỉ Admin tải lên, lưu bucket riêng không thực thi |
| Lộ dữ liệu qua log | Bộ lọc log loại bỏ token, mật khẩu, email; dùng `request_id` |
| Bí mật trong mã nguồn | Biến môi trường, `.env.example` không có giá trị thật, quét bí mật trong CI (gitleaks) |
| Trẻ giao tiếp với người lạ | Không có tính năng nhắn tin; không có nội dung do người dùng tạo hiển thị cho trẻ khác; không liên kết ngoài trong khu vực trẻ |
| Phụ thuộc lỗ hổng | Dependabot/pip-audit/npm audit trong CI |

## 9.6. Thiết kế AI Engine (rule-based)

**Chỉ số cho mỗi (trẻ, kỹ năng) trong cửa sổ 30 ngày:**
- `n_attempts`, `n_items`, `weighted_accuracy` (trọng số giảm dần theo thời gian, nửa đời 14 ngày), `first_try_rate` (đúng ngay lần đầu), `hint_rate`, `days_since_last`, `trend` (so sánh 2 nửa cửa sổ).

**Phân mức (không dùng từ ngữ tiêu cực):**
| Mức | Điều kiện (mặc định, chỉnh được) | Hiển thị cho phụ huynh |
|---|---|---|
| insufficient | n_attempts < 3 hoặc n_items < 10 | "Chưa đủ dữ liệu để nhận xét" |
| exploring | accuracy < 0,6 | "Đang làm quen – nên luyện thêm" |
| progressing | 0,6 ≤ accuracy < 0,85 | "Đang tiến bộ" |
| mastered | accuracy ≥ 0,85 và first_try_rate ≥ 0,75 trên ≥ 2 ngày khác nhau | "Đã thành thạo" |

**Quy tắc mẫu (reason_code):**
| reason_code | Điều kiện | Đề xuất |
|---|---|---|
| `PRACTICE_MORE` | mức exploring, đủ dữ liệu | Bài dễ hơn cùng kỹ năng + trò chơi cùng kỹ năng + 1 hoạt động tại nhà |
| `KEEP_GOING` | progressing | Bài cùng kỹ năng độ khó tương đương hoặc +1 |
| `LEVEL_UP` | mastered | Kỹ năng kế tiếp trong lĩnh vực, độ khó +1 |
| `REFRESH` | mastered/progressing và days_since_last > 14 | Ôn lại nhẹ |
| `GOAL_FOCUS` | lĩnh vực trong mục tiêu phụ huynh, ít luyện | Bài nhập môn lĩnh vực đó |
| `EXPLORE_NEW` | lĩnh vực chưa từng chơi | Bài nhập môn |
| `INSUFFICIENT_DATA` | dưới ngưỡng | Không nhận xét; gợi ý tiếp tục khám phá đa dạng |

**Xếp hạng:** `priority = 0,4·need + 0,2·goal_match + 0,2·staleness + 0,2·novelty`, lọc theo tuổi và trạng thái xuất bản, loại bài vừa làm trong 24 giờ, tối đa 2 đề xuất cùng lĩnh vực trong top 5.

**Giải thích:** mẫu câu có biến, ví dụ:
> "Trong 30 ngày qua, bé đã luyện *Đếm số đến 5* qua **{n_attempts} lượt** ({n_items} câu). Bé đang **làm quen** với kỹ năng này. Gợi ý: chơi *{game_title}* và thử hoạt động *{home_activity_title}* cùng bé. *Kết quả chỉ dựa trên hoạt động trong ứng dụng, không phải đánh giá toàn diện sự phát triển của bé.*"

**Kiểm thử AI:** bộ dữ liệu kịch bản cố định (trẻ mới, trẻ ít dữ liệu, trẻ giỏi một kỹ năng, trẻ bỏ dở nhiều…) với kết quả mong đợi; test bắt buộc: không đề xuất bài sai tuổi, không có từ cấm, dưới ngưỡng không có nhận xét năng lực.

## 9.7. Định dạng lỗi thống nhất
```json
{
  "error": {
    "code": "validation_error",
    "message": "Dữ liệu không hợp lệ.",
    "details": {"display_name": ["Trường này là bắt buộc."]},
    "request_id": "01J..."
  }
}
```
Mã lỗi: `validation_error` (400), `not_authenticated` (401), `permission_denied` (403), `not_found` (404), `conflict` (409), `rate_limited` (429), `server_error` (500).

## 9.8. Môi trường & triển khai
| Môi trường | Mục đích | Dữ liệu |
|---|---|---|
| local | Docker Compose: postgres, redis, backend, worker, beat, frontend, mailpit; media lưu trên đĩa (`backend/media`). Ảnh Docker của MinIO đã bị gỡ khỏi Docker Hub (2025) nên không dùng ở máy dev nữa; staging/production vẫn dùng lưu trữ tương thích S3 | Demo (`is_demo=true`) |
| staging | Giống production, domain phụ, chặn index tìm kiếm | Demo + nội dung thật chờ duyệt |
| production | Công khai | Chỉ dữ liệu thật; lệnh seed demo bị chặn |

CI/CD (GitHub Actions): lint (ruff, eslint) → test (pytest, vitest) → build image → deploy staging tự động → production sau phê duyệt thủ công; migration chạy trước khi chuyển lưu lượng.

## 9.9. Khả năng mở rộng
- API stateless → tăng instance sau reverse proxy; worker tăng độc lập.
- Đọc nhiều (catalog nội dung) → cache Redis + HTTP cache, media qua CDN.
- Ghi nhiều (`learning_results`, `audit_logs`) → bảng chỉ thêm, partition theo tháng khi lớn.
- Khi cần: read replica cho báo cáo; tách AI Engine thành service riêng (giao diện đã là hàm thuần nên tách dễ).
