# AI Kids – Bộ tài liệu Giai đoạn 1: Phân tích & Thiết kế

> Trạng thái: **Đã phê duyệt ngày 17/12/2026** (chủ dự án: "Đồng ý toàn bộ" các đề xuất mặc định ở mục C). Đây là thiết kế chuẩn cho Giai đoạn 2. Mọi thay đổi sau này phải ghi rõ lý do.
>
> Còn mở (không chặn Giai đoạn 2): điểm 15 (nguồn và người duyệt nội dung), 16 (tên miền, repo, ngân sách), 17 (luật sư rà soát).

## A. Mục lục

| # | Tài liệu | File |
|---|---|---|
| 1 | SRS hoàn chỉnh | [01-SRS.md](01-SRS.md) |
| 2 | Danh sách Actors | [02-actors-03-use-cases.md](02-actors-03-use-cases.md) (phần 02) |
| 3 | Danh sách Use Cases + đặc tả use case trọng yếu | [02-actors-03-use-cases.md](02-actors-03-use-cases.md) (phần 03) |
| 4 | Use Case Diagram (Mermaid) | [04-06-diagrams.md](04-06-diagrams.md) (phần 04) |
| 5 | Activity Diagram – quy trình học của trẻ | [04-06-diagrams.md](04-06-diagrams.md) (phần 05) |
| 6 | Sequence Diagram – AI phân tích & đề xuất | [04-06-diagrams.md](04-06-diagrams.md) (phần 06) |
| 7 | ERD chi tiết | [07-ERD.md](07-ERD.md) |
| 8 | Thiết kế Database PostgreSQL | [08-database-design.md](08-database-design.md) |
| 9 | Kiến trúc tổng thể | [09-architecture.md](09-architecture.md) |
| 10 | Danh sách API | [10-API.md](10-API.md) |
| 11 | Danh sách màn hình UI/UX | [11-UI-UX-screens.md](11-UI-UX-screens.md) |
| 12 | Kế hoạch triển khai MVP | [12-MVP-plan.md](12-MVP-plan.md) |

Sơ đồ Mermaid hiển thị trực tiếp trên GitHub, GitLab, VS Code (có extension) hoặc dán vào https://mermaid.live.

## B. Các quyết định kỹ thuật quan trọng

| # | Quyết định | Lý do | Tài liệu |
|---|---|---|---|
| 1 | **Trẻ vào học qua "Chế độ trẻ"** do phụ huynh mở, dùng *child token* giới hạn quyền (chỉ gọi API `/child/*`), thoát bằng PIN phụ huynh | Trẻ không có tài khoản; chạm nhầm không thể vào khu vực phụ huynh; backend vẫn kiểm soát quyền | 03, 09 |
| 2 | **Access token trong bộ nhớ, refresh token trong cookie HttpOnly**, xoay vòng + blacklist | Giảm rủi ro XSS đánh cắp token so với lưu localStorage | 09 |
| 3 | **Không có điểm tổng**; tiến độ theo kỹ năng với 4 mức mô tả tích cực + số liệu gốc | Theo yêu cầu "không dùng một điểm số đơn lẻ", tránh gắn nhãn trẻ | 01, 09 |
| 4 | **AI rule-based có ngưỡng dữ liệu tối thiểu** (≥ 3 lượt, ≥ 10 câu / 30 ngày), mọi đề xuất kèm lý do, bằng chứng, phiên bản quy tắc | Không suy diễn từ dữ liệu ít; giải thích và kiểm tra lại được | 06, 09 |
| 5 | **LLM chỉ diễn đạt lại**, dữ liệu gửi đi ẩn danh, có timeout và fallback mẫu câu đã duyệt | Không phụ thuộc AI trả phí; hệ thống chạy đủ khi tắt LLM | 06 |
| 6 | **Hoạt động cảm xúc không tham gia đánh giá năng lực** | Tránh mọi hình thức "chẩn đoán" | 01 |
| 7 | **8 kiểu tương tác dùng chung** cho bài học và 10 trò chơi; nội dung cấu hình bằng JSONB được validate theo JSON Schema | Thêm nội dung không cần lập trình lại, giảm code trùng | 08, 11 |
| 8 | **Bổ sung 11 bảng** (tổng 31), mỗi bảng có lý do; tách rõ *quyền giáo viên* và *thành viên lớp* | Đáp ứng đủ chức năng, tránh trùng | 07 |
| 9 | **`learning_results` là nguồn dữ liệu gốc duy nhất, chỉ thêm**; `skill_progress` là bảng tổng hợp tính lại được | Toàn vẹn dữ liệu, AI và dashboard đọc nhanh | 08 |
| 10 | **Gửi kết quả cuối lượt với `client_attempt_id`** (idempotent) + hàng đợi offline; backend tự chấm lại | Hoạt động khi mạng yếu, không tin số liệu từ client | 05, 10 |
| 11 | **Không tìm kiếm trẻ**: giáo viên chỉ kết nối qua lời mời email hoặc mã lớp, phụ huynh chọn trẻ và phạm vi; thu hồi có hiệu lực ngay | Đồng ý chủ động của phụ huynh, chống lộ dữ liệu | 03, 07 |
| 12 | **UUID (v7) cho thực thể lộ trên URL**, truy cập sai chủ trả 404 + test IDOR tự động | Chống IDOR nhiều lớp | 08, 09 |
| 13 | **Thu thập tối thiểu**: biệt danh, tháng-năm sinh (hoặc chỉ nhóm tuổi), avatar có sẵn; không ảnh thật, không giới tính | Nguyên tắc tối thiểu hóa dữ liệu | 01, 08 |
| 14 | **Backend, DB, media đặt tại Việt Nam** (khuyến nghị), frontend tĩnh trên Vercel | Giảm nghĩa vụ chuyển dữ liệu cá nhân ra nước ngoài | 01, 09 |
| 15 | **Monorepo** `backend/`, `frontend/`, `docs/`, `infra/`; tầng Service/Selector tách khỏi View | Dễ bảo trì, đúng yêu cầu tách lớp | 09 |

## C. Các điểm cần anh/chị xác nhận

Mỗi điểm có **đề xuất mặc định** – nếu đồng ý với tất cả, chỉ cần trả lời "Đồng ý toàn bộ".

| # | Câu hỏi | Đề xuất mặc định |
|---|---|---|
| 1 | Bổ sung công nghệ: Redis, Celery, Vite, TypeScript, i18next, TanStack Query, dnd-kit, Argon2 | Đồng ý toàn bộ (lý do ở tài liệu 09 mục 9.2) |
| 2 | Hạ tầng backend/DB/media đặt tại Việt Nam hay nước ngoài (AWS/GCP Singapore…)? | Việt Nam (VPS + PostgreSQL + Object Storage S3-compatible trong nước) |
| 3 | Thông tin tuổi của trẻ: tháng-năm sinh hay chỉ nhóm tuổi? | Tháng-năm sinh (tùy chọn), bắt buộc ít nhất nhóm tuổi |
| 4 | Ảnh đại diện trẻ: chỉ avatar có sẵn hay cho tải ảnh thật? | Chỉ avatar có sẵn |
| 5 | Module giáo viên nằm trong MVP v1.0 hay để v1.1? | Trong MVP ở mức cơ bản (xem tài liệu 12) |
| 6 | Cách giáo viên kết nối: lời mời email, mã lớp, hay cả hai? | Cả hai |
| 7 | Một tài khoản có thể vừa là phụ huynh vừa là giáo viên? | Không ở MVP (một vai trò/tài khoản, dùng 2 email nếu cần) |
| 8 | Một trẻ có thể do 2 phụ huynh cùng quản lý (bố và mẹ)? | Để v2.0; MVP mỗi trẻ một chủ sở hữu |
| 9 | Âm thanh hướng dẫn: thu âm giọng người hay TTS tạo sẵn rồi duyệt? | TTS tiếng Việt tạo sẵn, duyệt chất lượng; thu âm giọng người cho lời chào/khen |
| 10 | Thời lượng học gợi ý mỗi ngày: có làm không, mặc định bao nhiêu? | Có (v1.1), mặc định 20 phút, phụ huynh chỉnh được |
| 11 | Ngưỡng dữ liệu AI (3 lượt / 10 câu / 30 ngày) và 4 mức tiến độ | Đồng ý, Admin chỉnh được sau |
| 12 | Có dùng LLM ở giai đoạn mở rộng không? Nhà cung cấp nào? | Chưa dùng ở MVP; quyết định ở giai đoạn 4 |
| 13 | Thời gian lưu audit log và thời gian ân hạn xóa dữ liệu | Audit log 12 tháng; ân hạn xóa 30 ngày |
| 14 | Danh sách 6 trò chơi trong MVP (tài liệu 12) | Đồng ý |
| 15 | Ai cung cấp/duyệt nội dung giáo dục và hình ảnh, âm thanh? Đã có chuyên gia giáo dục mầm non chưa? | Cần anh/chị cho biết – đây là đường găng của dự án |
| 16 | Đã có tên miền, tài khoản GitHub/repo, ngân sách hạ tầng hằng tháng chưa? | Cần anh/chị cho biết (không chặn Giai đoạn 2, cần trước Giai đoạn 6) |
| 17 | Có luật sư/đơn vị tư vấn pháp lý để rà soát chính sách dữ liệu trẻ em không? | Bắt buộc trước khi phát hành công khai |

## D. Ghi chú pháp lý
Định hướng trong tài liệu dựa trên Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 (hiệu lực 01/01/2026) và Nghị định 356/2025/NĐ-CP hướng dẫn thi hành. Đây là định hướng kỹ thuật, **không phải tư vấn pháp lý**. Nguồn tham khảo:
- [Luật BVDLCN 2025 – Thư viện Pháp luật](https://thuvienphapluat.vn/van-ban/Bo-may-hanh-chinh/Luat-Bao-ve-du-lieu-ca-nhan-2025-so-91-2025-QH15-625628.aspx)
- [Nghị định 356/2025/NĐ-CP – Thư viện Pháp luật](https://thuvienphapluat.vn/van-ban/Quyen-dan-su/Nghi-dinh-356-2025-ND-CP-huong-dan-Luat-Bao-ve-du-lieu-ca-nhan-687428.aspx)
- [PwC – Luật Bảo vệ dữ liệu cá nhân mới](https://www.pwc.com/vn/vn/publications/legal-news-brief/250811-personal-data-protection-law.html)

## E. Bước tiếp theo
Sau khi anh/chị xác nhận mục C, Giai đoạn 2 (Backend) bắt đầu bằng Sprint 1 trong tài liệu 12: khởi tạo repo, Docker Compose, cấu hình PostgreSQL, module `accounts` với xác thực và đồng ý dữ liệu.
