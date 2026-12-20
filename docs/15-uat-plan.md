# 15. Kế hoạch UAT (thử nghiệm với người dùng thật)

Theo doc 12, Sprint 8 gồm UAT với 5–10 gia đình và 1–2 giáo viên. Phần mềm đã sẵn sàng cho UAT, nhưng **việc mời người tham gia, xin đồng ý và quan sát buổi thử phải do chủ dự án làm**. Tài liệu này mô tả cách tổ chức.

## 1. Mục tiêu

1. Phụ huynh tự làm được toàn bộ phần bắt đầu mà không cần ai hướng dẫn: đăng ký, xác minh email, đồng ý, tạo hồ sơ bé, đặt PIN.
2. Trẻ 3–6 tuổi tự chơi được ít nhất 1 bài học và 1 trò chơi trên máy tính bảng hoặc điện thoại của gia đình, không cần biết đọc.
3. Phụ huynh hiểu trang tiến độ và lý do của gợi ý AI.
4. Giáo viên tạo được lớp, mời phụ huynh, giao bài và xem kết quả.
5. Ghi nhận lỗi, chỗ khó hiểu và nội dung chưa phù hợp với trẻ.

## 2. Bảo vệ dữ liệu của người tham gia (làm trước khi mời)

Người tham gia là trẻ em, nên cần làm đủ các bước sau theo Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 (hiệu lực từ 01/01/2026) và Nghị định 356/2025/NĐ-CP hướng dẫn luật này (thay thế Nghị định 13/2023/NĐ-CP). Điều 24 của Luật yêu cầu sự đồng ý của người đại diện theo pháp luật khi xử lý dữ liệu của trẻ em; trẻ từ đủ 7 tuổi còn cần sự đồng ý của chính trẻ trong một số trường hợp:
- **Môi trường riêng cho UAT**, tách khỏi production, có HTTPS. Sau UAT, xoá toàn bộ dữ liệu hoặc chuyển sang production nếu người tham gia đồng ý bằng văn bản.
- **Phiếu đồng ý tham gia** cho phụ huynh, đọc và ký trước buổi thử. Phiếu nêu:
  - mục đích thử nghiệm;
  - dữ liệu được ghi nhận: kết quả học trong ứng dụng, ghi chú quan sát, không ghi hình gương mặt trẻ;
  - thời gian lưu giữ;
  - quyền rút lui bất cứ lúc nào;
  - đầu mối liên hệ: email hỗ trợ của dự án.
- Đây là mẫu cần luật sư xem trước khi dùng.
- Trẻ dùng **biệt danh**, không dùng tên thật. Không chụp ảnh hay quay video gương mặt trẻ; nếu cần, chỉ quay màn hình.
- Ghi chú quan sát chỉ ghi mã người tham gia (G1, G2, ..., T1), không ghi họ tên.

## 3. Người tham gia

| Nhóm | Số lượng | Tiêu chí |
|---|---|---|
| Gia đình | 5–10 | Có trẻ 3–6 tuổi, cả 3 nhóm tuổi (3–4, 4–5, 5–6); ít nhất 2 gia đình chỉ có điện thoại Android tầm trung; ít nhất 1 phụ huynh ít dùng công nghệ |
| Giáo viên mầm non | 1–2 | Đang dạy lớp mầm, chồi hoặc lá |

## 4. Kịch bản

Người quan sát **không hướng dẫn**. Chỉ giúp khi người tham gia bị kẹt quá 2 phút, và ghi lại chỗ bị kẹt.

**Phụ huynh (khoảng 30 phút)**

| # | Việc | Đạt khi |
|---|---|---|
| P1 | Đăng ký tài khoản bằng email của mình, mở email xác minh | Vào được trang phụ huynh |
| P2 | Hoàn tất thiết lập: đồng ý, tạo hồ sơ bé, đặt PIN | Thấy "Xong rồi!" |
| P3 | Mở chế độ cho bé học, đưa máy cho bé | Bé thấy "Chào …!" |
| P4 | Sau khi bé chơi xong, thoát chế độ trẻ bằng PIN | Về trang phụ huynh |
| P5 | Xem tiến độ của bé và nói lại bằng lời: bé đã học gì, đúng bao nhiêu | Nói đúng với màn hình |
| P6 | Bật phân tích AI, mở "Gợi ý cho bé", giải thích lý do của gợi ý đầu tiên | Hiểu lý do |
| P7 | Tìm cách tải dữ liệu của mình và cách xoá hồ sơ bé (không cần xoá thật) | Tìm được trong 2 phút |

**Trẻ (10–15 phút, phụ huynh ngồi cạnh)**

| # | Việc | Quan sát |
|---|---|---|
| C1 | Chọn chủ đề, chọn bài, bấm "Bắt đầu" | Bé có tự biết bấm vào đâu không |
| C2 | Làm hết 1 bài học | Kéo-thả, chạm, nghe giọng đọc có ổn không; bé có nản không |
| C3 | Chơi 1 trò chơi, 1 màn | Như trên |
| C4 | Mở "Hôm nay học gì" | Bé có chọn thẻ không |
| C5 | Thử bấm nút thoát | Bé không qua được cổng PIN |

**Giáo viên (khoảng 30 phút)**

| # | Việc | Đạt khi |
|---|---|---|
| T1 | Đăng ký giáo viên; quản trị viên (nhóm dự án) xác minh | Vào được trang lớp học |
| T2 | Tạo lớp, in mã lớp | Có trang in |
| T3 | Mời 1 gia đình (G1) bằng mã lớp hoặc email; phụ huynh G1 đồng ý | Bé xuất hiện trong lớp |
| T4 | Giao 1 bài, chạy thử như bé trước khi giao | Bài xuất hiện ở "Bài cô giao" của bé |
| T5 | Xem kết quả bài giao và báo cáo lớp | Hiểu số liệu |

## 5. Ghi nhận

Sau buổi thử, mỗi người tham gia trả lời 5 câu, thang 1–5:
1. Dễ bắt đầu.
2. Bé thích chơi.
3. Tôi hiểu tiến độ của bé.
4. Tôi tin gợi ý AI.
5. Tôi yên tâm về dữ liệu của bé.

Thêm 2 câu mở: "Điều gì khó nhất?" và "Bạn muốn thêm gì?"

Mỗi lỗi hoặc góp ý ghi thành một dòng: mã người tham gia, bước, mô tả, mức độ.

| Mức | Định nghĩa |
|---|---|
| Nghiêm trọng | Mất dữ liệu, lộ dữ liệu, trẻ vào được khu vực người lớn, không hoàn thành được việc chính |
| Cao | Hoàn thành được nhưng phải có người giúp; nội dung sai hoặc không phù hợp với trẻ |
| Trung bình | Khó hiểu, chậm, giao diện lỗi nhưng vẫn dùng được |
| Thấp | Góp ý thẩm mỹ, mong muốn thêm |

## 6. Tiêu chí đạt

- Không còn lỗi mức nghiêm trọng hoặc cao (tiêu chí của Sprint 8).
- Ít nhất 80% phụ huynh tự làm xong P1–P4 không cần giúp.
- Ít nhất 80% trẻ tự làm xong C1–C2.
- Điểm trung bình mỗi câu từ 4 trở lên. Câu nào thấp hơn thì đưa vào danh sách cải thiện trước khi ra mắt.

## 7. Chuẩn bị kỹ thuật

- Triển khai môi trường UAT, có HTTPS và tên miền riêng (ví dụ `uat.<tên miền>`), với `config.settings.prod` và `ENVIRONMENT=staging`. Dữ liệu demo được phép dùng ở môi trường này.
- Nạp nội dung: `python manage.py seed_demo_content`, cộng với bài đã duyệt nếu có.
- Tạo tài khoản quản trị cho nhóm dự án; xác minh giáo viên trong ngày.
- Kiểm tra giọng đọc tiếng Việt trên từng thiết bị của gia đình (Cài đặt → Văn bản thành giọng nói). Thiết bị không có giọng tiếng Việt thì ghi lại.
- Mẫu câu giải thích của AI phải được chuyên gia giáo dục mầm non xem trước buổi thử.
