# AI Kids

Nền tảng giáo dục miễn phí, không quảng cáo cho trẻ 3–6 tuổi, có phụ huynh và giáo viên đồng hành.

| Thư mục | Nội dung |
|---|---|
| `docs/` | 12 tài liệu thiết kế Giai đoạn 1 (đã duyệt) + `docs/api/openapi.yaml` sinh tự động |
| `backend/` | Django 5.2 LTS + DRF + PostgreSQL (Giai đoạn 2) |
| `infra/` | Docker Compose cho môi trường dev, SQL phân quyền bảng audit |
| `frontend/` | React (Giai đoạn 3, chưa bắt đầu) |

## Trạng thái

**Giai đoạn 2 – Sprint 1 (xong):** khởi tạo dự án, cấu hình theo môi trường, PostgreSQL, Redis, Celery, module `core` (lỗi thống nhất, request id, log JSON che dữ liệu nhạy cảm, audit log chỉ thêm, health check), `accounts` (xác thực đầy đủ, phiên đăng nhập, PIN phụ huynh, đồng ý có phiên bản, xuất/xóa dữ liệu), `teachers` (đăng ký giáo viên, hồ sơ). 

**Giai đoạn 2 – Sprint 2 (xong):** `children` (hồ sơ trẻ, chế độ trẻ, cổng PIN phụ huynh), `learning` (lĩnh vực, kỹ năng, media, bài học, 8 kiểu tương tác kiểm tra bằng JSON Schema, hoạt động tại nhà, quy trình duyệt), `games`, `emotions`, API khu vực trẻ. Tổng 211 test, độ phủ 94%.

**Nguồn kiến thức (sau Sprint 2):** kỹ năng gắn với Chương trình giáo dục mầm non (01/VBHN-BGDĐT), xem `docs/13-curriculum-mapping.md`. Tổng 218 test.

**Tiếp theo – Sprint 3:** `progress` (ghi kết quả idempotent, chấm lại phía server, tiến độ kỹ năng, phiên chơi), `classrooms`/`teachers` (mời, duyệt, thu hồi, giao bài), `notifications`, Admin API.

Hướng dẫn chạy backend: [backend/README.md](backend/README.md).
