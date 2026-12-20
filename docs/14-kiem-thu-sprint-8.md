# 14. Báo cáo kiểm thử (Sprint 8)

Ngày chạy: 20/12/2026. Mã nguồn ở nhánh `sprint-8-testing`. Mọi số liệu dưới đây là kết quả chạy thật trên máy phát triển (4 nhân CPU). Cách chạy lại có ở cuối mỗi mục.

Tiêu chí hoàn thành của Sprint 8 (doc 12) là **không còn lỗi ở mức nghiêm trọng hoặc cao**.

| Hạng mục | Kết quả |
|---|---|
| Test backend (pytest) | 348 đạt, gồm 3 test tích hợp mới |
| Test frontend (vitest) | 62 đạt |
| E2E trên trình duyệt (Playwright) | 60/60 đạt ở 3 cỡ màn hình: máy tính 1280 px, máy tính bảng 768 px, điện thoại Pixel 7 |
| Quét ZAP API (có đăng nhập) | 0 lỗi, 2 cảnh báo nhẹ, 113 mục đạt |
| Quét ZAP trang web | 0 lỗi. Cảnh báo về header đã được xử lý bằng cấu hình header bảo mật (mục 3.3) |
| Thư viện có lỗ hổng đã biết | Không có (pip-audit, npm audit) |
| Hiệu năng ở 200 người dùng đồng thời | Đọc p95 63–75 ms (mục tiêu < 300 ms). Ghi p95 110 ms (mục tiêu < 500 ms) |
| Trang của bé trên 4G chậm, CPU chậm 4 lần | Mở trang chủ của bé 2,3 s; từ chủ đề đến bài học 2,5 s (mục tiêu < 3 s) |
| Lỗi nghiêm trọng hoặc cao còn mở | Không có |

## 1. E2E (Playwright)

Mã nguồn nằm ở `frontend/e2e/`. Bộ E2E chạy với backend thật và **bản build production** của frontend, có header CSP giống môi trường thật. Nhờ vậy, nếu CSP làm hỏng ứng dụng thì CI báo lỗi.

Có 2 nhóm test:
- `public.spec.ts`: 10 trang công khai, trang 404, chặn các khu vực cần đăng nhập, đổi ngôn ngữ. Mỗi trang đều kiểm tra không bị tràn ngang.
- `journeys.spec.ts` gồm 7 luồng chạy nối tiếp nhau. Mỗi lần chạy tự tạo tài khoản mới.
  1. Phụ huynh đăng ký. Trước khi xác minh email, trang hiện banner nhắc xác minh. Phụ huynh mở liên kết trong email, rồi thiết lập lần đầu: đồng ý xử lý dữ liệu, tạo hồ sơ bé, đặt PIN. Tải lại trang thì vẫn còn đăng nhập.
  2. Bé học bài "Đếm hình tròn". Chế độ trẻ vẫn giữ sau khi tải lại trang. Thoát chế độ trẻ phải nhập PIN; PIN sai bị từ chối. Phụ huynh xem được biểu đồ và chi tiết lượt học.
  3. Giáo viên đăng ký và xác minh email; tài khoản ở trạng thái chờ. Quản trị viên xác minh giáo viên. Giáo viên tạo lớp và nhận mã lớp.
  4. Phụ huynh vào lớp bằng mã. Giáo viên giao bài, bé làm "Bài cô giao", giáo viên thấy kết quả.
  5. Quản trị viên soạn bài và gửi duyệt. Người soạn **không tự duyệt được**; một quản trị viên khác duyệt và xuất bản. Bé thấy bài mới.
  6. Khi chưa có đồng ý AI, bé chỉ nhận gợi ý theo độ tuổi. Phụ huynh bật đồng ý AI thì gợi ý dựa trên kết quả học. Phụ huynh ẩn được gợi ý, bé thấy mục "Hôm nay học gì". Ở màn quản trị, bộ 8 kịch bản AI đều đạt.
  7. Phụ huynh xuất dữ liệu và tải tệp về. Phụ huynh rút đồng ý AI thì gợi ý quay về chế độ theo độ tuổi.

Mọi test đều thất bại nếu trình duyệt có lỗi JavaScript hoặc lỗi trong console, kể cả khi CSP chặn tài nguyên.

**Chạy lại:** xem `frontend/e2e/README.md`. Trên CI, job `.github/workflows/e2e.yml` chạy bộ E2E sau mỗi lần push.

## 2. Kiểm thử tích hợp API

Mã nguồn nằm ở `backend/tests/integration/`.
- `test_access_matrix.py`: lấy **mọi thao tác trong OpenAPI** (hơn 100), rồi gọi từng thao tác với 5 loại người gọi: chưa đăng nhập, token chế độ trẻ, phụ huynh, giáo viên, admin không thuộc nhóm nào. Test kiểm tra người ngoài đối tượng của API bị từ chối (401/403). Riêng dữ liệu của bé được chia sẻ cho giáo viên thì trả 404, để không lộ id có tồn tại hay không. API mới thêm sau này sẽ tự được kiểm tra.
- `test_learning_loop.py`: chạy cả vòng bé làm bài → báo cáo cho phụ huynh → giáo viên xem trong phạm vi được cho phép → gợi ý AI sau khi phụ huynh đồng ý → phụ huynh rút đồng ý thì chế độ trẻ và quyền của giáo viên đóng ngay.
- `test_query_counts.py`: chống lỗi N+1. Test đo số truy vấn SQL của 10 màn hình bận nhất, thêm dữ liệu gấp 4 lần rồi đo lại. Số truy vấn không được tăng và không màn nào quá 15.

## 3. Bảo mật

### 3.1. Quét tự động

| Công cụ | Đối tượng | Kết quả |
|---|---|---|
| OWASP ZAP `zap-api-scan` | Toàn bộ OpenAPI, đăng nhập bằng token phụ huynh | 0 lỗi. 2 cảnh báo: (a) header `Server` lộ tên máy chủ, do dùng máy chủ phát triển; production sẽ ẩn ở reverse proxy (`server_tokens off`, Sprint 9). (b) Đường dẫn ngoài `/api` trả 400 dạng HTML; không lộ thông tin |
| OWASP ZAP `zap-baseline` | Trang web (bản build) | 0 lỗi. Cảnh báo thiếu CSP, X-Frame-Options, nosniff đã được xử lý (mục 3.3) |
| pip-audit | `requirements/prod.txt` | Không có lỗ hổng đã biết |
| npm audit | `frontend` (kể cả devDependencies) | 0 lỗ hổng |

**Chạy lại ZAP:**

```
docker run --rm --network host -v $PWD:/zap/wrk zaproxy/zap-stable zap-api-scan.py \
  -t /zap/wrk/openapi.yaml -f openapi -O http://127.0.0.1:8000
```

Thêm `-e ZAP_AUTH_HEADER=Authorization -e ZAP_AUTH_HEADER_VALUE="Bearer <token>"` để quét các API cần đăng nhập.

### 3.2. Checklist OWASP ASVS 4.0.3 mức 1

Cách ghi trong bảng:
- **Đạt**: có bằng chứng trong mã hoặc test.
- **Sprint 9**: thuộc phần triển khai hạ tầng.
- **Không áp dụng**: hệ thống không có chức năng đó.

| Mục | Yêu cầu (tóm tắt) | Trạng thái | Bằng chứng |
|---|---|---|---|
| V2.1.1 | Mật khẩu ≥ 12 ký tự | **Chưa đạt (chấp nhận)** | Hệ thống giữ 8 ký tự theo thiết kế đã duyệt. Chủ dự án chọn giữ 8 ngày 20/12/2026. Bù lại có chặn mật khẩu phổ biến, giới hạn tần suất và khóa tài khoản sau 5 lần sai. Đổi lại chỉ cần sửa `min_length` và `src/lib/password.ts` |
| V2.1.2–2.1.4 | Cho phép mật khẩu dài, mọi ký tự, không cắt bớt | Đạt | Django lưu mật khẩu đầy đủ, băm bằng Argon2 |
| V2.1.5–2.1.6 | Đổi mật khẩu cần mật khẩu cũ | Đạt | `change_password`; test trong `test_account.py` |
| V2.1.7 | Chặn mật khẩu phổ biến hoặc đã lộ | Đạt | `CommonPasswordValidator` (danh sách khoảng 20.000 mật khẩu) |
| V2.1.9 | Không bắt buộc quy tắc kiểu chữ hoa, ký tự đặc biệt | Đạt | Chỉ kiểm tra độ dài và danh sách mật khẩu phổ biến |
| V2.1.12 | Cho phép xem mật khẩu khi gõ | Đạt | Nút "Hiện mật khẩu" |
| V2.2.1 | Chống dò mật khẩu | Đạt | Giới hạn đăng nhập 5 lần/phút theo IP; khóa tài khoản sau 5 lần sai (`test_lockout_after_five_failures`, `test_login_throttle_per_ip`) |
| V2.2.2–2.2.3 | Thông báo khi có thay đổi bảo mật | Đạt | Gửi email khi đặt lại hoặc đổi mật khẩu, khi lên lịch xóa tài khoản |
| V2.3.1 | Mật khẩu ban đầu do hệ thống tạo | Không áp dụng | Người dùng tự đặt mật khẩu |
| V2.5.1–2.5.4 | Khôi phục tài khoản an toàn, không lộ email có tồn tại | Đạt | Liên kết đặt lại mật khẩu dùng một lần, hết hạn sau 1 giờ, thu hồi mọi phiên; trả lời giống nhau dù email có hay không (`test_auth.py`) |
| V2.5.6 | Quên mật khẩu không qua câu hỏi bí mật | Đạt | Chỉ dùng liên kết qua email |
| V2.7, V2.8 | Xác thực ngoài băng tần, OTP | Không áp dụng ở L1 | 2FA cho quản trị viên: xem mục 5 |
| V3.1.1 | Không để token phiên trong URL | Đạt | Access token chỉ ở header; refresh token ở cookie |
| V3.2.1–3.2.3 | Tạo token mới khi đăng nhập; token ngẫu nhiên; lưu an toàn | Đạt | JWT ký bằng khóa từ biến môi trường; refresh token xoay vòng; cookie `HttpOnly`, `Secure` (production), `SameSite=Strict`, path chỉ `/api/v1/auth/` |
| V3.3.1–3.3.2 | Đăng xuất và hết hạn có hiệu lực thật | Đạt | Access token 15 phút, refresh token 7 ngày; đăng xuất thu hồi phiên ở máy chủ (`TestLogout`) |
| V3.3.3 | Đổi mật khẩu thì thu hồi phiên khác | Đạt | `revoke_all_sessions` trong `change_password` và `reset_password` |
| V3.4.1–3.4.3 | Thuộc tính cookie | Đạt | Như V3.2 |
| V3.5.2–3.5.3 | Token không trạng thái được ký và kiểm tra | Đạt | simplejwt HS256; kiểm tra `token_type`, `scope`, phiên còn hiệu lực |
| V4.1.1–4.1.3 | Kiểm tra quyền ở máy chủ, đặc quyền tối thiểu | Đạt | Mọi view có `permission_classes`; nhóm quyền admin; `test_access_matrix.py` |
| V4.1.5 | Lỗi phân quyền thì từ chối an toàn | Đạt | Mặc định `IsAuthenticated`; truy cập đối tượng của người khác trả 404 |
| V4.2.1 | Chống IDOR | Đạt | Test IDOR ở từng app; ma trận phân quyền |
| V4.2.2 | Chống CSRF | Đạt | API dùng Bearer token. Endpoint refresh đọc cookie nhưng có `CookieRequestGuard` (kiểm tra Origin và header riêng) và cookie `SameSite=Strict` |
| V4.3.1 | Giao diện quản trị cần xác thực mạnh | Đạt (Sprint 9) | Nhóm quyền, nhật ký, và 2FA (TOTP) bắt buộc cho quản trị viên ở production |
| V5.1.1–5.1.5 | Kiểm tra dữ liệu đầu vào | Đạt | DRF serializer, JSON Schema cho cấu hình nội dung, chuyển hướng chỉ trong ứng dụng |
| V5.2.x | Làm sạch dữ liệu (HTML, SVG) | Đạt | Làm sạch SVG khi tải lên; React tự escape nội dung (không dùng `dangerouslySetInnerHTML`) |
| V5.3.x | Mã hóa đầu ra, chống injection | Đạt | Truy vấn qua ORM (không ghép chuỗi SQL); ZAP không phát hiện injection |
| V5.5.x | Giải tuần tự an toàn | Đạt | Chỉ dùng JSON, không dùng pickle hay YAML từ người dùng |
| V6.2.1–6.2.2 | Thuật toán mã hóa chuẩn | Đạt | Argon2id; HMAC cho băm IP; `secrets` cho token |
| V6.4.1 | Không hardcode bí mật | Đạt | Mọi bí mật lấy từ biến môi trường. Test và E2E tạo mật khẩu ngẫu nhiên mỗi lần chạy (mật khẩu cố định trong `conftest.py` đã được thay) |
| V7.1.1–7.1.2 | Không ghi mật khẩu hoặc token vào log | Đạt | Bộ lọc che dữ liệu nhạy cảm (`test_redaction`) |
| V7.4.1 | Lỗi không lộ chi tiết bên trong | Đạt | Lỗi 500 có định dạng thống nhất, không có stack trace (`test_unhandled_exception_returns_uniform_500`) |
| V8.2.1 | Không cache dữ liệu nhạy cảm | Đạt | Mới thêm: `Cache-Control: no-store` cho mọi trả lời API có đăng nhập (`ApiSecurityHeadersMiddleware`) |
| V8.3.1 | Dữ liệu nhạy cảm không nằm trong query string | Đạt | Token xác minh email và đặt lại mật khẩu nằm trong liên kết email (cách làm thông thường); trang dùng xong gửi bằng POST; `Referrer-Policy: same-origin` |
| V8.3.2 | Người dùng xuất và xóa được dữ liệu | Đạt | Xuất dữ liệu, xóa tài khoản, xóa hồ sơ bé (E2E luồng 7, `TestAccountDeletion`) |
| V9.1.x | TLS cho mọi kết nối | Sprint 9 | Production đã bật HSTS và chuyển hướng HTTPS (`prod.py`); chứng chỉ cấu hình ở Sprint 9 |
| V10.3.2 | Thư viện không có lỗ hổng | Đạt | Phiên bản cố định; kết quả pip-audit và npm audit ở mục 3.1 |
| V12.1.1 | Giới hạn kích thước tệp | Đạt | Ảnh ≤ 5 MB, âm thanh ≤ 2 MB, request ≤ 2 MB |
| V12.2.1 | Kiểm tra loại tệp thật | Đạt | Đọc byte đầu tệp để nhận dạng, không tin phần đuôi tên tệp |
| V12.4.1 | Tệp tải lên không chạy được | Đạt | Lưu trong object storage hoặc thư mục media, phục vụ như tệp tĩnh |
| V13.1.x | API chỉ nhận đúng phương thức và kiểu dữ liệu | Đạt | 405 cho phương thức sai (`test_method_not_allowed`); chỉ nhận JSON |
| V13.2.x | CORS chặt | Đạt | `CORS_ALLOWED_ORIGINS` là danh sách cụ thể, không dùng `*` |
| V14.2.1 | Thư viện cập nhật | Đạt | Như V10.3.2 |
| V14.3.2 | Tắt chế độ debug ở production | Đạt | `prod.py`: `DEBUG=False`; Swagger chỉ cho admin |
| V14.4.x | Header bảo mật | Đạt (API), Sprint 9 (máy chủ web) | API có CSP, nosniff, X-Frame-Options DENY, Referrer-Policy, Permissions-Policy. Trang web: header ở `infra/web/security-headers.conf`; E2E đã chạy với đúng các header đó |
| V14.5.x | Kiểm tra Origin, Host | Đạt | `ALLOWED_HOSTS` bắt buộc ở production; endpoint refresh kiểm tra Origin |

### 3.3. Thay đổi trong Sprint 8

| Thay đổi | Lý do |
|---|---|
| `ApiSecurityHeadersMiddleware`: mọi trả lời `/api/` có `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` và `Permissions-Policy`. Trả lời có đăng nhập thêm `Cache-Control: no-store` | ASVS V8.2.1, V14.4. Không đổi CSDL |
| Header bảo mật cho trang web (`vite.config.ts` phần `preview.headers` và `infra/web/security-headers.conf`) | ZAP cảnh báo thiếu CSP, X-Frame-Options, nosniff. E2E chạy trên bản build có các header này |
| Mật khẩu dùng trong test được tạo ngẫu nhiên mỗi lần chạy | Quy tắc không hardcode mật khẩu |

## 4. Hiệu năng

**Kiểm thử tải** (`backend/perf/locustfile.py`, 200 người dùng đồng thời trong 3 phút):
- Mỗi người dùng mô phỏng một gia đình: phụ huynh xem tổng quan và gợi ý, bé duyệt chủ đề và làm bài.
- Máy chủ là gunicorn 3 worker, chạy trên cùng máy 4 nhân với công cụ đo. Celery chạy ngay trong request, nặng hơn production (production chạy nền).
- Số liệu lấy sau khi đủ 200 người dùng; tổng cộng 39.941 request, 0 lỗi.

| API | p50 | p95 | p99 |
|---|---|---|---|
| `GET /child/home` | 21 ms | 70 ms | 460 ms |
| `GET /child/categories/{code}/items` | 22 ms | 70 ms | 250 ms |
| `GET /child/lessons/{id}` | 17 ms | 69 ms | 480 ms |
| `GET /children/{id}/progress/summary` | 17 ms | 67 ms | 370 ms |
| `GET /children/{id}/recommendations` | 24 ms | 75 ms | 560 ms |
| `POST /child/attempts` (ghi, có chạy phân tích AI) | 59 ms | 110 ms | 560 ms |
| `POST /auth/login` | 2,5 s | 3,1 s | 3,1 s |

Đăng nhập chậm vì Argon2 cố ý tốn CPU để chống dò mật khẩu, và bài đo cho 20 người đăng nhập mỗi giây. Thực tế phụ huynh chỉ đăng nhập vài lần mỗi tuần, nhờ có refresh token. Nếu cần, có thể tăng số worker hoặc CPU ở Sprint 9.

**Trang web trên mạng chậm:** đo bằng Chromium, giả lập "Slow 4G" (1,6 Mbps, độ trễ 150 ms) và CPU chậm 4 lần, không dùng cache.

| Màn hình | Thời gian đến khi dùng được |
|---|---|
| Trang chủ công khai | 1,8 s (LCP 1,8 s, tải 219 kB) |
| Trang đăng nhập | 2,4 s |
| Trang chủ của bé | 2,3 s |
| Từ chủ đề đến khi mở bài học | 2,5 s |

Gói JS chính sau nén gzip là 214 kB, chủ yếu là React, router, TanStack Query và i18next. Các khu vực cần đăng nhập được tách thành từng gói theo route.

**Chạy lại:** xem phần đầu `backend/perf/locustfile.py`. Tài khoản kiểm thử tải được tạo bằng `perf/seed_perf_users.py`; script này từ chối chạy trên staging và production.

## 5. Lỗi tìm được và việc còn mở

| # | Mức | Vấn đề | Trạng thái |
|---|---|---|---|
| 1 | Cao | Tải lại trang (hoặc mở 2 tab cùng lúc) ngay khi ứng dụng đang làm mới phiên làm người dùng **bị đăng xuất**. Nguyên nhân: refresh token xoay vòng, trình duyệt huỷ request đầu nên không nhận cookie mới, rồi gửi lại cookie cũ; máy chủ coi đó là tranh chấp và trả 401 | **Đã sửa.** Trong 10 giây ân hạn, máy chủ cấp cặp token mới thay vì từ chối. Ngoài khoảng đó, token cũ vẫn bị coi là bị đánh cắp và mọi phiên bị thu hồi. Test: `test_concurrent_rotation_race_is_not_treated_as_theft` |
| 2 | Trung bình | Trang web chưa có CSP và các header bảo mật | **Đã sửa** ở cấu hình (mục 3.3); áp dụng trên máy chủ thật ở Sprint 9 |
| 3 | Trung bình | Mật khẩu tối thiểu 8 ký tự chưa đạt ASVS V2.1.1 | **Chấp nhận rủi ro**: chủ dự án chọn giữ 8 ký tự theo thiết kế (20/12/2026) |
| 4 | Thấp | Header `Server` lộ tên máy chủ | Sprint 9: ẩn ở reverse proxy |
| 5 | — | Xác thực 2 lớp cho quản trị viên: SRS (FR-AUTH-13) ghi bắt buộc khi phát hành công khai, còn doc 12 xếp vào v1.1 | Chủ dự án quyết định làm ở Sprint 9, trước khi ra mắt (20/12/2026) |
| 6 | — | UAT với gia đình và giáo viên thật | Đã có kế hoạch (`docs/15-uat-plan.md`); cần chủ dự án tổ chức |
