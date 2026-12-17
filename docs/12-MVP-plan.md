# 12. Kế hoạch triển khai MVP

## 12.1. Mục tiêu MVP
Phát hành công khai phiên bản đầu tiên mà **một phụ huynh bất kỳ có thể đăng ký, tạo hồ sơ cho con, cho con học bằng trò chơi, xem tiến độ và nhận đề xuất AI có lý do**, an toàn và tuân thủ quyền riêng tư. Giáo viên được đưa vào bản MVP ở mức cơ bản (xem điểm cần xác nhận #5).

## 12.2. Phạm vi

| Hạng mục | MVP (v1.0) | v1.1 (sau MVP ~6 tuần) | v2.0 (mở rộng) |
|---|---|---|---|
| Xác thực | Đăng ký, xác minh email, đăng nhập, refresh, quên/đổi mật khẩu, đăng xuất mọi nơi | Quản lý thiết bị; 2FA Admin | Đăng nhập Google (nếu cần) |
| Hồ sơ trẻ | Đầy đủ FR-CHILD (trừ thời lượng/ngày) | Thời lượng/ngày, màn hình nghỉ | Đồng quản lý 2 phụ huynh |
| Nội dung | 6 lĩnh vực, ~30 kỹ năng, **≥ 40 bài học** (mỗi bài 5–8 hoạt động), 8 kiểu tương tác | ≥ 80 bài | Tiếng Anh |
| Trò chơi | 6 trò: Tìm hình đúng, Đếm số lượng, Nhận diện màu, Nhận diện hình dạng, Ghép chữ-hình, Ghi nhớ hình ảnh – mỗi trò 3 cấp | + Ghép hình, Tìm điểm khác biệt, Phân loại đồ vật, Nhận diện cảm xúc (dạng trò chơi) | Thêm cấp độ |
| Cảm xúc | 6 cảm xúc, 12 hoạt động (truyện + tình huống) | Thêm tình huống | |
| Tiến độ | Tổng quan, kỹ năng, biểu đồ tuần/tháng, lịch sử | Báo cáo ngày chi tiết | Xuất PDF |
| AI | Rule-based đầy đủ, mẫu câu đã duyệt, bộ lọc từ cấm, chạy sau lượt + hằng đêm | Phản hồi đề xuất (ẩn/đã làm) dùng để tinh chỉnh | LLM viết lại giải thích (tùy chọn) |
| Hoạt động tại nhà | ≥ 30 hoạt động | ≥ 60 | |
| Giáo viên | Đăng ký + xác minh, lớp, mời qua mã lớp/email, phụ huynh duyệt/thu hồi, xem tiến độ, giao bài, báo cáo lớp cơ bản | Giáo viên tạo hoạt động riêng | |
| Admin | Đầy đủ quản lý nội dung, media, duyệt, người dùng, xác minh giáo viên, AI settings, yêu cầu dữ liệu, audit log | Phân nhóm quyền chi tiết, báo cáo sử dụng | |
| Quyền riêng tư | Đồng ý theo mục đích, rút đồng ý, xuất & xóa dữ liệu | | |
| Hạ tầng | Docker, CI/CD, staging + production, backup + PITR, giám sát | Load test định kỳ | PWA/offline mạnh hơn |

## 12.3. Lộ trình (đề xuất, 1 nhóm nhỏ 2–3 dev + 1 người làm nội dung)

| Sprint (2 tuần) | Giai đoạn | Kết quả bàn giao | Tiêu chí hoàn thành |
|---|---|---|---|
| 0 | 1 – Thiết kế | 12 tài liệu này được duyệt; chốt các điểm cần xác nhận | Chủ dự án phê duyệt |
| 1 | 2 – Backend | Khởi tạo repo, Docker Compose, settings theo môi trường, CI; app `core`, `accounts` (auth đầy đủ, consent) | Test auth pass, Swagger chạy |
| 2 | 2 – Backend | `children`, child session, `learning` (danh mục, kỹ năng, bài học, media, JSON Schema), `games`, `emotions` | Test IDOR + validation config pass |
| 3 | 2 – Backend | `progress` (attempt idempotent, skill_progress), `classrooms`/`teachers` (mời, duyệt, thu hồi, giao bài), `notifications`, admin API | Test thu hồi quyền có hiệu lực ngay |
| 4 | 3 – Frontend | Design system, trang công khai, auth, layout 4 vai trò, xử lý token & lỗi | Responsive 3 cỡ màn hình |
| 5 | 3 – Frontend | Chế độ trẻ + 8 thành phần trình chạy + 6 trò chơi, âm thanh, kéo-thả cảm ứng, hàng đợi offline | Thử trên iPad/Android thật |
| 6 | 3 – Frontend | Dashboard phụ huynh (biểu đồ), quyền riêng tư, giáo viên, admin (CRUD nội dung, duyệt, media) | Không còn nút chết |
| 7 | 4 – AI | `ai_engine` (analyzer, rules, recommendation, explanation, safety), Celery, dashboard đề xuất, màn hình cấu hình AI | Bộ kịch bản AI pass 100% |
| 8 | 5 – Kiểm thử | Integration/API/E2E (Playwright), security test (OWASP ASVS L1 checklist, quét ZAP), responsive, hiệu năng; UAT với 5–10 gia đình + 1–2 giáo viên | Không còn lỗi mức nghiêm trọng/cao |
| 9 | 6 – Triển khai | Production, domain, HTTPS, backup diễn tập, giám sát, tài liệu người dùng; nạp nội dung thật đã duyệt | Checklist go-live đạt |

**Ước tính:** ~20 tuần (≈ 5 tháng) đến v1.0. Nội dung (hình, âm thanh, kịch bản 40 bài + 6 trò + 30 hoạt động tại nhà) phải sản xuất **song song từ Sprint 1** – đây là đường găng thực sự của dự án.

## 12.4. Checklist go-live
- [ ] Luật sư rà soát Điều khoản, Chính sách quyền riêng tư, luồng đồng ý, nghĩa vụ đánh giá tác động xử lý dữ liệu.
- [ ] Toàn bộ nội dung trẻ em và mẫu câu AI đã được duyệt bởi người có chuyên môn giáo dục mầm non.
- [ ] HTTPS + HSTS, CSP, rate limit, 2FA Admin, bí mật trong biến môi trường.
- [ ] Backup tự động + diễn tập khôi phục thành công.
- [ ] Giám sát lỗi/uptime và cảnh báo hoạt động.
- [ ] Không có dữ liệu demo trong production (truy vấn `is_demo=true` = 0).
- [ ] Kế hoạch ứng phó sự cố lộ lọt dữ liệu và đầu mối liên hệ.

## 12.5. Rủi ro chính
| Rủi ro | Ảnh hưởng | Giảm thiểu |
|---|---|---|
| Thiếu nội dung chất lượng (hình, âm thanh) | Cao | Bắt đầu sớm; trình soạn Admin tốt; dùng kho ảnh có giấy phép rõ ràng; TTS tiếng Việt tạo sẵn rồi duyệt |
| Pháp lý dữ liệu trẻ em | Cao | Luật sư sớm; tối thiểu hóa dữ liệu; hạ tầng tại VN |
| Đề xuất AI thiếu hợp lý | Trung bình | Ngưỡng dữ liệu, bộ kịch bản test, chuyên gia giáo dục duyệt quy tắc, thu phản hồi phụ huynh |
| Chi phí vận hành cho sản phẩm miễn phí | Trung bình | Kiến trúc tối giản (1 VPS + managed DB + object storage), không phụ thuộc AI trả phí; ước tính chi phí ở giai đoạn 6 |
| Trải nghiệm cảm ứng trên thiết bị cũ | Trung bình | Kiểm thử thiết bị thật, giới hạn kích thước bundle/media |
