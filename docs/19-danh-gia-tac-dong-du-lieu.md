# 19. Hồ sơ đánh giá tác động xử lý dữ liệu cá nhân (bản nháp)

> **Bản nháp kỹ thuật để luật sư hoàn thiện.** Nội dung lấy từ thiết kế và mã nguồn đã có (tài liệu 01, 07, 08, 09, 16). Hình thức, mẫu biểu và thủ tục nộp phải theo đúng Nghị định 356/2025/NĐ-CP, do luật sư xác nhận. Các ô `<...>` do chủ dự án điền.

## 0. Vì sao cần hồ sơ này, và khi nào nộp

- Điều 21 [Luật 91/2025/QH15](https://thuvienphapluat.vn/van-ban/EN/Bo-may-hanh-chinh/Law-91-2025-QH15-Personal-Data-Protection/665440/tieng-anh.aspx): bên kiểm soát dữ liệu lập hồ sơ đánh giá tác động và gửi cơ quan chuyên trách **trong 60 ngày kể từ ngày bắt đầu xử lý**. Điều 22: cập nhật hồ sơ khi có thay đổi.
- Theo bản tóm tắt của [EY Việt Nam (03/2026)](https://www.ey.com/content/dam/ey-unified-site/ey-com/vi-vn/technical/tax/documents/ey-vietnam-legal-alert-march-2026-decree-no356-2025-nd-cp-providing-detailed-guidance-for-implementation-of-personal-data-protection-law-viet.pdf), Nghị định 356:
  - Hồ sơ được Cục A05 (Bộ Công an) thẩm định. Cơ quan có 15 ngày để đánh giá; nếu hồ sơ thiếu, bên nộp có 30 ngày để bổ sung.
  - Hồ sơ phải tách rõ vai trò bên kiểm soát và bên xử lý, nêu nhóm chủ thể dữ liệu và số lượng, có sơ đồ luồng dữ liệu chi tiết theo từng vai trò, mô tả biện pháp bảo mật, và kèm chính sách, quy trình bảo vệ dữ liệu.
  - Hồ sơ cập nhật 6 tháng một lần nếu mục đích hoặc các bên thay đổi.
- **Không nên dựa vào miễn trừ cho doanh nghiệp nhỏ** (Điều 38). Theo EY, Nghị định 356 mở rộng nhóm dữ liệu nhạy cảm, gồm cả "theo dõi hành vi, việc sử dụng dịch vụ trực tuyến" và "tên đăng nhập, mật khẩu tài khoản". Kết quả học trong ứng dụng có thể thuộc nhóm này, mà miễn trừ không áp dụng cho bên xử lý dữ liệu nhạy cảm. **Luật sư cần kết luận điểm này.**

## 1. Thông tin bên kiểm soát dữ liệu

| Mục | Nội dung |
|---|---|
| Tên đơn vị | `<DATA_CONTROLLER_NAME>` |
| Địa chỉ, mã số | `<...>` |
| Người đại diện | `<...>` |
| Đầu mối bảo vệ dữ liệu cá nhân | `<DPO_NAME>`, `<DPO_EMAIL>`. Phải đáp ứng tiêu chuẩn nhân sự trong Nghị định 356 (theo EY: tốt nghiệp cao đẳng trở lên, có từ 2 năm kinh nghiệm trong lĩnh vực liên quan, đã qua đào tạo về bảo vệ dữ liệu). Hoặc thuê đơn vị dịch vụ đủ điều kiện |
| Sản phẩm | AI Kids: ứng dụng web học tập miễn phí, không quảng cáo, cho trẻ 3–6 tuổi, dùng cùng phụ huynh và giáo viên mầm non |
| Ngày dự kiến bắt đầu xử lý | `<ngày ra mắt>`. Hạn nộp hồ sơ: ngày này cộng 60 ngày |

## 2. Mục đích và cơ sở xử lý

| Mục đích | Dữ liệu dùng | Cơ sở | Có thể từ chối hay rút lại? |
|---|---|---|---|
| Tạo và vận hành tài khoản phụ huynh, giáo viên | Họ tên, email, mật khẩu (băm Argon2), số điện thoại (không bắt buộc); với giáo viên thêm trường, tỉnh | Đồng ý với Điều khoản và Chính sách lúc đăng ký (lưu phiên bản) | Có: xoá tài khoản |
| Cho trẻ học, lưu tiến độ | Hồ sơ trẻ tối thiểu, kết quả học | Đồng ý `child_data_processing` của phụ huynh (Điều 24) | Có. Rút lại thì hồ sơ trẻ chuyển sang tạm ẩn |
| Gợi ý học tập bằng quy tắc | Kết quả học 30 ngày gần nhất | Đồng ý `ai_analysis`, **riêng cho từng trẻ** | Có. Rút lại thì gợi ý bị xoá, hệ thống chỉ gợi ý theo độ tuổi |
| Chia sẻ với giáo viên | Tiến độ tổng quát, chi tiết lượt học, quyền giao bài (từng quyền riêng) | Đồng ý `teacher_sharing`, theo từng trẻ và từng giáo viên | Có, hiệu lực ngay |
| Email giới thiệu tính năng | Email | Đồng ý `marketing_email` | Có |
| An ninh hệ thống | Phiên đăng nhập, IP đã băm (có muối), nhật ký thao tác | Nghĩa vụ bảo vệ dữ liệu | Không, nhưng được tối thiểu hoá |

Không xử lý cho quảng cáo. Không bán dữ liệu. Không lập hồ sơ thương mại. Không có quyết định tự động gây hệ quả pháp lý: gợi ý chỉ là đề xuất, kèm lý do, và phụ huynh tự quyết.

## 3. Chủ thể dữ liệu và số lượng dự kiến

| Nhóm | Dữ liệu | Số lượng năm đầu (dự kiến) |
|---|---|---|
| Trẻ em 3–6 tuổi (không có tài khoản) | Biệt danh, tháng-năm sinh hoặc nhóm tuổi, avatar có sẵn, lĩnh vực ưu tiên, giới hạn phút mỗi ngày, kết quả học | `<...>` |
| Phụ huynh hoặc người giám hộ | Xem mục 2 | `<...>` |
| Giáo viên mầm non | Thêm trường, tỉnh; lớp học | `<...>` |
| Quản trị viên | Tài khoản, nhóm quyền, khoá 2FA (mã hoá) | `<...>` |

**Không thu thập** họ tên thật, ngày sinh chính xác, giới tính, ảnh, giọng nói, vị trí hay mã định danh thiết bị của trẻ. Ứng dụng không dùng camera hay micro.

## 4. Vai trò các bên

| Bên | Vai trò | Xử lý gì | Đặt ở đâu |
|---|---|---|---|
| `<Đơn vị>` | Bên kiểm soát | Toàn bộ | Việt Nam |
| Nhà cung cấp VPS `<...>` | Bên xử lý (hạ tầng) | Máy chủ ứng dụng, cơ sở dữ liệu | Việt Nam |
| Object storage `<...>` (2 bucket: media, sao lưu) | Bên xử lý | Media nội dung (không có dữ liệu trẻ); tệp xuất dữ liệu; bản sao lưu đã mã hoá AES-256 | Việt Nam (yêu cầu) |
| SMTP `<...>` | Bên xử lý | Email và họ tên người nhận, nội dung thư hệ thống | `<...>`. Đặt ở nước ngoài thì cần hồ sơ chuyển dữ liệu ra nước ngoài (Điều 20) |
| Theo dõi lỗi `<GlitchTip tự host / Sentry>` | Bên xử lý | Báo cáo lỗi đã lọc: không body, cookie, header, email, IP hay biến cục bộ | `<...>` |
| Vercel | Chỉ phục vụ tệp tĩnh | Không nhận dữ liệu cá nhân qua API. Trình duyệt gọi thẳng máy chủ tại Việt Nam. Vercel vẫn thấy IP và User-Agent khi tải trang | Nước ngoài. Luật sư đánh giá IP truy cập trang tĩnh có tính là chuyển dữ liệu ra nước ngoài không |

Với mỗi bên xử lý cần có hợp đồng hoặc điều khoản xử lý dữ liệu, gồm: phạm vi, biện pháp bảo mật, xoá dữ liệu khi kết thúc hợp đồng, và thông báo sự cố cho bên kiểm soát.

## 5. Sơ đồ luồng dữ liệu

```mermaid
flowchart LR
    P[Phụ huynh - trình duyệt] -->|HTTPS| API
    T[Giáo viên - trình duyệt] -->|HTTPS| API
    C[Trẻ - chế độ trẻ trên thiết bị của phụ huynh] -->|HTTPS, token trẻ| API
    P -. tải trang tĩnh .-> V[Vercel: HTML/JS/CSS]
    subgraph VN[Việt Nam]
      API[API Django - VPS] --> DB[(PostgreSQL)]
      API --> R[(Redis: cache, hàng đợi)]
      API --> S3[(Object storage: media, tệp xuất)]
      DB -->|WAL + sao lưu mã hoá| BK[(Bucket sao lưu riêng)]
    end
    API -->|email hệ thống| M[SMTP]
    API -->|báo lỗi đã lọc| E[GlitchTip/Sentry]
```

Theo vai trò:
- **Phụ huynh** thấy và điều khiển toàn bộ dữ liệu của mình và con.
- **Giáo viên** chỉ thấy phần phụ huynh cho phép. Mỗi request đều kiểm tra quyền. Có test tự động cho mọi API (tài liệu 14).
- **Quản trị viên**: có 4 nhóm quyền; chỉ xem chi tiết trẻ khi có lý do, và việc xem được ghi nhật ký.
- **Hệ thống gợi ý** chỉ đọc kết quả học của trẻ đã được bật phân tích.

## 6. Thời gian lưu giữ

| Dữ liệu | Lưu bao lâu |
|---|---|
| Tài khoản, hồ sơ trẻ, kết quả học | Trong thời gian dùng. Khi xoá: ẩn ngay, xoá vĩnh viễn sau 30 ngày |
| Tệp xuất dữ liệu | 7 ngày |
| Phiên đăng nhập | Dọn định kỳ sau khi hết hạn (`cleanup_sessions`) |
| Bản sao lưu | 4 bản full hằng tuần, cùng WAL. Dữ liệu đã xoá không còn trong bản sao lưu sau tối đa 90 ngày, theo cam kết trong chính sách |
| Nhật ký hệ thống | `<luật sư xác nhận thời hạn>`. Ứng dụng không sửa hay xoá được nhật ký |
| Hồ sơ sự cố | Ít nhất 5 năm sau khắc phục |

## 7. Rủi ro và biện pháp

| Rủi ro | Khả năng / mức độ | Biện pháp đã có | Còn lại |
|---|---|---|---|
| Truy cập trái phép hồ sơ trẻ (IDOR) | Trung bình / Cao | UUIDv7; kiểm tra quyền sở hữu ở mỗi request; ma trận phân quyền tự động cho mọi API (Sprint 8) | Thấp |
| Chiếm tài khoản | Trung bình / Cao | Argon2; giới hạn tần suất; khoá 15 phút sau 5 lần sai; xoay vòng refresh token và phát hiện token bị đánh cắp; đổi mật khẩu thì đăng xuất các thiết bị khác | Trung bình: mật khẩu tối thiểu 8 ký tự theo quyết định của chủ dự án; nên cân nhắc kiểm tra mật khẩu đã lộ |
| Chiếm tài khoản quản trị | Thấp / Rất cao | 2FA TOTP bắt buộc; mã khôi phục; nhóm quyền; nhật ký chỉ ghi thêm; đường dẫn Django admin bí mật | Thấp |
| Giáo viên xem quá phạm vi | Thấp / Cao | Quyền chia sẻ theo từng mục; thu hồi có hiệu lực ngay; có test | Thấp |
| Lộ bản sao lưu | Thấp / Rất cao | Mã hoá AES-256 trước khi rời máy chủ; bucket riêng, khoá riêng | Thấp |
| Lộ dữ liệu qua log hoặc báo lỗi | Trung bình / Trung bình | Lọc dữ liệu nhạy cảm trong log; không ghi IP hay query string; báo lỗi đã lọc (có test) | Thấp |
| Trẻ tự thoát sang khu người lớn | Trung bình / Trung bình | Cổng PIN phụ huynh; token trẻ không làm mới được thành token phụ huynh (Sprint 4) | Thấp |
| Nội dung không phù hợp với trẻ | Thấp / Cao | Quy trình duyệt hai người; nội dung có nguồn chương trình GDMN; chỉ hiện nội dung đã xuất bản | Phụ thuộc người duyệt có chuyên môn |
| Mất dữ liệu | Thấp / Cao | WAL liên tục (RPO khoảng 1 phút); đã diễn tập PITR | Diễn tập lại trên staging |
| Chuyển dữ liệu ra nước ngoài ngoài ý muốn | Trung bình / Cao | API, DB và sao lưu tại Việt Nam; CSP chặn gọi tới origin khác | Chọn SMTP và dịch vụ báo lỗi tại Việt Nam, hoặc lập hồ sơ theo Điều 20 |

Chi tiết kiểm thử bảo mật: tài liệu 14 (OWASP ASVS L1, quét ZAP, kiểm thử phân quyền).

## 8. Quyền của chủ thể dữ liệu và cách thực hiện

| Quyền | Thực hiện trong sản phẩm |
|---|---|
| Được biết | Trang Chính sách quyền riêng tư; màn đồng ý nêu rõ mục đích |
| Đồng ý, rút lại đồng ý | Mục **Quyền riêng tư**, từng mục đích riêng, có lưu phiên bản và thời điểm |
| Xem, sửa | Hồ sơ trẻ, Cài đặt |
| Nhận bản sao dữ liệu | **Xuất dữ liệu**: tệp ZIP gồm JSON và CSV, trong 72 giờ |
| Xoá | Xoá hồ sơ trẻ hoặc xoá tài khoản (30 ngày ân hạn, huỷ được) |
| Khiếu nại | Email `<DPO_EMAIL>` hiện trên trang Chính sách |

## 9. Tài liệu kèm theo hồ sơ

- Chính sách quyền riêng tư (bản luật sư hoàn thiện) và Điều khoản sử dụng.
- Quy trình ứng phó sự cố: tài liệu 18.
- Quy trình vận hành, sao lưu, phân quyền: tài liệu 16.
- Báo cáo kiểm thử bảo mật: tài liệu 14.
- Hợp đồng hoặc điều khoản xử lý dữ liệu với từng bên xử lý (mục 4).
- Quyết định chỉ định đầu mối bảo vệ dữ liệu cá nhân.
