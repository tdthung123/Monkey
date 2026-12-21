# AI Kids

Nền tảng giáo dục miễn phí, không quảng cáo cho trẻ 3–6 tuổi, có phụ huynh và giáo viên đồng hành.

| Thư mục | Nội dung |
|---|---|
| `docs/` | 12 tài liệu thiết kế Giai đoạn 1 (đã duyệt) + `docs/api/openapi.yaml` sinh tự động |
| `backend/` | Django 5.2 LTS + DRF + PostgreSQL (Giai đoạn 2) |
| `infra/` | Docker Compose cho môi trường dev, SQL phân quyền bảng audit |
| `frontend/` | React + Vite + TypeScript (xem `frontend/README.md`) |

## Trạng thái

**Giai đoạn 2 – Sprint 1 (xong):** khởi tạo dự án, cấu hình theo môi trường, PostgreSQL, Redis, Celery, module `core` (lỗi thống nhất, request id, log JSON che dữ liệu nhạy cảm, audit log chỉ thêm, health check), `accounts` (xác thực đầy đủ, phiên đăng nhập, PIN phụ huynh, đồng ý có phiên bản, xuất/xóa dữ liệu), `teachers` (đăng ký giáo viên, hồ sơ). 

**Giai đoạn 2 – Sprint 2 (xong):** `children` (hồ sơ trẻ, chế độ trẻ, cổng PIN phụ huynh), `learning` (lĩnh vực, kỹ năng, media, bài học, 8 kiểu tương tác kiểm tra bằng JSON Schema, hoạt động tại nhà, quy trình duyệt), `games`, `emotions`, API khu vực trẻ. Tổng 211 test, độ phủ 94%.

**Giai đoạn 2 – Sprint 3 (xong):** `progress` (lượt học được máy chủ chấm lại, chống gửi trùng, tiến độ kỹ năng, dashboard), `classrooms` (lớp, lời mời, mã lớp, quyền do phụ huynh chọn và thu hồi ngay, giao bài, báo cáo lớp), `notifications`, `admin_api` (nhóm quyền, người dùng, xác minh giáo viên, nội dung và quy trình duyệt, media, nhật ký). Tổng 282 test, độ phủ 93%.

**Nguồn kiến thức (sau Sprint 2):** kỹ năng gắn với Chương trình giáo dục mầm non (01/VBHN-BGDĐT), xem `docs/13-curriculum-mapping.md`. Tổng 218 test.

**Giai đoạn 3 – Sprint 4 (xong):** frontend React: design system, 6 trang công khai, đăng ký/đăng nhập/xác minh email/quên và đặt lại mật khẩu, layout 4 vai trò (phụ huynh, giáo viên, admin, trẻ) có bảo vệ route, access token trong bộ nhớ + tự làm mới qua cookie, xử lý lỗi thống nhất, tiếng Việt và tiếng Anh. 37 test frontend; đã chạy thử với backend thật ở 3 cỡ màn hình (375, 768, 1280 px).

**Giai đoạn 3 – Sprint 5 (xong phần mã, chờ thử trên máy thật):** chế độ trẻ đầy đủ (trang chủ, chủ đề, danh sách bài có sao, bài học, trò chơi chọn màn, cảm xúc, bộ sưu tập, màn nghỉ, bài cô giao), 8 trình chạy, kéo-thả bằng cảm ứng hoặc chạm 2 lần, âm thanh, hàng đợi offline. 53 test frontend, 286 test backend; đã chạy thử trong Chromium giả lập iPad và Android.

**Giai đoạn 3 – Sprint 6 (xong):** giao diện phụ huynh (bắt đầu, hồ sơ trẻ, tiến độ có biểu đồ, giáo viên và quyền chia sẻ, quyền riêng tư), giáo viên (lớp, mã lớp, mời, giao bài có chạy thử, báo cáo), quản trị (người dùng, xác minh, nội dung và quy trình duyệt, media, yêu cầu dữ liệu, nhật ký, báo cáo). 57 test frontend, 289 test backend; đã chạy thử cả 3 khu vực trên trình duyệt ở cỡ điện thoại và máy tính.

**Giai đoạn 4 – Sprint 7 (xong):** AI gợi ý theo luật (không dùng mô hình học máy): phân tích kết quả học, gợi ý có lý do và nêu rõ lượng dữ liệu, chỉ phân tích khi phụ huynh đồng ý; ô "Hôm nay học gì" cho bé; màn "Cấu hình AI" cho quản trị (mẫu câu có duyệt, ngưỡng, từ cấm, chạy thử). Bộ 8 kịch bản AI đạt 100%. 62 test frontend, 343 test backend. Mẫu câu giải thích v1 cần chuyên gia giáo dục mầm non rà soát trước khi ra mắt.

**Giai đoạn 5 – Sprint 8 (xong phần kỹ thuật, chờ UAT):** bộ E2E Playwright 60/60 ở 3 cỡ màn hình trên bản build có CSP; ma trận phân quyền tự động cho mọi API; quét ZAP 0 lỗi; thư viện không có lỗ hổng đã biết; 200 người dùng đồng thời: đọc p95 ≈ 70 ms, ghi p95 ≈ 110 ms. Sửa lỗi bị đăng xuất khi tải lại trang ngay lúc làm mới phiên. Báo cáo: [docs/14-kiem-thu-sprint-8.md](docs/14-kiem-thu-sprint-8.md); kế hoạch UAT: [docs/15-uat-plan.md](docs/15-uat-plan.md).

**Giai đoạn 6 – Sprint 9 (xong phần kỹ thuật, chờ hạ tầng thật):** xác thực 2 lớp (TOTP) bắt buộc cho quản trị viên, có mã khôi phục; cấu hình production trong `infra/prod/` (Caddy HTTPS tự động, gunicorn, Celery, Redis, PostgreSQL với sao lưu PITR mã hoá bằng pgBackRest, đã diễn tập khôi phục), SPA trên Vercel với CSP sinh theo môi trường, theo dõi lỗi Sentry/GlitchTip đã lọc dữ liệu cá nhân, CI/CD build → staging → production có duyệt, lệnh `golive_check`. Tài liệu: [docs/16-van-hanh-production.md](docs/16-van-hanh-production.md) (kèm rà soát Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15), [docs/17-huong-dan-su-dung.md](docs/17-huong-dan-su-dung.md).

**Sprint 10 (không cần hạ tầng):**
- Trang Chính sách quyền riêng tư theo Luật 91/2025/QH15: nơi lưu dữ liệu, thời gian lưu, dữ liệu trẻ em, cam kết báo sự cố trong 72 giờ, đơn vị chịu trách nhiệm (cấu hình được).
- Tệp xuất dữ liệu có thêm CSV (sửa thiếu sót so với SRS).
- Lệnh và quy trình ứng phó sự cố ([docs/18](docs/18-ung-pho-su-co.md)).
- Bản nháp hồ sơ đánh giá tác động ([docs/19](docs/19-danh-gia-tac-dong-du-lieu.md)).
- Ước tính chi phí ([docs/20](docs/20-uoc-tinh-chi-phi.md)).

**Còn lại trước ra mắt:** thuê VPS, tên miền, SMTP, object storage; deploy staging và diễn tập khôi phục ở đó; UAT; nạp nội dung thật đã duyệt; luật sư xác nhận các việc pháp lý.

Hướng dẫn chạy backend: [backend/README.md](backend/README.md).
