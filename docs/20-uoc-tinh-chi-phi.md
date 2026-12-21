# 20. Ước tính chi phí vận hành và gợi ý chọn nhà cung cấp

Tài liệu 12, mục 12.5 yêu cầu "ước tính chi phí ở giai đoạn 6". Giá dưới đây tra cứu ngày 21/12/2026 trên trang của nhà cung cấp hoặc trang tổng hợp. Giá **chưa gồm VAT** và có thể đổi. Trước khi chọn, phải lấy báo giá chính thức.

## 1. Cần những gì

| Hạng mục | Cấu hình tối thiểu cho năm đầu | Lý do |
|---|---|---|
| VPS production (Việt Nam) | 2 vCPU, 4 GB RAM, 60 GB SSD, IPv4 tĩnh | Load test Sprint 8: 200 người dùng đồng thời, p95 dưới 120 ms trên một máy. Thêm Caddy, Celery, Redis và PostgreSQL cùng máy |
| VPS staging | 1–2 vCPU, 2 GB RAM | Bật khi cần thử nghiệm hoặc UAT. Có thể tắt giữa các đợt |
| Object storage (Việt Nam) | 2 bucket: media và sao lưu, vài chục GB | Media nội dung ít (ảnh WebP ≤ 5 MB, âm thanh ≤ 2 MB). Bản sao lưu đã nén, khoảng vài GB |
| SMTP | Vài nghìn email mỗi tháng | Xác minh email, đặt lại mật khẩu, thông báo |
| Tên miền | 1 tên miền, 3–4 tên miền phụ | `app.`, `api.`, `cdn.`, cùng bản staging |
| Theo dõi lỗi | GlitchTip tự host hoặc Sentry | |
| Uptime monitor | Gói miễn phí của UptimeRobot hoặc Better Stack, hoặc Uptime Kuma tự host | |
| Vercel (tệp tĩnh) | Gói Hobby có 100 GB truyền tải mỗi tháng ([Vercel](https://vercel.com/docs/limits/fair-use-guidelines)) | Gói Hobby dành cho mục đích cá nhân, phi thương mại. Cần hỏi Vercel xem sản phẩm miễn phí của một tổ chức có được dùng gói này không. Nếu không, dùng gói Pro, hoặc phục vụ SPA bằng Caddy trên chính VPS (mục 3) |

## 2. Giá tham khảo VPS tại Việt Nam

| Nhà cung cấp | Gói | RAM / ổ đĩa | Giá/tháng (chưa VAT) | Nguồn |
|---|---|---|---|---|
| Bizfly Cloud | VPS Plan 6 | 4 GB / 60 GB SSD | 360.000 đ | [bizflycloud.vn](https://bizflycloud.vn/en/cloud-server/bang-gia) |
| Bizfly Cloud | VPS Plan 8 | 8 GB / 60 GB SSD | 460.000 đ | như trên |
| Bizfly Cloud | Cloud Server Premium Large | 4 GB / 100 GB HDD | 1.394.677 đ | như trên |
| Viettel IDC | T2.Gen 01 | xem trang | 900.000 đ | [whtop.com](https://www.whtop.com/plans/viettelidc.com.vn/147280) (trang tổng hợp, cần đối chiếu) |
| Viettel IDC | T2.Gen 02 | xem trang | 1.200.000 đ | [whtop.com](https://www.whtop.com/plans/viettelidc.com.vn/147281) |

Lưu ý: trang của Bizfly ghi rằng các gói "VPS" dùng ổ đĩa tạm (ephemeral), xoá máy là mất dữ liệu ổ gốc. Điều này chấp nhận được vì dữ liệu được sao lưu liên tục sang bucket riêng. Tuy vậy, **không được** coi ổ của VPS là nơi lưu trữ an toàn duy nhất. Nên chọn gói có ổ SSD bền (persistent) cho máy chạy PostgreSQL nếu chênh lệch giá nhỏ. Chính sách quyền riêng tư cam kết "mã hoá khi lưu (ổ đĩa)", nên phải chọn nhà cung cấp có mã hoá ổ đĩa, hoặc bật LUKS cho ổ chứa dữ liệu PostgreSQL.

Chưa lấy được giá object storage và SMTP trên trang công khai: trang bảng giá Simple Storage của Bizfly không hiện số. Hãy xin báo giá từ 2–3 nhà cung cấp tại Việt Nam (Bizfly, Viettel IDC, VNPT, FPT Cloud, CMC Cloud) cho cả gói VPS, object storage và SMTP.

## 3. Ba phương án

| | A. Tối giản | B. Khuyến nghị | C. Tách DB |
|---|---|---|---|
| Mô tả | 1 VPS production 4 GB chạy tất cả. Staging dùng tạm chính máy dev | 1 VPS production 4–8 GB và 1 VPS staging nhỏ bật khi cần | VPS ứng dụng riêng, PostgreSQL managed hoặc VPS riêng |
| VPS | khoảng 360.000 đ | khoảng 360.000–460.000 đ, cộng 240.000 đ khi bật staging | trên 1.500.000 đ |
| Object storage, SMTP | theo báo giá | theo báo giá | theo báo giá |
| Theo dõi lỗi | GlitchTip tự host (tốn thêm RAM) | GlitchTip trên VPS staging, hoặc gói nhỏ có máy chủ tại Việt Nam | như B |
| Hợp với | Thử nghiệm kín, UAT | Ra mắt năm đầu | Khi có trên khoảng vài nghìn trẻ hoạt động mỗi ngày |

Phương án B có tổng chi phí hạ tầng khoảng **dưới 1 triệu đồng/tháng**, chưa tính object storage, SMTP và tên miền. Con số này là ước lượng từ bảng trên, chưa phải báo giá.

Nếu không dùng được gói Vercel miễn phí, có thể phục vụ SPA bằng Caddy trên cùng VPS mà không tốn thêm tiền. Cách này đổi thiết kế đã duyệt (Vercel và CDN), nên cần chủ dự án quyết định. Đổi lại, toàn bộ hệ thống nằm tại Việt Nam và không cần CORS.

## 4. Chi phí không phải hạ tầng (thường lớn hơn)

- Luật sư rà soát chính sách, điều khoản, hồ sơ đánh giá tác động (tài liệu 19) và hồ sơ chuyển dữ liệu ra nước ngoài nếu có.
- Đầu mối bảo vệ dữ liệu cá nhân, là nhân sự nội bộ đạt chuẩn hoặc thuê dịch vụ (tài liệu 19, mục 1).
- Sản xuất nội dung: hình, âm thanh, 40 bài học, 6 trò chơi, 30 hoạt động tại nhà (tài liệu 12). Cần người có chuyên môn mầm non duyệt.
- Thời gian vận hành: theo dõi cảnh báo, diễn tập khôi phục hằng tháng, cập nhật bảo mật.
