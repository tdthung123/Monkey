# 11. Danh sách màn hình UI/UX

## 11.1. Design System (dùng chung)

| Hạng mục | Khu vực trẻ | Khu vực người lớn (phụ huynh, giáo viên, admin) |
|---|---|---|
| Màu chính | Xanh dương nhạt `#A7D8F0`, xanh lá nhạt `#B8E6C1`, vàng pastel `#FFE8A3`, cam nhạt `#FFC9A3`, nền trắng ấm `#FFFDF8` | Cùng bảng màu nhưng dùng làm điểm nhấn; nền trắng/xám rất nhạt; chữ `#1F2937` |
| Màu phản hồi | Đúng: xanh lá + ngôi sao; Sai: **không dùng đỏ**, dùng cam nhạt + biểu tượng "thử lại nhé" | Thành công/cảnh báo/lỗi chuẩn (lỗi dùng đỏ dịu) |
| Chữ | Font tròn, dễ đọc, hỗ trợ đầy đủ dấu tiếng Việt (ví dụ Nunito hoặc Quicksand), cỡ ≥ 24px | Cùng họ font hoặc Be Vietnam Pro, cỡ thân 16px |
| Bo góc | 24–32px | 12–16px |
| Nút | ≥ 64×64px, có icon + âm thanh khi chạm | ≥ 44×44px (chuẩn chạm) |
| Chuyển động | Nhẹ, ≤ 400ms, tôn trọng `prefers-reduced-motion` | Tối thiểu |
| Icon | Hình minh họa hoạt hình + Lucide React cho điều khiển | Lucide React |
| Âm thanh | Hướng dẫn tự phát, nút loa "nghe lại", nhạc nền tắt được | Không |

> Độ tương phản: các màu pastel chỉ dùng làm nền; chữ và icon trên nền pastel dùng màu đậm để đạt WCAG AA (≥ 4.5:1). Mã màu trên là đề xuất ban đầu, sẽ chốt khi làm Design System ở Giai đoạn 3.

**Trạng thái bắt buộc cho mọi màn hình dữ liệu:** Loading (skeleton), Empty (minh họa + hành động gợi ý), Error (thông điệp dễ hiểu + "Thử lại"), Thành công/thất bại (toast).

## 11.2. Khu vực công khai (`pages/public`)
| Mã | Màn hình | Nội dung chính |
|---|---|---|
| S-01 | Trang chủ | Giới thiệu sản phẩm, 6 lĩnh vực, cam kết miễn phí – không quảng cáo – an toàn, nút Đăng ký |
| S-02 | Dành cho phụ huynh | Cách hoạt động, AI dùng dữ liệu thế nào |
| S-03 | Dành cho giáo viên | Quy trình kết nối có sự đồng ý của phụ huynh |
| S-04 | Chính sách quyền riêng tư | Phiên bản, ngày hiệu lực |
| S-05 | Điều khoản sử dụng | |
| S-06 | Câu hỏi thường gặp / Liên hệ | Email hỗ trợ (không form chat) |
| S-07 | 404 / 500 / Bảo trì | Thân thiện |

## 11.3. Xác thực (`pages/auth`)
| Mã | Màn hình | Ghi chú |
|---|---|---|
| S-10 | Đăng nhập | Email, mật khẩu, "Quên mật khẩu" |
| S-11 | Đăng ký phụ huynh | Họ tên, email, mật khẩu, checkbox đồng ý (không chọn sẵn) |
| S-12 | Đăng ký giáo viên | + Trường, tỉnh/thành |
| S-13 | Kiểm tra email / Xác minh email | |
| S-14 | Quên mật khẩu | |
| S-15 | Đặt lại mật khẩu | |
| S-16 | Giáo viên chờ xác minh | Thông báo trạng thái |

## 11.4. Phụ huynh (`pages/parent`, layout có thanh điều hướng dưới trên mobile, sidebar trên desktop)
| Mã | Màn hình | Nội dung |
|---|---|---|
| S-20 | Onboarding lần đầu | 3 bước: đồng ý xử lý dữ liệu trẻ → tạo hồ sơ trẻ đầu tiên → đặt PIN |
| S-21 | Tổng quan (Dashboard) | Thẻ từng trẻ: số ngày học tuần này, thời gian, lĩnh vực đã chơi, 1 đề xuất nổi bật, nút "Cho bé học" |
| S-22 | Danh sách hồ sơ trẻ | Thêm/sửa/xóa |
| S-23 | Tạo / sửa hồ sơ trẻ | Biệt danh, tháng-năm sinh hoặc nhóm tuổi, avatar, lĩnh vực ưu tiên, thời lượng/ngày |
| S-24 | Chi tiết trẻ – Tiến độ | Tab: Kỹ năng (mức độ mô tả + số liệu), Biểu đồ (ngày/tuần/tháng – Recharts), Lịch sử |
| S-25 | Chi tiết lượt học | Từng câu: đúng/số lần thử/gợi ý |
| S-26 | Đề xuất AI | Thẻ đề xuất: việc nên làm, lý do, "Dựa trên N lượt", nút "Đã làm"/"Ẩn", ghi chú giới hạn |
| S-27 | Thư viện hoạt động tại nhà | Lọc kỹ năng/tuổi; chi tiết: vật liệu, các bước, lưu ý an toàn |
| S-28 | Kết nối giáo viên | Lời mời đang chờ, nhập mã lớp, danh sách giáo viên có quyền, thay đổi phạm vi, thu hồi |
| S-29 | Xác nhận kết nối (modal) | Thông tin giáo viên/lớp/trường, chọn trẻ, chọn phạm vi bằng ngôn ngữ dễ hiểu |
| S-30 | Thông báo | |
| S-31 | Cài đặt tài khoản | Thông tin cá nhân, đổi mật khẩu, PIN, thiết bị đăng nhập, ngôn ngữ |
| S-32 | Quyền riêng tư & dữ liệu | Danh sách đồng ý (bật/tắt AI phân tích từng trẻ), xuất dữ liệu, xóa hồ sơ/tài khoản |
| S-33 | Chọn trẻ để học | Lưới avatar lớn → vào Chế độ trẻ |

## 11.5. Trẻ em (`pages/child`, layout toàn màn hình, không thanh điều hướng người lớn)
| Mã | Màn hình | Nội dung & tương tác |
|---|---|---|
| S-40 | Màn hình chào | Avatar bé + lời chào bằng âm thanh "Chào [biệt danh]!" |
| S-41 | Trang chính của bé | 3 nút lớn: "Hôm nay học gì" (đề xuất), "Chọn chủ đề", "Bài cô giao" (chỉ hiện khi có); góc trên: nút loa, nút thoát nhỏ (khóa PIN) |
| S-42 | Chọn chủ đề | 6 thẻ lĩnh vực lớn có hình và âm thanh tên lĩnh vực |
| S-43 | Danh sách bài/trò chơi | Thẻ lớn có hình, sao đã đạt; không hiển thị chữ dài |
| S-44 | Trình chạy bài học | Hướng dẫn âm thanh → hoạt động theo `interaction_type` → phản hồi; thanh tiến độ dạng chấm tròn |
| S-45 | Trình chơi trò chơi | Chọn cấp độ (đảo/ngôi nhà), chơi, không đồng hồ đếm ngược mặc định |
| S-46 | Hoạt động cảm xúc | Truyện có hình + giọng đọc, tình huống chọn khuôn mặt cảm xúc, gợi ý ứng xử |
| S-47 | Hoàn thành | Hoạt hình chúc mừng + sticker, nút "Chơi tiếp" / "Về nhà" |
| S-48 | Bộ sưu tập của bé | Album sticker, số ngày học (không so sánh với bạn khác) |
| S-49 | Nghỉ ngơi | Khi đạt thời lượng gợi ý: hình ảnh dịu, lời nhắc nghỉ |
| S-50 | Cổng phụ huynh | Bàn phím số lớn nhập PIN, giải thích ngắn cho người lớn |
| S-51 | Mất kết nối | "Đang chờ mạng…", kết quả được lưu tạm |

**Các thành phần trình chạy (feature `learning/engine`):** ChooseCorrect, DragMatch, Counting, Sorting, MemoryFlip, SpotDifference, Jigsaw, ListenChoose – mỗi thành phần nhận `config` và trả kết quả chuẩn, dùng lại cho cả bài học và 10 trò chơi.

## 11.6. Giáo viên (`pages/teacher`, layout sidebar)
| Mã | Màn hình | Nội dung |
|---|---|---|
| S-60 | Tổng quan | Các lớp, số trẻ đã kết nối, lời mời đang chờ, bài giao sắp hết hạn |
| S-61 | Hồ sơ giáo viên | Trạng thái xác minh |
| S-62 | Danh sách lớp | Tạo/sửa/lưu trữ |
| S-63 | Chi tiết lớp – Học sinh | Danh sách trẻ (tên trong lớp, nhóm tuổi, lần học gần nhất), gỡ khỏi lớp |
| S-64 | Mời phụ huynh | Nhập danh sách email; hiển thị & đổi mã lớp, in/QR mã lớp |
| S-65 | Lời mời đã gửi | Trạng thái chờ/chấp nhận/hết hạn, hủy |
| S-66 | Giao bài | Chọn bài/trò chơi (lọc theo lĩnh vực, tuổi, có xem trước), chọn cả lớp hoặc một số trẻ, hạn gợi ý |
| S-67 | Kết quả bài giao | Bảng trẻ × trạng thái/độ chính xác (chỉ trẻ cho phép xem chi tiết) |
| S-68 | Báo cáo lớp | Mức tham gia, kỹ năng lớp đã luyện, biểu đồ theo tuần |
| S-69 | Tiến độ một trẻ | Như S-24 nhưng giới hạn theo phạm vi được cấp |

## 11.7. Admin (`pages/admin`, sidebar + bảng + bộ lọc + tìm kiếm + CRUD + biểu đồ)
| Mã | Màn hình |
|---|---|
| S-80 | Dashboard hệ thống (người dùng mới, lượt học, lỗi, job) |
| S-81 | Người dùng (danh sách, lọc vai trò/trạng thái, chi tiết, khóa/mở) |
| S-82 | Xác minh giáo viên |
| S-83 | Hồ sơ trẻ (tối thiểu) + yêu cầu truy cập có lý do |
| S-84 | Lĩnh vực & kỹ năng |
| S-85 | Bài học: danh sách, trình soạn bài + hoạt động (form theo `interaction_type`), xem trước như trẻ |
| S-86 | Trò chơi & cấp độ (trình soạn + xem trước) |
| S-87 | Cảm xúc & hoạt động cảm xúc |
| S-88 | Hoạt động tại nhà |
| S-89 | Hàng chờ duyệt nội dung |
| S-90 | Thư viện media (lưới ảnh, trình phát âm thanh, tải lên, "đang dùng ở đâu") |
| S-91 | Cấu hình AI: mẫu câu, từ cấm, ngưỡng, chạy thử kịch bản |
| S-92 | Yêu cầu dữ liệu (xuất/xóa) |
| S-93 | Nhật ký hệ thống |
| S-94 | Báo cáo sử dụng |
| S-95 | Quản trị viên & nhóm quyền |

**Tổng: 66 màn hình** (7 công khai, 7 xác thực, 14 phụ huynh, 12 trẻ em, 10 giáo viên, 16 admin – ước tính, có thể gộp khi thiết kế chi tiết).

## 11.8. Luồng điều hướng chính

```mermaid
flowchart LR
    Home[S-01 Trang chủ] --> Reg[S-11 Đăng ký] --> Verify[S-13 Xác minh email] --> Onb[S-20 Onboarding]
    Home --> Login[S-10 Đăng nhập]
    Login --> PDash[S-21 Dashboard phụ huynh]
    Onb --> PDash
    PDash --> Pick[S-33 Chọn trẻ] --> CHome[S-41 Trang chính của bé]
    CHome --> Topic[S-42 Chủ đề] --> List[S-43 Danh sách] --> Play[S-44/45 Học - Chơi] --> Done[S-47 Hoàn thành] --> CHome
    CHome --> Gate[S-50 Cổng phụ huynh] --> PDash
    PDash --> Prog[S-24 Tiến độ]
    PDash --> Rec[S-26 Đề xuất AI]
    PDash --> Conn[S-28 Kết nối giáo viên]
    Login --> TDash[S-60 Tổng quan giáo viên]
    Login --> ADash[S-80 Dashboard Admin]
```
