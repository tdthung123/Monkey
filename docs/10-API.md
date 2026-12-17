# 10. Danh sách API (RESTful, tiền tố `/api/v1`)

## 10.1. Quy ước chung
- JSON, UTF-8, `snake_case`. Thời gian ISO 8601 UTC.
- Xác thực: `Authorization: Bearer <access_token>`; refresh token trong cookie HttpOnly.
- Phân trang: `?page=&page_size=` (mặc định 20, tối đa 100), trả `{count, next, previous, results}`.
- Lọc/tìm kiếm/sắp xếp: `?search=`, `?ordering=`, các tham số lọc nêu trong cột ghi chú.
- Ghi idempotent: `POST /child/attempts` dùng `client_attempt_id`.
- Lỗi: định dạng thống nhất (tài liệu 09, mục 9.7). Không có quyền với đối tượng → 404.
- Tài liệu: `/api/v1/schema/` (OpenAPI), `/api/v1/docs/` (Swagger UI, chỉ bật ở dev/staging hoặc yêu cầu đăng nhập Admin ở production).
- Ký hiệu quyền: **Pub** công khai, **Auth** mọi người dùng đăng nhập, **P** phụ huynh, **T** giáo viên (đã xác minh), **C** phiên trẻ, **A** admin (kèm nhóm quyền).

## 10.2. Auth & Tài khoản (`accounts`)
| # | Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|---|
| 1 | POST | `/auth/register/parent` | Pub | Đăng ký phụ huynh (+ đồng ý điều khoản, chính sách) |
| 2 | POST | `/auth/register/teacher` | Pub | Đăng ký giáo viên (trạng thái chờ xác minh) |
| 3 | POST | `/auth/verify-email` | Pub | Xác minh email bằng token |
| 4 | POST | `/auth/verify-email/resend` | Pub | Gửi lại email xác minh (rate limit) |
| 5 | POST | `/auth/login` | Pub | Trả access token, đặt cookie refresh |
| 6 | POST | `/auth/refresh` | Cookie | Xoay vòng refresh, trả access mới |
| 7 | POST | `/auth/logout` | Auth | Thu hồi phiên hiện tại |
| 8 | POST | `/auth/logout-all` | Auth | Thu hồi mọi phiên |
| 9 | POST | `/auth/password/forgot` | Pub | Gửi link đặt lại (luôn trả 202) |
| 10 | POST | `/auth/password/reset` | Pub | Đặt lại mật khẩu bằng token |
| 11 | POST | `/auth/password/change` | Auth | Đổi mật khẩu |
| 12 | GET | `/auth/sessions` | Auth | Danh sách phiên/thiết bị |
| 13 | DELETE | `/auth/sessions/{id}` | Auth | Thu hồi một phiên |
| 14 | GET / PATCH | `/me` | Auth | Xem/cập nhật thông tin cá nhân |
| 15 | PUT | `/me/parent-pin` | P | Đặt/đổi PIN (yêu cầu mật khẩu) |
| 16 | POST | `/auth/parent-gate` | Cookie + PIN | Thoát chế độ trẻ, nhận access token phụ huynh |
| 17 | GET | `/me/consents` | P | Danh sách đồng ý hiện hành |
| 18 | POST | `/me/consents` | P | Cấp đồng ý (loại, phiên bản, child_id tùy chọn) |
| 19 | POST | `/me/consents/{id}/withdraw` | P | Rút đồng ý (kích hoạt xử lý hệ quả) |
| 20 | GET | `/legal/policies/current` | Pub | Phiên bản điều khoản/chính sách hiện hành |
| 21 | GET / POST | `/me/data-requests` | P | Danh sách / tạo yêu cầu xuất hoặc xóa dữ liệu |
| 22 | POST | `/me/data-requests/{id}/cancel` | P | Hủy yêu cầu xóa trong thời gian ân hạn |
| 23 | GET | `/me/data-requests/{id}/download` | P | Link tải file xuất (presigned, 7 ngày) |
| 24 | DELETE | `/me` | Auth | Yêu cầu xóa tài khoản (nhập mật khẩu) |

## 10.3. Hồ sơ trẻ (`children`)
| # | Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|---|
| 25 | GET | `/children` | P | Danh sách trẻ của tôi |
| 26 | POST | `/children` | P | Tạo hồ sơ (yêu cầu consent `child_data_processing`) |
| 27 | GET | `/children/{id}` | P, T(scope) | Chi tiết (giáo viên chỉ thấy trường tối thiểu) |
| 28 | PATCH | `/children/{id}` | P | Cập nhật |
| 29 | DELETE | `/children/{id}` | P | Xóa mềm (+ `?permanent=true` xóa ngay) |
| 30 | POST | `/children/{id}/restore` | P | Khôi phục trong 30 ngày |
| 31 | PUT | `/children/{id}/goals` | P | Thiết lập lĩnh vực mục tiêu |
| 32 | GET | `/avatars` | Auth | Danh sách avatar có sẵn |
| 33 | POST | `/child-sessions` | P | Mở chế độ trẻ, trả child token |

## 10.4. Khu vực trẻ (`/child/*`, chỉ child token)
| # | Method | Endpoint | Mô tả |
|---|---|---|---|
| 34 | GET | `/child/me` | Biệt danh, avatar, nhóm tuổi, thời lượng còn lại hôm nay |
| 35 | GET | `/child/home` | Đề xuất "Hôm nay học gì" + lĩnh vực + bài được giao |
| 36 | GET | `/child/categories` | Lĩnh vực hiển thị cho trẻ |
| 37 | GET | `/child/categories/{code}/items` | Bài học + trò chơi trong lĩnh vực, lọc theo tuổi |
| 38 | GET | `/child/lessons/{id}` | Bài học + hoạt động, kèm đáp án để phản hồi tức thì (xem ghi chú) |
| 39 | GET | `/child/games/{id}` | Trò chơi + các cấp độ đã mở |
| 40 | POST | `/child/game-sessions` | Bắt đầu phiên chơi (game_id, level_id) |
| 41 | PATCH | `/child/game-sessions/{id}` | Cập nhật trạng thái (bỏ dở) |
| 42 | POST | `/child/attempts` | Gửi kết quả lượt học/chơi (idempotent) → trả sticker, bài kế tiếp |
| 43 | GET | `/child/emotions` | Danh mục cảm xúc + hoạt động |
| 44 | GET | `/child/assignments` | Bài được giao chưa hoàn thành |
| 45 | GET | `/child/achievements` | Sticker, số ngày học |

> Ghi chú #38: trẻ 3–6 tuổi không đọc mã nguồn, và phản hồi đúng/sai cần tức thì kể cả khi mạng yếu, nên đáp án được gửi kèm để kiểm tra phía client. Backend **tính lại** số câu đúng từ `item_details` so với đáp án trong DB khi nhận `/child/attempts`, không tin số liệu client gửi.

## 10.5. Tiến độ & báo cáo (`progress`)
| # | Method | Endpoint | Quyền | Mô tả / lọc |
|---|---|---|---|---|
| 46 | GET | `/children/{id}/progress/summary` | P, T(view_progress) | Tổng quan: số lượt, thời gian, số ngày học, theo lĩnh vực |
| 47 | GET | `/children/{id}/progress/skills` | P, T(view_progress) | Mức độ từng kỹ năng + số liệu gốc; `?category=` |
| 48 | GET | `/children/{id}/progress/timeseries` | P, T(view_progress) | `?period=day\|week\|month&from=&to=&skill=` cho biểu đồ |
| 49 | GET | `/children/{id}/results` | P, T(view_details) | Lịch sử lượt học; `?type=lesson\|game&category=&from=&to=` |
| 50 | GET | `/children/{id}/results/{result_id}` | P, T(view_details) | Chi tiết một lượt |

## 10.6. Đề xuất AI (`recommendations`)
| # | Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|---|
| 51 | GET | `/children/{id}/recommendations` | P | Đề xuất cho phụ huynh đang hiệu lực, kèm lý do, mức đủ dữ liệu |
| 52 | PATCH | `/children/{id}/recommendations/{rec_id}` | P | `status=dismissed\|done` |
| 53 | POST | `/children/{id}/recommendations/refresh` | P | Yêu cầu phân tích lại (rate limit 1 lần/10 phút) |
| 54 | GET | `/home-activities` | P, T | Thư viện hoạt động tại nhà; `?skill=&category=&age_group=&search=` |
| 55 | GET | `/home-activities/{id}` | P, T | Chi tiết |

## 10.7. Giáo viên & lớp học (`teachers`, `classrooms`)
| # | Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|---|
| 56 | GET / PATCH | `/teacher/profile` | T (kể cả chưa xác minh) | Hồ sơ giáo viên |
| 57 | GET / POST | `/teacher/classrooms` | T | Danh sách / tạo lớp |
| 58 | GET / PATCH / DELETE | `/teacher/classrooms/{id}` | T (chủ lớp) | Chi tiết / sửa / lưu trữ |
| 59 | POST | `/teacher/classrooms/{id}/join-code/rotate` | T | Tạo mã lớp mới / bật tắt |
| 60 | GET / POST | `/teacher/classrooms/{id}/invitations` | T | Danh sách / gửi lời mời qua email phụ huynh |
| 61 | POST | `/teacher/invitations/{id}/cancel` | T | Hủy lời mời |
| 62 | GET | `/teacher/classrooms/{id}/members` | T | Trẻ đã được phép (tên hiển thị trong lớp, nhóm tuổi) |
| 63 | DELETE | `/teacher/classrooms/{id}/members/{member_id}` | T | Gỡ trẻ khỏi lớp |
| 64 | GET / POST | `/teacher/classrooms/{id}/assignments` | T (can_assign) | Danh sách / giao bài |
| 65 | PATCH / DELETE | `/teacher/assignments/{id}` | T | Sửa / đóng bài giao |
| 66 | GET | `/teacher/assignments/{id}/results` | T | Kết quả bài giao theo trẻ |
| 67 | GET | `/teacher/classrooms/{id}/report` | T | Báo cáo lớp: tham gia, tỷ lệ hoàn thành, kỹ năng lớp cần luyện (tổng hợp) |
| 68 | GET | `/parent/invitations` | P | Lời mời kết nối đang chờ |
| 69 | POST | `/parent/invitations/{id}/accept` | P | Chọn trẻ + phạm vi → tạo permission + member |
| 70 | POST | `/parent/invitations/{id}/reject` | P | Từ chối |
| 71 | POST | `/parent/classrooms/join` | P | Nhập mã lớp: trả thông tin lớp để xem trước |
| 72 | POST | `/parent/classrooms/join/confirm` | P | Chọn trẻ + phạm vi → kết nối |
| 73 | GET | `/parent/teacher-permissions` | P | Danh sách giáo viên đang có quyền, theo trẻ |
| 74 | PATCH | `/parent/teacher-permissions/{id}` | P | Đổi phạm vi |
| 75 | POST | `/parent/teacher-permissions/{id}/revoke` | P | Thu hồi ngay |

## 10.8. Thông báo (`notifications`)
| # | Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|---|
| 76 | GET | `/notifications` | Auth | `?unread=true` |
| 77 | POST | `/notifications/{id}/read` | Auth | Đánh dấu đã đọc |
| 78 | POST | `/notifications/read-all` | Auth | Đánh dấu tất cả |

## 10.9. Nội dung công khai (`learning`) – dùng cho trang giới thiệu
| # | Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|---|
| 79 | GET | `/public/categories` | Pub | Danh sách lĩnh vực (giới thiệu) |
| 80 | GET | `/public/stats` | Pub | Số liệu công khai đã tổng hợp (số bài học, trò chơi) |

## 10.10. Admin (`/admin-api/*`, quyền A + nhóm)
| # | Method | Endpoint | Nhóm | Mô tả |
|---|---|---|---|---|
| 81 | GET | `/admin-api/dashboard` | Mọi admin | Chỉ số tổng quan |
| 82 | GET / PATCH | `/admin-api/users`, `/admin-api/users/{id}` | Super, Support | Tìm, khóa/mở; `?role=&is_active=&search=` |
| 83 | POST | `/admin-api/teachers/{id}/verify` / `reject` | Super, Support | Xác minh giáo viên |
| 84 | GET | `/admin-api/children` | Super, Support | Danh sách tối thiểu (id, nhóm tuổi, trạng thái) |
| 85 | POST | `/admin-api/children/{id}/access` | Super | Xem chi tiết có lý do (break-glass, audit) |
| 86 | CRUD | `/admin-api/categories`, `/admin-api/skills` | Editor | Danh mục |
| 87 | CRUD | `/admin-api/lessons`, `/admin-api/lessons/{id}/contents` | Editor | Bài học & hoạt động (validate config theo JSON Schema) |
| 88 | CRUD | `/admin-api/games`, `/admin-api/games/{id}/levels` | Editor | Trò chơi & cấp độ |
| 89 | CRUD | `/admin-api/emotions`, `/admin-api/emotion-activities` | Editor | Nội dung cảm xúc |
| 90 | CRUD | `/admin-api/home-activities` | Editor | Hoạt động tại nhà |
| 91 | POST | `/admin-api/{lessons\|games\|home-activities}/{id}/submit-review`, `/approve`, `/reject`, `/archive` | Editor / Reviewer | Quy trình duyệt (người duyệt ≠ người soạn) |
| 92 | POST | `/admin-api/media/upload-url` | Editor | Lấy presigned URL tải lên |
| 93 | POST | `/admin-api/media` | Editor | Xác nhận media sau tải lên (kiểm tra MIME, kích thước) |
| 94 | GET / DELETE | `/admin-api/media`, `/admin-api/media/{id}` | Editor | Thư viện; xóa bị chặn nếu đang dùng |
| 95 | CRUD | `/admin-api/ai/templates` | Reviewer | Mẫu câu giải thích (duyệt) |
| 96 | GET / POST | `/admin-api/ai/settings` | Super | Ngưỡng, trọng số, từ cấm (phiên bản mới) |
| 97 | POST | `/admin-api/ai/preview` | Super | Chạy thử quy tắc trên dữ liệu kịch bản (không ghi DB) |
| 98 | GET / POST | `/admin-api/data-requests`, `/{id}/process` | Super | Xử lý yêu cầu dữ liệu |
| 99 | GET | `/admin-api/audit-logs` | Super | `?actor=&action=&child_id=&from=&to=` |
| 100 | GET | `/admin-api/reports/usage` | Super | Báo cáo sử dụng (tổng hợp, ẩn danh) |
| 101 | GET | `/health/live`, `/health/ready` | Pub (nội bộ) | Kiểm tra sống/sẵn sàng (DB, Redis) |

**Tổng cộng ~101 nhóm endpoint.** Giai đoạn 2 sẽ sinh đặc tả OpenAPI đầy đủ (schema request/response, ví dụ, mã lỗi) bằng drf-spectacular và đưa vào `docs/api/openapi.yaml`.

## 10.11. Ví dụ hợp đồng API trọng yếu

**POST `/api/v1/child/attempts`**
```json
{
  "client_attempt_id": "0193f6a2-7c1e-7b4a-9f00-3c2d1e0a9b11",
  "lesson_id": null,
  "game_id": "0193f6a2-....",
  "game_session_id": "0193f6a2-....",
  "assignment_id": null,
  "status": "completed",
  "started_at": "2026-12-17T02:00:00Z",
  "completed_at": "2026-12-17T02:04:10Z",
  "items": [
    {"content_ref": "lvl1-q1", "answer": ["apple_3"], "tries": 1, "hint_used": false, "ms": 5200},
    {"content_ref": "lvl1-q2", "answer": ["apple_5"], "tries": 2, "hint_used": true, "ms": 9100}
  ]
}
```
Phản hồi `201`:
```json
{"result_id": 18342, "sticker": {"key": "star_blue"}, "next": {"type": "game", "id": "...", "level": 2}}
```
Gửi lại cùng `client_attempt_id` → `200` với cùng kết quả (không tạo bản ghi mới).

**GET `/api/v1/children/{id}/recommendations`** (rút gọn)
```json
{
  "generated_at": "2026-12-17T02:05:00Z",
  "data_window_days": 30,
  "results": [{
    "id": "...",
    "rec_type": "game",
    "target": {"id": "...", "title": "Đếm trái cây"},
    "skill": {"code": "math_count_1_5", "name": "Đếm số đến 5"},
    "reason_code": "PRACTICE_MORE",
    "explanation": "Trong 30 ngày qua bé đã luyện Đếm số đến 5 qua 4 lượt (22 câu)...",
    "data_sufficiency": "medium",
    "limitations": "Kết quả chỉ dựa trên hoạt động trong ứng dụng."
  }]
}
```
