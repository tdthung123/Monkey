# AI Kids – Backend

Django 5.2 LTS, Django REST Framework, SimpleJWT, drf-spectacular, PostgreSQL 17, Redis, Celery. Python 3.13.

## 1. Chạy bằng Docker Compose (khuyến nghị)

```bash
cp backend/.env.example backend/.env
# Điền 3 giá trị bí mật (mỗi lần chạy lệnh sinh một chuỗi khác nhau):
python -c "import secrets; print(secrets.token_urlsafe(64))"   # DJANGO_SECRET_KEY
python -c "import secrets; print(secrets.token_urlsafe(64))"   # JWT_SIGNING_KEY
python -c "import secrets; print(secrets.token_urlsafe(16))"   # IP_HASH_SALT

docker compose -f infra/docker-compose.yml up --build
```

| Dịch vụ | Địa chỉ |
|---|---|
| API | http://localhost:8000/api/v1/ |
| Swagger UI | http://localhost:8000/api/v1/docs/ |
| OpenAPI | http://localhost:8000/api/v1/schema/ |
| Health | http://localhost:8000/health/live, `/health/ready` |
| Mailpit (xem email xác minh, đặt lại mật khẩu) | http://localhost:8025 |
| Django admin | http://localhost:8000/django-admin/ |

Tạo tài khoản admin: `docker compose -f infra/docker-compose.yml exec backend python manage.py createsuperuser`

## 2. Chạy không dùng Docker

Cần PostgreSQL 16+ và Redis đang chạy.

```bash
cd backend
python3.13 -m venv .venv && . .venv/bin/activate
pip install -r requirements/dev.txt
cp .env.example .env           # điền bí mật như trên, sửa DATABASE_URL nếu cần
python manage.py migrate
python manage.py runserver
celery -A config worker -l info   # terminal khác: gửi email, xử lý yêu cầu dữ liệu
celery -A config beat -l info     # terminal khác: tác vụ định kỳ
```

Không muốn chạy Celery khi dev: đặt `CELERY_TASK_ALWAYS_EAGER=true` và `EMAIL_BACKEND=django.core.mail.backends.console.EmailBackend` trong `.env`.

## 3. Kiểm thử

```bash
cd backend
export DATABASE_URL=postgres://aikids:aikids@localhost:5432/aikids   # user cần quyền tạo DB test
pytest --cov                    # 107 test, độ phủ ~93%
ruff check . && ruff format --check .
DJANGO_SETTINGS_MODULE=config.settings.test python manage.py spectacular --validate --fail-on-warn --file ../docs/api/openapi.yaml
```

CI (`.github/workflows/backend-ci.yml`) chạy lint, kiểm tra migration, validate OpenAPI và test (độ phủ tối thiểu 80%).

## 4. Thử nhanh luồng xác thực (curl)

```bash
API=http://localhost:8000/api/v1
curl -X POST $API/auth/register/parent -H 'Content-Type: application/json' -d '{
  "email":"me@example.com","password":"Hoc-vui-moi-ngay-2026","full_name":"Phụ Huynh",
  "accept_terms":true,"accept_privacy_policy":true,"terms_version":"1.0","privacy_policy_version":"1.0"}'
# Mở Mailpit, lấy token trong link xác minh:
curl -X POST $API/auth/verify-email -H 'Content-Type: application/json' -d '{"token":"<token>"}'
curl -c jar -X POST $API/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"me@example.com","password":"Hoc-vui-moi-ngay-2026"}'      # trả access, đặt cookie refresh
curl -H "Authorization: Bearer <access>" $API/me
curl -b jar -c jar -X POST $API/auth/refresh -H 'X-Requested-With: XMLHttpRequest'
```

## 5. API đã có (Sprint 1)

| Endpoint | Quyền | Ghi chú |
|---|---|---|
| `POST /auth/register/parent`, `/auth/register/teacher` | Công khai | Bắt buộc đồng ý Điều khoản + Chính sách đúng phiên bản hiện hành; giáo viên ở trạng thái chờ xác minh |
| `POST /auth/verify-email`, `/auth/verify-email/resend` | Công khai | Token ký số, hết hạn 48 giờ; resend không tiết lộ email có tồn tại |
| `POST /auth/login` | Công khai | Access token 15 phút trong body, refresh 7 ngày trong cookie `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth/`; khóa 15 phút sau 5 lần sai (theo email + IP) |
| `POST /auth/refresh` | Cookie | Xoay vòng; cần header `X-Requested-With: XMLHttpRequest`; dùng lại refresh cũ ⇒ thu hồi mọi phiên |
| `POST /auth/logout`, `/auth/logout-all` | Đăng nhập | Access token mất hiệu lực ngay (gắn với phiên) |
| `POST /auth/password/forgot`, `/auth/password/reset` | Công khai | Luôn trả 202; link dùng một lần, hết hạn 1 giờ; đặt lại thì đăng xuất mọi nơi |
| `POST /auth/password/change` | Đăng nhập | Thu hồi các phiên khác |
| `GET /auth/sessions`, `DELETE /auth/sessions/{id}` | Đăng nhập | Thiết bị đang đăng nhập |
| `GET/PATCH/DELETE /me` | Đăng nhập | DELETE = yêu cầu xóa tài khoản (cần mật khẩu, ân hạn 30 ngày) |
| `PUT /me/parent-pin` | Phụ huynh | PIN 4–6 số, cần mật khẩu, chặn PIN dễ đoán (1111, 1234…) |
| `GET/POST /me/consents`, `POST /me/consents/{id}/withdraw` | Phụ huynh | Đồng ý theo mục đích, có phiên bản, chỉ thêm |
| `GET/POST /me/data-requests`, `.../{id}/cancel`, `.../{id}/download` | Phụ huynh | Xuất JSON (tải trong 7 ngày), xóa tài khoản sau ân hạn |
| `GET /legal/policies/current` | Công khai | Phiên bản Điều khoản / Chính sách |
| `GET/PATCH /teacher/profile` | Giáo viên | Đổi trường khi đã xác minh ⇒ chờ xác minh lại |

Mọi lỗi theo định dạng `{"error": {"code","message","details","request_id"}}`. Truy cập đối tượng của người khác trả **404** (có test IDOR).

## 6. Cấu trúc

```
backend/
├── config/settings/{base,dev,test,prod}.py   # mọi bí mật lấy từ biến môi trường
├── apps/core/        # lỗi thống nhất, request id, log JSON, audit log, phân trang, quyền theo vai trò, health
├── apps/accounts/    # models, services/ (auth, sessions, consents, data_requests), serializers, views mỏng, tests
├── apps/teachers/    # teacher_profiles
└── templates/emails/ # email tiếng Việt (HTML + text)
```

Business logic nằm trong `services/`; view chỉ kiểm tra đầu vào và gọi service.

## 7. Điểm khác so với thiết kế đã duyệt (có lý do)

| Thay đổi | Lý do |
|---|---|
| Email dùng `varchar` + UNIQUE trên `LOWER(email)` thay cho `citext` | Django đã bỏ các trường CI (`CIEmailField`) từ 5.1; index hàm cho cùng kết quả, không cần extension |
| Không dùng bảng blacklist của SimpleJWT | `auth_sessions.refresh_jti` chỉ giữ refresh hợp lệ duy nhất của mỗi phiên, nên mọi token cũ tự mất hiệu lực; ít bảng hơn, và còn cho phép thu hồi access token ngay lập tức |
| `auth_sessions` thêm `previous_jti`, `rotated_at`, `revoke_reason` | Phân biệt hai tab cùng làm mới (không phải tấn công) với dùng lại token bị đánh cắp; lưu lý do thu hồi |
| `parent_consents.status` thêm giá trị `superseded` | Khi chính sách đổi phiên bản, bản cũ không phải "rút đồng ý" mà là "được thay thế"; giữ lịch sử trung thực |
| `parent_consents` lưu cả đồng ý Điều khoản/Chính sách của giáo viên | Mọi tài khoản đều phải đồng ý Điều khoản; tên cột `parent_id` giữ nguyên theo thiết kế |
| `data_requests` thêm `cancelled_at`, `result_expires_at`, `failure_reason` | Theo dõi hủy trong ân hạn, hạn tải file, lỗi xử lý |
| `child_id` của `parent_consents` và `data_requests` thêm ở Sprint 2 | Bảng `child_profiles` thuộc app `children` (Sprint 2) |
| Docker Compose chưa có MinIO | Sprint 1 chỉ lưu file xuất dữ liệu trên ổ cục bộ; MinIO + S3 thêm ở Sprint 2 cùng quản lý media (cấu hình S3 đã sẵn qua `USE_S3`) |

## 8. Lưu ý triển khai

- Production dùng `config.settings.prod`: bắt buộc `DJANGO_ALLOWED_HOSTS`, khóa ≥ 50 ký tự, `JWT_SIGNING_KEY` khác `DJANGO_SECRET_KEY`; bật HTTPS redirect, HSTS, cookie Secure; Swagger chỉ cho Admin.
- Frontend và API phải cùng tên miền gốc (ví dụ `app.aikids.vn` và `api.aikids.vn`) để cookie `SameSite=Strict` hoạt động.
- Đặt `NUM_PROXIES` bằng số reverse proxy phía trước để lấy đúng IP cho rate limit.
- Sau migrate trên staging/production, chạy `infra/postgres/audit_logs_privileges.sql` để user ứng dụng không sửa/xóa được audit log.
- Trước mỗi bản phát hành: `./docker-entrypoint-migrate.sh` (migrate + collectstatic).
