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
| MinIO (lưu ảnh/âm thanh, tệp xuất dữ liệu) | http://localhost:9001 (aikids-dev / aikids-dev-secret, chỉ dùng ở máy dev) |
| Django admin | http://localhost:8000/django-admin/ |

Tạo tài khoản admin: `docker compose -f infra/docker-compose.yml exec backend python manage.py createsuperuser`

Nạp **dữ liệu demo** (mọi bản ghi có `is_demo=true`, lệnh bị chặn khi `ENVIRONMENT=production`):
`docker compose -f infra/docker-compose.yml exec backend python manage.py seed_demo_content`

Nhập ảnh/âm thanh thật vào thư viện media (kiểm tra định dạng thật, dung lượng, SVG an toàn; bắt buộc ghi nguồn/giấy phép):
`python manage.py import_media duong-dan/*.webp --kind image --license "Nguồn / giấy phép"`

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
pytest --cov                    # 211 test, độ phủ ~94%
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

## 5. API đã có

### Sprint 1 – Tài khoản, xác thực, quyền riêng tư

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

### Sprint 2 – Hồ sơ trẻ, chế độ trẻ, nội dung

| Endpoint | Quyền | Ghi chú |
|---|---|---|
| `GET/POST /children` | Phụ huynh | Tạo cần email đã xác minh + đồng ý `child_data_processing`; tối đa 6 hồ sơ; biệt danh + tháng-năm sinh **hoặc** nhóm tuổi; avatar có sẵn |
| `GET/PATCH/DELETE /children/{id}` | Phụ huynh | DELETE mặc định xóa mềm (khôi phục 30 ngày), `?permanent=true` xóa ngay |
| `POST /children/{id}/restore`, `PUT /children/{id}/goals` | Phụ huynh | Khôi phục; lĩnh vực ưu tiên |
| `GET /avatars` | Đăng nhập | 12 avatar có sẵn (không tải ảnh thật) |
| `POST /child-sessions` | Phụ huynh | Mở chế độ trẻ, trả child token 4 giờ; cần đã đặt PIN |
| `POST /auth/parent-gate` | Cookie + PIN | Thoát chế độ trẻ; sai 5 lần khóa 5 phút; mọi child token cũ mất hiệu lực |
| `GET /child/me`, `/child/categories`, `/child/categories/{code}/items` | Child token | Chỉ nội dung đã xuất bản, đúng nhóm tuổi (±1 nhóm nếu phụ huynh bật) |
| `GET /child/lessons/{id}`, `/child/games/{id}` | Child token | Hoạt động/cấp độ kèm đáp án (phản hồi tức thì) và bản đồ media để tải trước |
| `GET /child/emotions` | Child token | 5 cảm xúc theo Chương trình GDMN, hoạt động phù hợp tuổi, kèm thông báo "không dùng để chẩn đoán" |
| `GET /home-activities`, `/home-activities/{id}` | Phụ huynh, giáo viên | Lọc `skill`, `category`, `age_group`, `search` |
| `GET /public/categories`, `/public/stats` | Công khai | Số liệu không tính dữ liệu demo |
| `GET /public/curriculum` | Công khai | Văn bản chương trình làm căn cứ, các mục nội dung và kỹ năng gắn với từng mục (không gồm kỹ năng demo) |

Child token chỉ dùng được ở `/child/*` (API khác trả 403); token người lớn không vào được `/child/*`. Child token mất hiệu lực ngay khi phụ huynh đăng xuất, hồ sơ bị tạm ẩn/xóa, hoặc rút đồng ý xử lý dữ liệu trẻ.

**Nội dung học:** 8 kiểu tương tác (`choose_correct`, `listen_choose`, `drag_match`, `counting`, `sorting`, `memory_flip`, `spot_difference`, `jigsaw`), cấu hình kiểm tra bằng JSON Schema + quy tắc chéo (`apps/learning/interactions.py`). 10 loại trò chơi dùng lại các kiểu này. Quy trình duyệt: nháp → chờ duyệt → xuất bản → lưu trữ, người duyệt phải khác người soạn; trước Sprint 3 (Admin API) thao tác trong Django admin bằng các action "Gửi duyệt", "Duyệt và xuất bản".

**Nguồn kiến thức:** mỗi kỹ năng phải gắn ít nhất một mục của Chương trình giáo dục mầm non đang có hiệu lực (01/VBHN-BGDĐT, 13/4/2021). Bài học, trò chơi, hoạt động tại nhà của kỹ năng chưa có nguồn không gửi duyệt và không xuất bản được. Danh mục 26 mục chương trình và 21 kỹ năng được nạp bằng migration (không phải dữ liệu demo). Bảng ánh xạ và mức độ kiểm chứng: `docs/13-curriculum-mapping.md`.

Mọi lỗi theo định dạng `{"error": {"code","message","details","request_id"}}`. Truy cập đối tượng của người khác trả **404** (có test IDOR).

## 6. Cấu trúc

```
backend/
├── config/settings/{base,dev,test,prod}.py   # mọi bí mật lấy từ biến môi trường
├── apps/core/        # lỗi thống nhất, request id, log JSON, audit log, phân trang, quyền theo vai trò, health
├── apps/accounts/    # models, services/ (auth, sessions, consents, data_requests), serializers, views mỏng, tests
├── apps/teachers/    # teacher_profiles
├── apps/children/    # child_profiles, mục tiêu, chế độ trẻ (child token, cổng PIN)
├── apps/learning/    # lĩnh vực, kỹ năng, media, bài học, 8 kiểu tương tác, hoạt động tại nhà, quy trình duyệt
├── apps/games/       # games, game_levels
├── apps/emotions/    # emotions, emotion_activities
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
| `child_id` cho `parent_consents` (Sprint 2): chỉ `ai_analysis`, `teacher_sharing` được cấp theo từng trẻ | Các mục đích khác (kể cả `child_data_processing`) áp dụng cho cả tài khoản; ràng buộc duy nhất dùng `NULLS NOT DISTINCT` (PostgreSQL 15+) |
| `data_requests` chưa có `child_id` | Xóa một trẻ đã có `DELETE /children/{id}`; tệp xuất luôn gồm mọi hồ sơ trẻ của tài khoản. Sẽ thêm nếu cần xuất riêng từng trẻ |
| `skills`, `media_assets` thêm cột `is_demo` | Dữ liệu demo cần kỹ năng và hình riêng; phải phân biệt được để không lẫn với nội dung thật |
| `skills` thêm `sort_order`; `emotions` thêm `sort_order`; `ChildLearningGoal` dùng khóa chính kép (child, category) | Thứ tự hiển thị; đúng thiết kế PK `(child_id, category_id)` |
| Rút đồng ý `child_data_processing` ⇒ mọi hồ sơ trẻ chuyển "tạm ẩn" | Không còn cơ sở xử lý dữ liệu trẻ; mở lại hồ sơ cần đồng ý lại |
| Thêm bảng `curriculum_sources`, `curriculum_items` và bảng nối `skill_curriculum_items` | Yêu cầu của chủ sản phẩm (17/12/2026): kiến thức phải có thật và có nguồn rõ ràng. Lưu văn bản nguồn (số hiệu, ngày, tình trạng hiệu lực, đường dẫn, ngày truy cập) và từng mục nội dung; quy trình duyệt chặn nội dung của kỹ năng chưa có nguồn |
| Bỏ cảm xúc `worried` (Lo lắng), còn 5 cảm xúc | Chương trình GDMN không nêu "lo lắng"; chủ sản phẩm chọn bỏ (17/12/2026). Migration từ chối chạy nếu còn hoạt động gắn với cảm xúc này |
| Thêm `jsonschema` vào requirements | Thiết kế yêu cầu validate cấu hình theo JSON Schema |

## 8. Lưu ý triển khai

- Production dùng `config.settings.prod`: bắt buộc `DJANGO_ALLOWED_HOSTS`, khóa ≥ 50 ký tự, `JWT_SIGNING_KEY` khác `DJANGO_SECRET_KEY`; bật HTTPS redirect, HSTS, cookie Secure; Swagger chỉ cho Admin.
- Frontend và API phải cùng tên miền gốc (ví dụ `app.aikids.vn` và `api.aikids.vn`) để cookie `SameSite=Strict` hoạt động.
- Đặt `NUM_PROXIES` bằng số reverse proxy phía trước để lấy đúng IP cho rate limit.
- Sau migrate trên staging/production, chạy `infra/postgres/audit_logs_privileges.sql` để user ứng dụng không sửa/xóa được audit log.
- Trước mỗi bản phát hành: `./docker-entrypoint-migrate.sh` (migrate + collectstatic).
