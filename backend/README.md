# AI Kids – Backend

Django 5.2 LTS, Django REST Framework, SimpleJWT, drf-spectacular, PostgreSQL 17, Redis, Celery. Python 3.13.

## 1. Chạy bằng Docker Compose (khuyến nghị)

Windows: xem hướng dẫn từng bước ở [docs/huong-dan-chay-tren-windows.md](../docs/huong-dan-chay-tren-windows.md) (có script `infra/setup-windows.ps1` tự tạo `backend/.env`).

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
| Ảnh/âm thanh đã tải lên | Lưu trong `backend/media`, xem qua http://localhost:5173/media/… (không dùng MinIO ở máy dev nữa) |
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

### Sprint 3 – Tiến độ, lớp học, thông báo, Admin API

| Endpoint | Quyền | Ghi chú |
|---|---|---|
| `POST /child/game-sessions`, `PATCH /child/game-sessions/{id}` | Child token | Bắt đầu phiên chơi một cấp độ; đánh dấu bỏ dở. Phiên mở quá 2 giờ tự chuyển "bỏ dở" (Celery, 15 phút/lần) |
| `POST /child/attempts` | Child token | Gửi một lượt học/chơi. **Máy chủ tự chấm lại** từng câu theo đáp án trong DB, không tin số liệu client. Gửi lại cùng `client_attempt_id` trả `200` với kết quả cũ. Trả sticker và bước kế tiếp |
| `GET /child/achievements`, `/child/assignments` | Child token | Bộ sưu tập sticker, số ngày đã học; bài được giao chưa làm |
| `GET /children/{id}/progress/summary`, `/skills`, `/timeseries` | Phụ huynh; giáo viên có quyền "xem tiến độ" | Tổng quan, mức độ từng kỹ năng kèm số liệu gốc, số liệu theo ngày/tuần/tháng |
| `GET /children/{id}/results`, `/results/{id}` | Phụ huynh; giáo viên có quyền "xem chi tiết" | Lịch sử lượt học, chi tiết từng câu |
| `/teacher/classrooms…` | Giáo viên **đã xác minh** | Lớp, mã lớp (8 ký tự, không có 0/O/1/I/L), mời phụ huynh qua email (tối đa 50/ngày, hết hạn 14 ngày), danh sách trẻ, giao bài, kết quả bài giao, báo cáo lớp (chỉ số tổng hợp, không xếp hạng) |
| `/parent/invitations…`, `/parent/classrooms/join…`, `/parent/teacher-permissions…` | Phụ huynh | Chấp nhận/từ chối lời mời, vào lớp bằng mã (giới hạn 10 lần/giờ). Phụ huynh chọn trẻ và phạm vi; đổi phạm vi; thu hồi ngay |
| `GET /notifications`, `POST /notifications/{id}/read`, `/notifications/read-all` | Đăng nhập | Thông báo trong ứng dụng; tin đã đọc tự xóa sau 90 ngày |
| `/admin-api/…` | Admin + nhóm | Xem bảng nhóm quyền bên dưới |

**Mức độ kỹ năng** (doc 09, mục 9.6): tính trên cửa sổ 30 ngày, trọng số giảm dần theo thời gian (nửa đời 14 ngày).
- "Chưa đủ dữ liệu": dưới 3 lượt hoặc dưới 10 câu.
- "Đang làm quen": tỷ lệ đúng dưới 0,6.
- "Đang tiến bộ": các trường hợp còn lại.
- "Đã thành thạo": tỷ lệ đúng từ 0,85, đúng ngay lần đầu từ 0,75, và luyện ít nhất 2 ngày khác nhau.

Hoạt động cảm xúc chỉ ghi nhận việc tham gia, không tính đúng/sai (BR-07). Lệnh `python manage.py recompute_skill_progress [--child <id>]` tính lại toàn bộ từ `learning_results`; việc này cũng chạy hằng đêm.

**Quyền của giáo viên** được kiểm tra lại ở mỗi request, không lưu cache. Các trường hợp làm mất quyền ngay, trong cùng một giao dịch:
- Phụ huynh thu hồi quyền.
- Hồ sơ trẻ bị xóa.
- Phụ huynh rút đồng ý chia sẻ.

Khi đó trẻ cũng rời các lớp của giáo viên đó. Hồ sơ trẻ đang tạm ẩn thì giáo viên không xem được. Mỗi lần giáo viên xem dữ liệu trẻ đều được ghi `teacher.view_child` vào nhật ký. Ngoài kiểm tra ở tầng service, một trigger PostgreSQL bảo đảm mỗi thành viên lớp trỏ đúng quyền còn hiệu lực của cùng giáo viên và cùng trẻ.

**Nhóm quản trị** (Django groups, gán bằng `python manage.py set_admin_groups <email> <nhóm…>`):

| Nhóm | Được làm |
|---|---|
| `super_admin` | Mọi việc. Riêng nhóm này được: xem chi tiết hồ sơ trẻ (bắt buộc ghi lý do, có ghi nhật ký), xử lý yêu cầu dữ liệu, xem nhật ký hệ thống, xem báo cáo sử dụng |
| `support` | Dashboard, tìm và khóa/mở tài khoản (khóa sẽ thu hồi mọi phiên), xác minh giáo viên, danh sách trẻ ở mức tối thiểu |
| `content_editor` | Soạn lĩnh vực, kỹ năng, bài học, hoạt động, trò chơi, cấp độ, cảm xúc, hoạt động tại nhà, media; gửi duyệt; lưu trữ |
| `content_reviewer` | Đọc nội dung; duyệt và xuất bản hoặc trả lại (người duyệt phải khác người soạn); lưu trữ |

Child token chỉ dùng được ở `/child/*` (API khác trả 403); token người lớn không vào được `/child/*`. Child token mất hiệu lực ngay khi phụ huynh đăng xuất, hồ sơ bị tạm ẩn/xóa, hoặc rút đồng ý xử lý dữ liệu trẻ.

**Nội dung học:** 8 kiểu tương tác (`choose_correct`, `listen_choose`, `drag_match`, `counting`, `sorting`, `memory_flip`, `spot_difference`, `jigsaw`), cấu hình kiểm tra bằng JSON Schema + quy tắc chéo (`apps/learning/interactions.py`). 10 loại trò chơi dùng lại các kiểu này. Quy trình duyệt: nháp → chờ duyệt → xuất bản → lưu trữ, người duyệt phải khác người soạn; thao tác qua Admin API (`POST /admin-api/{lessons|games|home-activities}/{id}/submit-review|approve|reject|archive`) hoặc Django admin.

**Nguồn kiến thức:** mỗi kỹ năng phải gắn ít nhất một mục của Chương trình giáo dục mầm non đang có hiệu lực (01/VBHN-BGDĐT, 13/4/2021). Bài học, trò chơi, hoạt động tại nhà của kỹ năng chưa có nguồn không gửi duyệt và không xuất bản được. Danh mục 26 mục chương trình và 21 kỹ năng được nạp bằng migration (không phải dữ liệu demo). Bảng ánh xạ và mức độ kiểm chứng: `docs/13-curriculum-mapping.md`.

Mọi lỗi theo định dạng `{"error": {"code","message","details","request_id"}}`. Truy cập đối tượng của người khác trả **404** (có test IDOR).

### Sprint 7 – AI gợi ý theo luật

Bộ máy `backend/ai_engine/` là Python thuần (không phụ thuộc Django), gồm: `analyzer` (độ chính xác có trọng số theo thời gian, tỷ lệ đúng ngay lần đầu, số ngày luyện, xu hướng, mức dữ liệu ít/vừa đủ/nhiều), `rules` (lý do `PRACTICE_MORE`, `KEEP_GOING`, `LEVEL_UP`, `REFRESH`, `GOAL_FOCUS`, `EXPLORE_NEW`, `INSUFFICIENT_DATA`, `AGE_PATH`), `recommendation` (chọn và xếp hạng, tối đa 2 gợi ý mỗi lĩnh vực, bỏ bài vừa học trong 24 giờ và bài phụ huynh đã ẩn/đã làm), `explanation` (mẫu câu có biến), `safety` (từ cấm, số liệu trong câu phải khớp dữ liệu). Bộ 8 kịch bản cố định ở `ai_engine/scenarios.py`.

| Phương thức | Đường dẫn | Ai dùng |
|---|---|---|
| GET | `/api/v1/children/{id}/recommendations` | Phụ huynh: gợi ý đang dùng (tự phân tích nếu chưa có), lý do, dữ liệu dùng để gợi ý, giới hạn |
| PATCH | `/api/v1/children/{id}/recommendations/{rec_id}` | Phụ huynh: `{"status": "done" \| "dismissed"}` |
| POST | `/api/v1/children/{id}/recommendations/refresh` | Phụ huynh: phân tích lại (tối đa 1 lần / 10 phút / trẻ, quá thì 429) |
| GET | `/api/v1/child/home` | Bé: 3 thẻ "Hôm nay học gì" |
| GET, POST | `/api/v1/admin-api/ai/templates` | Soạn/duyệt nội dung: xem; soạn nội dung: tạo phiên bản nháp |
| PATCH, DELETE | `/api/v1/admin-api/ai/templates/{id}` | Soạn nội dung: sửa/xóa bản nháp |
| POST | `/api/v1/admin-api/ai/templates/{id}/approve\|retire` | Người duyệt: duyệt (bản cũ tự ngừng dùng) hoặc ngừng dùng |
| GET, POST | `/api/v1/admin-api/ai/settings` | Admin cấp cao: xem/lưu ngưỡng, trọng số, từ cấm (mỗi lần lưu là một phiên bản mới, có nhật ký) |
| POST | `/api/v1/admin-api/ai/preview` | Admin cấp cao: chạy 8 kịch bản với giá trị/mẫu câu đang thử, không ghi CSDL |

Khi nào phân tích: sau mỗi lượt học hoàn thành (Celery, sau commit), lúc 02:00 hằng đêm cho mọi trẻ, khi phụ huynh bấm "Phân tích lại", và ngay khi phụ huynh bật đồng ý `ai_analysis`. Chưa có đồng ý `ai_analysis` thì chỉ gợi ý theo độ tuổi (`AGE_PATH`) và không đọc lịch sử học quá 24 giờ. Rút đồng ý thì xóa ngay gợi ý của trẻ. Gợi ý hết hạn sau 48 giờ; bản ghi cũ hơn 90 ngày bị xóa trong job hằng đêm.

Chạy riêng bộ kịch bản AI: `pytest ai_engine -q`.

### Sprint 8 – Kiểm thử

- `tests/integration/`: ma trận phân quyền tự động cho mọi thao tác trong OpenAPI, luồng học xuyên module, chống N+1.
- `perf/`: kiểm thử tải bằng locust (200 người dùng đồng thời) và script tạo tài khoản kiểm thử (chặn ở staging/production).
- Kết quả chi tiết, checklist OWASP ASVS L1: `docs/14-kiem-thu-sprint-8.md`.

### Sprint 9 – Xác thực 2 lớp cho quản trị viên, sẵn sàng production

- `POST /auth/login` trả `{"mfa_required": true, "mfa_token"}` khi tài khoản quản trị đã bật 2FA; hoàn tất bằng `POST /auth/login/mfa` (mã 6 số hoặc mã khôi phục). Mã chỉ dùng một lần, sai 5 lần khoá 15 phút.
- `GET /me/mfa`, `POST /me/mfa/setup` (cần mật khẩu, trả mã QR), `POST /me/mfa/confirm` (trả 10 mã khôi phục), `POST /me/mfa/recovery-codes`, `POST /me/mfa/disable`. Chỉ tài khoản admin.
- `ADMIN_MFA_REQUIRED=true` (mặc định ở production): admin chưa bật 2FA chỉ vào được trang Bảo mật; Admin API trả 403 `mfa_setup_required`. Trang Django admin cũng hỏi mã.
- Lệnh: `reset_admin_mfa <email> --reason "..."`, `apply_db_privileges --app-role aikids_app`, `golive_check [--deploy-only]`.
- Triển khai: `infra/prod/` (Caddy, gunicorn, Celery, Redis, PostgreSQL + pgBackRest), `.github/workflows/deploy.yml`. Hướng dẫn: `docs/16-van-hanh-production.md`.

### Sprint 10 – Pháp lý và ứng phó sự cố

- `GET /legal/policies/current` có thêm `controller`: tên đơn vị, địa chỉ, email, đầu mối bảo vệ dữ liệu, nơi lưu dữ liệu, các bên xử lý. Lấy từ biến môi trường `DATA_CONTROLLER_*`, `DPO_*`, `DATA_HOSTING_LOCATION`, `DATA_PROCESSORS`.
- Tệp xuất dữ liệu nay là ZIP gồm `data.json` và mỗi bảng một tệp CSV (UTF-8 có BOM, chặn chèn công thức).
- Lệnh ứng phó sự cố: `revoke_all_sessions --reason ... [--role]` và `incident_contacts --scope all|active [--since --until --role]`. Xem `docs/18-ung-pho-su-co.md`.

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
| `skill_progress` thêm `first_try_correct`, `days_practiced`; các số đếm tính trên cửa sổ 30 ngày | Quy tắc "Đã thành thạo" (doc 09, 9.6) cần tỷ lệ đúng ngay lần đầu và số ngày luyện; lưu lại để dashboard và AI đọc nhanh |
| `game_sessions` thêm index một phần trên phiên đang mở | Job dọn phiên quá 2 giờ chạy 15 phút/lần, không quét toàn bảng |
| `learning_results.item_details` lưu thêm `assessable` cho từng câu | Biết câu nào chỉ ghi nhận tham gia (cảm xúc) mà không cần nối bảng khi tính tiến độ |
| Sticker không có bảng riêng | Mỗi lượt hoàn thành nhận một sticker suy ra từ id kết quả. Đủ cho FR-PROG-04 mà không thêm bảng; sẽ thêm bảng nếu cần sticker theo sự kiện |
| Media tải lên trực tiếp `POST /admin-api/media` (multipart) thay cho presigned URL (#92–93) | File nhỏ (ảnh ≤ 5 MB, âm thanh ≤ 2 MB), và máy chủ vẫn phải đọc byte để kiểm tra định dạng thật và làm sạch SVG. Dùng presigned URL thì phải tải lại file để kiểm tra, nên phức tạp hơn mà không an toàn hơn |
| Sửa nội dung đã xuất bản: chuyển về "nháp", `version + 1`, ẩn khỏi khu vực trẻ đến khi duyệt lại | ERD chỉ có cột `version`, không có bảng phiên bản. BR-08 (bản cũ vẫn hiển thị trong lúc chờ duyệt) cần bảng phiên bản riêng, sẽ đề xuất ở sprint sau nếu cần |
| Nhóm quyền admin dùng Django `auth_group` | Đã có sẵn trong Django; không thêm bảng |
| `POST /auth/refresh` trả 409 (`reason=child_mode_active`) khi phiên đăng nhập đang mở chế độ trẻ (Sprint 4) | Không đổi CSDL (đánh dấu trong Redis, hết hạn cùng child token). Nếu không có, bé tải lại trang hoặc mở tab mới là lấy lại được token phụ huynh mà không cần PIN. Chỉ cổng PIN (`/auth/parent-gate`) mới trả lại token phụ huynh |
| Câu hỏi trong màn chơi có thể có `prompt_text` (≤120 ký tự) và `prompt_audio_id` (Sprint 5) | Không đổi CSDL (nằm trong JSON `config` của màn chơi, được kiểm tra khi lưu, không ảnh hưởng chấm điểm). Cần để mỗi câu trong trò chơi được đọc to riêng, ví dụ "Hình tròn ở đâu?" |
| Thẻ bài/trò chơi trong khu vực trẻ có `completed`, màn chơi có `completed`, `/child/me` có `minutes_today` (Sprint 5) | Không đổi CSDL (tính từ `LearningResult`). Cần cho ngôi sao "đã xong" (S-43/S-45) và màn nghỉ khi đủ giới hạn phút mỗi ngày (S-49) |
| `seed_demo_content` thêm bài "[Demo] Hình và màu" và trò chơi "[Demo] Lật thẻ ghi nhớ" (Sprint 5) | Chỉ dữ liệu demo (`is_demo=true`), để mọi kiểu tương tác có bài chạy thử; lệnh vẫn chạy lại an toàn |
| API mới `GET /teacher/content` và `GET /teacher/content/{lesson\|game}/{id}` (Sprint 6) | Không đổi CSDL. Giáo viên cần tìm và xem trước bài/trò chơi đã xuất bản để giao bài (S-64); chỉ trả nội dung đã xuất bản |
| Báo cáo lớp có thêm `weekly`: 8 tuần gần nhất, số trẻ có học và số lượt (Sprint 6) | Không đổi CSDL. Chỉ tính trẻ mà phụ huynh cho phép chia sẻ tiến độ; không xếp hạng |
| `GET /me` có thêm `admin_groups` (Sprint 6) | Không đổi CSDL. Giao diện quản trị chỉ hiện mục mà nhóm quyền cho phép; backend vẫn kiểm tra quyền ở mỗi request |
| `GET /admin-api/users` thêm bộ lọc `verification=pending\|verified\|rejected`, mỗi người dùng có thêm `teacher` (trường, tỉnh) (Sprint 6) | Không đổi CSDL. Cần cho hàng chờ xác minh giáo viên |
| Tải lên media trùng nội dung (cùng SHA-256) trả `200` kèm `reused: true` và tệp sẵn có; tải mới trả `201` kèm `reused: false` (Sprint 6) | Không đổi CSDL. Trước đây trả `201` như tạo mới nhưng mô tả mới bị bỏ qua, dễ gây hiểu nhầm |
| Lỗi quá giới hạn tần suất (429) có thông điệp tiếng Việt và `details.retry_after_seconds` (Sprint 6) | Không đổi CSDL. Để màn đăng nhập báo đúng số giây phải chờ |
| Thêm lý do `AGE_PATH` (Sprint 7) | Không đổi CSDL. Khi phụ huynh chưa bật phân tích AI vẫn cần gợi ý theo độ tuổi, và lời giải thích phải nói rõ là theo độ tuổi chứ không phải theo kết quả học |
| `ai_recommendations` thêm `status_changed_at`; `ai_explanation_templates` thêm `created_by`, `approved_at` (Sprint 7) | Biết lúc phụ huynh ẩn/đánh dấu đã làm; mẫu câu cần biết ai soạn để người duyệt phải khác người soạn, và lúc duyệt để ghi nhật ký |
| Ngưỡng tiến độ (`PROGRESS_RULES` trong settings) chuyển sang bảng `ai_rule_settings` (Sprint 7) | Không thêm bảng ngoài thiết kế. Để mức "Đang làm quen / Tiến bộ / Thành thạo" ở trang tiến độ và AI dùng cùng một ngưỡng, admin đổi một chỗ là áp dụng cả hai |
| Loại thông báo mới `recommendation_new` (Sprint 7) | Báo phụ huynh khi gợi ý hàng đầu thay đổi, tối đa 1 lần / 24 giờ, chỉ khi đã bật AI |
| `GET /child/home` chỉ trả `today` và `media` (Sprint 7) | Chủ đề và bài cô giao đã có API riêng từ Sprint 5, không lặp lại |
| Rút đồng ý `ai_analysis` thì xóa gợi ý của trẻ (Sprint 7) | Không còn cơ sở xử lý; giữ lại sẽ trái mục đích đồng ý |
| 16 mẫu câu tiếng Việt v1 được nạp ở trạng thái "đã duyệt" bằng migration (Sprint 7) | Để hệ thống chạy được ngay. **Cần chuyên gia giáo dục mầm non rà soát trước khi ra mắt**; sửa thì tạo phiên bản mới và duyệt trong màn "Cấu hình AI" |
| Hoạt động tại nhà không tính vào giới hạn 2 gợi ý mỗi lĩnh vực, nhưng tối đa 2 hoạt động tại nhà (Sprint 7) | Nếu tính chung, bé đang gặp khó ở một lĩnh vực sẽ không bao giờ nhận được hoạt động tại nhà cho lĩnh vực đó |
| Ô "Bài tiếp theo" sau mỗi lượt học vẫn dùng gợi ý đơn giản của Sprint 3 (Sprint 7) | Cần trả lời ngay trong request; danh sách đầy đủ có ở "Hôm nay học gì" |
| Mọi trả lời `/api/` có `Content-Security-Policy`, `Permissions-Policy`; trả lời có đăng nhập có `Cache-Control: no-store` (Sprint 8) | Không đổi CSDL. ASVS V8.2.1, V14.4 |
| Refresh token cũ gửi lại trong 10 giây ân hạn được cấp cặp token mới thay vì 401 (Sprint 8) | Không đổi CSDL. Trước đây tải lại trang ngay lúc làm mới phiên làm người dùng bị đăng xuất. Ngoài 10 giây vẫn coi là bị đánh cắp và thu hồi mọi phiên |
| Thêm `config.settings.e2e` (Sprint 8) | Chỉ cho bộ E2E: email ghi ra tệp, Celery chạy ngay, nới giới hạn tần suất. Từ chối chạy khi `ENVIRONMENT` là staging hoặc production |
| Thêm bảng `user_mfa` (khoá bí mật TOTP mã hoá Fernet, `last_used_step` chống dùng lại mã) và `user_mfa_recovery_codes` (chỉ lưu SHA-256) (Sprint 9) | FR-AUTH-13 có trong SRS nhưng ERD chưa có bảng. Tách bảng riêng để không thêm cột nhạy cảm vào `users`; khoá bí mật không bao giờ nằm dạng rõ trong DB |
| Thêm thư viện `cryptography` (mã hoá khoá TOTP) và `segno` (vẽ mã QR, không cần dịch vụ ngoài) (Sprint 9); `sentry-sdk` chỉ ở `requirements/prod.txt` | pip-audit sạch. TOTP tự cài đặt theo RFC 6238 (có test với vector chuẩn của RFC), không thêm thư viện OTP |
| Biến môi trường mới: `ADMIN_MFA_REQUIRED`, `MFA_ENCRYPTION_KEY`, `MFA_ISSUER`, `THROTTLE_MFA`, `SENTRY_DSN`, `SENTRY_TRACES_SAMPLE_RATE` (Sprint 9) | Production từ chối khởi động nếu thiếu `MFA_ENCRYPTION_KEY` |
| Production dùng hai role PostgreSQL: `aikids_owner` (migrate) và `aikids_app` (ứng dụng) (Sprint 9) | Không đổi bảng. Role ứng dụng không sửa/xoá được `audit_logs` (doc 08, bảng 31); lệnh `apply_db_privileges` thay cho chạy tay tệp SQL |
| Sao lưu bằng pgBackRest (WAL liên tục + full/differential, mã hoá AES-256) thay cho "WAL + base backup" chung chung (Sprint 9) | Cùng thiết kế doc 09, chọn công cụ cụ thể: có PITR, mã hoá, nén, giữ bản theo số lượng, có sẵn trong kho PGDG. Đã diễn tập khôi phục theo thời điểm |
| Tệp xuất dữ liệu là ZIP (JSON và CSV) thay cho chỉ JSON (Sprint 10) | Sửa thiếu sót: SRS FR-PAR-07 yêu cầu "file JSON/CSV", trước đây chỉ có JSON. Không đổi CSDL; tệp xuất cũ dạng JSON vẫn tải được cho tới khi hết hạn |
| `GET /legal/policies/current` thêm `controller` (Sprint 10) | Không đổi CSDL. Luật 91/2025/QH15 yêu cầu nêu rõ đơn vị chịu trách nhiệm và đầu mối liên hệ; giá trị cấu hình theo môi trường, không nằm trong mã |
| Thêm `jsonschema` vào requirements | Thiết kế yêu cầu validate cấu hình theo JSON Schema |

## 8. Lưu ý triển khai

- Production dùng `config.settings.prod`: bắt buộc `DJANGO_ALLOWED_HOSTS`, khóa ≥ 50 ký tự, `JWT_SIGNING_KEY` khác `DJANGO_SECRET_KEY`; bật HTTPS redirect, HSTS, cookie Secure; Swagger chỉ cho Admin.
- Frontend và API phải cùng tên miền gốc (ví dụ `app.aikids.vn` và `api.aikids.vn`) để cookie `SameSite=Strict` hoạt động.
- Đặt `NUM_PROXIES` bằng số reverse proxy phía trước để lấy đúng IP cho rate limit (`infra/prod` đặt sẵn 1 cho Caddy).
- Mỗi bản phát hành chạy service `release` (migrate bằng role owner → `apply_db_privileges` → collectstatic → `golive_check --deploy-only`). Xem `docs/16-van-hanh-production.md`.
