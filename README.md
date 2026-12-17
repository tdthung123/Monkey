# AI Kids

Nền tảng giáo dục miễn phí, không quảng cáo cho trẻ 3–6 tuổi, có phụ huynh và giáo viên đồng hành.

| Thư mục | Nội dung |
|---|---|
| `docs/` | 12 tài liệu thiết kế Giai đoạn 1 (đã duyệt) + `docs/api/openapi.yaml` sinh tự động |
| `backend/` | Django 5.2 LTS + DRF + PostgreSQL (Giai đoạn 2) |
| `infra/` | Docker Compose cho môi trường dev, SQL phân quyền bảng audit |
| `frontend/` | React (Giai đoạn 3, chưa bắt đầu) |

## Trạng thái

**Giai đoạn 2 – Sprint 1 (xong):** khởi tạo dự án, cấu hình theo môi trường, PostgreSQL, Redis, Celery, module `core` (lỗi thống nhất, request id, log JSON che dữ liệu nhạy cảm, audit log chỉ thêm, health check), `accounts` (xác thực đầy đủ, phiên đăng nhập, PIN phụ huynh, đồng ý có phiên bản, xuất/xóa dữ liệu), `teachers` (đăng ký giáo viên, hồ sơ). 107 test, độ phủ 93%.

**Tiếp theo – Sprint 2:** `children` (hồ sơ trẻ, child session, cổng phụ huynh), `learning`, `games`, `emotions`.

Hướng dẫn chạy backend: [backend/README.md](backend/README.md).
