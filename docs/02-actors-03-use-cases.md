# 02. Danh sách Actors

| Mã | Actor | Loại | Mô tả | Cách truy cập |
|---|---|---|---|---|
| A1 | Khách (Guest) | Chính | Người chưa đăng nhập, xem trang giới thiệu, chính sách | Website công khai |
| A2 | Phụ huynh (Parent) | Chính | Chủ tài khoản, sở hữu và quản lý hồ sơ trẻ, cấp/thu hồi quyền | Email + mật khẩu |
| A3 | Trẻ em (Child) | Chính | Học và chơi trong Chế độ trẻ, không có tài khoản | Phiên trẻ do phụ huynh mở |
| A4 | Giáo viên (Teacher) | Chính | Quản lý lớp, xem dữ liệu trẻ khi được phép, giao bài | Email + mật khẩu, được Admin xác minh |
| A5 | Quản trị viên (Admin) | Chính | Vận hành hệ thống; chia nhỏ: Super Admin, Content Editor, Content Reviewer, Support | Email + mật khẩu + 2FA |
| A6 | AI Engine | Phụ (hệ thống) | Module phân tích & đề xuất, chạy sau mỗi lượt học và theo lịch | Nội bộ backend |
| A7 | Bộ lập lịch (Scheduler) | Phụ (hệ thống) | Kích hoạt tác vụ định kỳ: phân tích đêm, xóa dữ liệu quá hạn, backup | Celery Beat / cron |
| A8 | Dịch vụ Email | Phụ (bên ngoài) | Gửi email xác minh, đặt lại mật khẩu, lời mời | SMTP / API |
| A9 | Dịch vụ LLM (tùy chọn) | Phụ (bên ngoài) | Viết lại lời giải thích tự nhiên; có thể tắt bất kỳ lúc nào | HTTPS API, có timeout |
| A10 | Object Storage / CDN | Phụ (bên ngoài) | Lưu và phân phối hình ảnh, âm thanh | S3-compatible |

**Quan hệ kế thừa:** Phụ huynh, Giáo viên, Admin cùng kế thừa từ "Người dùng đã xác thực" (chung các use case đăng nhập, đăng xuất, đổi mật khẩu, quản lý phiên).

---

# 03. Danh sách Use Cases

Ký hiệu ưu tiên: M = MVP, S = sau MVP gần, C = mở rộng.

## 3.1. Xác thực (chung)
| Mã | Use Case | Actor | Ưu tiên |
|---|---|---|---|
| UC-01 | Đăng ký tài khoản phụ huynh | Khách | M |
| UC-02 | Đăng ký tài khoản giáo viên | Khách | M |
| UC-03 | Xác minh email | Khách | M |
| UC-04 | Đăng nhập | Phụ huynh, Giáo viên, Admin | M |
| UC-05 | Đăng xuất / Đăng xuất mọi thiết bị | Người dùng đã xác thực | M |
| UC-06 | Làm mới phiên (refresh token) | Người dùng đã xác thực | M |
| UC-07 | Quên & đặt lại mật khẩu | Khách | M |
| UC-08 | Đổi mật khẩu | Người dùng đã xác thực | M |
| UC-09 | Quản lý phiên đăng nhập (thiết bị) | Người dùng đã xác thực | S |
| UC-10 | Cập nhật thông tin cá nhân | Người dùng đã xác thực | M |

## 3.2. Phụ huynh
| Mã | Use Case | Ưu tiên |
|---|---|---|
| UC-11 | Đồng ý / rút đồng ý xử lý dữ liệu (theo từng mục đích) | M |
| UC-12 | Tạo hồ sơ trẻ | M |
| UC-13 | Cập nhật hồ sơ trẻ (tuổi, avatar, mục tiêu, thời lượng) | M |
| UC-14 | Xóa hồ sơ trẻ | M |
| UC-15 | Đặt / đổi PIN cổng phụ huynh | M |
| UC-16 | Mở Chế độ trẻ cho một hồ sơ | M |
| UC-17 | Xem dashboard tổng quan | M |
| UC-18 | Xem kết quả, biểu đồ tiến độ theo kỹ năng | M |
| UC-19 | Xem lịch sử hoạt động | M |
| UC-20 | Xem đề xuất AI và lý do | M |
| UC-21 | Phản hồi đề xuất (ẩn / đã làm) | S |
| UC-22 | Xem thư viện hoạt động tại nhà | M |
| UC-23 | Xử lý lời mời kết nối giáo viên (chấp nhận / từ chối, chọn phạm vi) | M |
| UC-24 | Tham gia lớp bằng mã lớp | M |
| UC-25 | Thu hồi quyền giáo viên | M |
| UC-26 | Yêu cầu xuất dữ liệu | M |
| UC-27 | Yêu cầu xóa dữ liệu / xóa tài khoản | M |
| UC-28 | Xem thông báo | M |

## 3.3. Trẻ em (trong Chế độ trẻ)
| Mã | Use Case | Ưu tiên |
|---|---|---|
| UC-30 | Chọn lĩnh vực / chủ đề học | M |
| UC-31 | Xem đề xuất "Hôm nay học gì" | M |
| UC-32 | Học bài học tương tác (nghe hướng dẫn, trả lời, nhận phản hồi) | M |
| UC-33 | Chơi trò chơi giáo dục theo cấp độ | M |
| UC-34 | Tham gia hoạt động cảm xúc (truyện, tình huống, trò chơi) | M |
| UC-35 | Làm bài được giáo viên giao | M |
| UC-36 | Xem thành tích (sticker, ngày học) | M |
| UC-37 | Thoát Chế độ trẻ (qua cổng phụ huynh) | M |

## 3.4. Giáo viên
| Mã | Use Case | Ưu tiên |
|---|---|---|
| UC-40 | Cập nhật hồ sơ giáo viên | M |
| UC-41 | Tạo / sửa / lưu trữ lớp học | M |
| UC-42 | Mời phụ huynh kết nối (email hoặc mã lớp) | M |
| UC-43 | Xem danh sách trẻ đã được phép | M |
| UC-44 | Gỡ trẻ khỏi lớp | M |
| UC-45 | Giao bài học / trò chơi | M |
| UC-46 | Theo dõi kết quả bài được giao | M |
| UC-47 | Xem báo cáo lớp | M |
| UC-48 | Tạo hoạt động học tập riêng (chờ duyệt) | S |

## 3.5. Admin
| Mã | Use Case | Ưu tiên |
|---|---|---|
| UC-50 | Xem dashboard hệ thống | M |
| UC-51 | Quản lý tài khoản (tìm, khóa, mở) | M |
| UC-52 | Xác minh giáo viên | M |
| UC-53 | Quản lý lĩnh vực & kỹ năng | M |
| UC-54 | Quản lý bài học & hoạt động | M |
| UC-55 | Quản lý trò chơi & cấp độ | M |
| UC-56 | Quản lý nội dung cảm xúc | M |
| UC-57 | Quản lý hoạt động tại nhà | M |
| UC-58 | Quản lý thư viện media (ảnh, âm thanh) | M |
| UC-59 | Duyệt & xuất bản nội dung | M |
| UC-60 | Quản lý cấu hình AI (mẫu câu, từ cấm, ngưỡng) | M |
| UC-61 | Xử lý yêu cầu xuất/xóa dữ liệu | M |
| UC-62 | Xem nhật ký hệ thống | M |
| UC-63 | Xem báo cáo tổng hợp | M |
| UC-64 | Truy cập hồ sơ trẻ có lý do (break-glass, ghi log) | M |

## 3.6. Hệ thống
| Mã | Use Case | Actor | Ưu tiên |
|---|---|---|---|
| UC-70 | Ghi nhận kết quả & cập nhật tiến độ kỹ năng | AI Engine | M |
| UC-71 | Phân tích & tạo đề xuất | AI Engine | M |
| UC-72 | Sinh lời giải thích (mẫu câu / LLM) | AI Engine, LLM | M / C |
| UC-73 | Phân tích định kỳ hằng đêm | Scheduler | M |
| UC-74 | Xóa vĩnh viễn dữ liệu quá hạn ân hạn | Scheduler | M |
| UC-75 | Gửi email giao dịch | Dịch vụ Email | M |

---

## 3.7. Đặc tả chi tiết các use case trọng yếu

### UC-12 – Tạo hồ sơ trẻ
- **Actor:** Phụ huynh. **Tiền điều kiện:** đã đăng nhập, email đã xác minh, đã có đồng ý `child_data_processing` còn hiệu lực.
- **Luồng chính:**
  1. Phụ huynh chọn "Thêm bé".
  2. Nhập biệt danh, chọn tháng-năm sinh (hoặc nhóm tuổi), chọn avatar, chọn lĩnh vực ưu tiên.
  3. Hệ thống validate (biệt danh 1–30 ký tự, tuổi trong khoảng 2,5–7 tuổi, chưa vượt giới hạn số hồ sơ).
  4. Hệ thống tạo hồ sơ, tính nhóm tuổi, ghi audit log `child.create`.
  5. Gợi ý đặt PIN nếu chưa có.
- **Luồng thay thế:** 2a. Chưa có đồng ý → hiển thị màn hình đồng ý (UC-11) rồi quay lại. 3a. Dữ liệu sai → báo lỗi theo trường.
- **Hậu điều kiện:** hồ sơ `active`, xuất hiện trong danh sách.

### UC-16 / UC-37 – Mở và thoát Chế độ trẻ
- **Luồng chính:** phụ huynh chọn hồ sơ → `POST /child-sessions` → backend kiểm tra quyền sở hữu, phát hành *child token* (JWT scope `child`, claim `child_id`, hạn 4 giờ) → frontend chuyển sang layout trẻ, chỉ giữ child token.
- **Thoát:** trẻ/phụ huynh nhấn biểu tượng nhỏ góc màn hình → nhập PIN → `POST /auth/parent-gate` (kèm refresh cookie) → nhận lại access token phụ huynh. Sai PIN 5 lần → khóa 5 phút.
- **Ràng buộc:** child token chỉ gọi được nhóm API `/child/*`; mọi API khác trả 403.

### UC-23 – Xử lý lời mời kết nối giáo viên
- **Tiền điều kiện:** giáo viên đã được xác minh, đã gửi lời mời (UC-42).
- **Luồng chính:**
  1. Phụ huynh nhận thông báo "Cô/Thầy X – Lớp Y – Trường Z muốn kết nối".
  2. Chọn trẻ áp dụng, chọn phạm vi (Xem tiến độ / Xem kết quả chi tiết / Giao bài).
  3. Xác nhận → bản ghi quyền `approved`, thêm trẻ vào lớp, ghi audit log, thông báo giáo viên.
- **Luồng thay thế:** từ chối → `rejected`; lời mời quá 14 ngày → `expired`.

### UC-25 – Thu hồi quyền giáo viên
- Phụ huynh nhấn "Thu hồi" → trong một giao dịch DB: quyền `revoked` (ghi `revoked_at`), thành viên lớp `removed`, bài giao chưa làm ẩn với trẻ → ghi audit log → thông báo giáo viên.
- Request kế tiếp của giáo viên tới dữ liệu trẻ trả 404 (quyền được kiểm tra trực tiếp DB ở mỗi request).

### UC-32 / UC-33 – Học bài / chơi trò chơi
Xem tài liệu 05 – Activity Diagram.

### UC-71 – Phân tích & tạo đề xuất
Xem tài liệu 06 – Sequence Diagram.

### UC-27 – Yêu cầu xóa dữ liệu
- Phụ huynh chọn xóa hồ sơ trẻ hoặc xóa tài khoản → nhập lại mật khẩu → tạo `data_requests` loại `delete` → xóa mềm ngay, thu hồi mọi quyền, đăng xuất mọi phiên (nếu xóa tài khoản) → Scheduler xóa vĩnh viễn sau 30 ngày (phụ huynh có thể hủy trong thời gian này) → audit log giữ bản ghi đã ẩn danh (không còn tên trẻ).
