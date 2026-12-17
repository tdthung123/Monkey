# 01. SRS – Đặc tả yêu cầu phần mềm AI Kids

> Phiên bản: 0.1 (bản thảo chờ xác nhận) · Ngày: 17/12/2026 · Giai đoạn 1 – Phân tích & Thiết kế

## 1. Giới thiệu

### 1.1. Mục đích
Tài liệu mô tả đầy đủ yêu cầu chức năng và phi chức năng của **AI Kids – Nền tảng hỗ trợ phát triển toàn diện cho trẻ em 3–6 tuổi bằng trí tuệ nhân tạo**. Đây là căn cứ để thiết kế, lập trình, kiểm thử và nghiệm thu ở các giai đoạn 2–6.

### 1.2. Phạm vi sản phẩm
- Website responsive (điện thoại, máy tính bảng, máy tính), truy cập công khai qua Internet.
- Miễn phí hoàn toàn, không quảng cáo, không thanh toán, không gói trả phí.
- Ngôn ngữ mặc định tiếng Việt, kiến trúc sẵn sàng đa ngôn ngữ.
- Bốn nhóm người dùng: Trẻ em, Phụ huynh, Giáo viên, Quản trị viên.
- AI giai đoạn đầu là **rule-based** (không phụ thuộc API trả phí); LLM chỉ là lớp mở rộng tùy chọn.

**Ngoài phạm vi (không làm):** chat tự do giữa người dùng, mạng xã hội, bảng xếp hạng công khai, chẩn đoán tâm lý/y khoa, thu thập dữ liệu sinh trắc (giọng nói, khuôn mặt), ứng dụng di động native (có thể xem xét sau, ví dụ PWA).

### 1.3. Thuật ngữ
| Thuật ngữ | Ý nghĩa |
|---|---|
| Hồ sơ trẻ (Child Profile) | Hồ sơ do phụ huynh tạo, trẻ không có tài khoản đăng nhập riêng |
| Chế độ trẻ (Child Mode) | Giao diện dành cho trẻ, mở từ tài khoản phụ huynh bằng một "phiên trẻ" giới hạn quyền |
| Cổng phụ huynh (Parent Gate) | Mã PIN 4–6 số do phụ huynh đặt, bắt buộc để thoát chế độ trẻ |
| Lĩnh vực (Category) | Nhóm nội dung lớn: Chữ cái, Toán, Màu sắc & Hình dạng, Thế giới xung quanh, Tư duy, Cảm xúc |
| Kỹ năng (Skill) | Đơn vị nhỏ nhất được đo tiến độ, ví dụ "Đếm 1–5", "Nhận biết màu cơ bản" |
| Hoạt động (Activity) | Một câu hỏi/tương tác trong bài học hoặc màn chơi |
| Lượt học (Attempt) | Một lần trẻ hoàn thành (hoặc bỏ dở) một bài học/trò chơi |
| Đề xuất (Recommendation) | Gợi ý bài học, trò chơi hoặc hoạt động tại nhà do AI Engine tạo ra, kèm lý do |
| Đồng ý (Consent) | Sự đồng ý có phiên bản của phụ huynh cho từng mục đích xử lý dữ liệu |

### 1.4. Tài liệu tham chiếu
- Master Prompt AI Kids (yêu cầu gốc của chủ dự án).
- Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 (hiệu lực 01/01/2026) và Nghị định 356/2025/NĐ-CP hướng dẫn thi hành.
- Luật Trẻ em 2016 và các văn bản hướng dẫn.
- WCAG 2.1 mức AA (tham chiếu cho khả năng tiếp cận).

> ⚠️ Danh sách pháp lý trên là định hướng kỹ thuật, **không thay thế ý kiến luật sư**. Trước khi phát hành công khai cần có chuyên gia pháp lý rà soát (xem mục 6 – Ràng buộc).

## 2. Mô tả tổng quan

### 2.1. Bối cảnh sản phẩm
AI Kids là hệ thống web gồm: ứng dụng React (SPA) cho 4 vai trò, API Django REST, cơ sở dữ liệu PostgreSQL, kho lưu trữ media (Object Storage) và AI Engine (module Python chạy trong backend). Chi tiết ở tài liệu 09 – Kiến trúc.

### 2.2. Đặc điểm người dùng
| Nhóm | Đặc điểm | Hệ quả thiết kế |
|---|---|---|
| Trẻ 3–6 tuổi | Chưa/biết đọc rất ít, thao tác chạm, thời gian tập trung 5–15 phút | Âm thanh dẫn dắt, nút ≥ 64px, ít chữ, không đếm giờ gây áp lực |
| Phụ huynh | Bận rộn, dùng điện thoại là chính, không chuyên công nghệ | Dashboard rõ ràng, thông tin ngắn, đề xuất có lý do |
| Giáo viên mầm non | Quản lý 15–35 trẻ/lớp | Bảng kết quả theo lớp, thao tác giao bài nhanh |
| Quản trị viên | Đội vận hành nội dung và kỹ thuật | CRUD đầy đủ, lọc/tìm kiếm, nhật ký |

### 2.3. Giả định và phụ thuộc
- Phụ huynh có email hợp lệ để đăng ký và khôi phục mật khẩu.
- Nội dung học tập (hình ảnh, âm thanh, kịch bản) do đội nội dung sản xuất và kiểm duyệt; hệ thống không tự sinh nội dung cho trẻ.
- Có dịch vụ gửi email giao dịch (SMTP hoặc nhà cung cấp email).
- Âm thanh hướng dẫn được thu âm hoặc tạo sẵn bằng TTS rồi kiểm duyệt, lưu thành file (không tạo tại thời điểm chạy).

## 3. Yêu cầu chức năng

Mã yêu cầu: `FR-<module>-<số>`. Mức ưu tiên: **M** (Must – MVP), **S** (Should – sau MVP gần), **C** (Could – mở rộng).

### 3.1. Module 1 – Xác thực & Phân quyền (AUTH)
| Mã | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-AUTH-01 | Phụ huynh đăng ký bằng email + mật khẩu; bắt buộc đồng ý Điều khoản và Chính sách quyền riêng tư (lưu phiên bản) | M |
| FR-AUTH-02 | Xác minh email trước khi được tạo hồ sơ trẻ | M |
| FR-AUTH-03 | Giáo viên đăng ký tài khoản riêng (vai trò `teacher`), trạng thái chờ duyệt cho đến khi Admin xác minh | M |
| FR-AUTH-04 | Đăng nhập trả về access token (JWT, 15 phút) trong body và refresh token (7 ngày) trong cookie `HttpOnly; Secure; SameSite=Strict` | M |
| FR-AUTH-05 | Làm mới token có xoay vòng (rotation) và đưa token cũ vào blacklist | M |
| FR-AUTH-06 | Đăng xuất: thu hồi refresh token hiện tại; "Đăng xuất mọi thiết bị" | M |
| FR-AUTH-07 | Quên mật khẩu qua email (link dùng một lần, hết hạn 1 giờ); phản hồi giống nhau dù email có tồn tại hay không | M |
| FR-AUTH-08 | Đổi mật khẩu (yêu cầu mật khẩu cũ) và thu hồi các phiên khác | M |
| FR-AUTH-09 | Phân quyền theo vai trò (parent, teacher, admin) và theo quyền sở hữu đối tượng; kiểm tra hoàn toàn ở backend | M |
| FR-AUTH-10 | Quản lý phiên: xem danh sách thiết bị đang đăng nhập, thu hồi từng phiên | S |
| FR-AUTH-11 | Khóa tạm thời sau 5 lần đăng nhập sai trong 15 phút (theo tài khoản + IP) | M |
| FR-AUTH-12 | Phụ huynh đặt PIN cổng phụ huynh (lưu dạng hash) | M |
| FR-AUTH-13 | Admin có thể bật xác thực 2 lớp (TOTP) – bắt buộc với Admin khi phát hành công khai | S |

### 3.2. Module 2 – Hồ sơ trẻ (CHILD)
| Mã | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-CHILD-01 | Phụ huynh tạo nhiều hồ sơ trẻ (giới hạn mặc định 6 hồ sơ/tài khoản để chống lạm dụng) | M |
| FR-CHILD-02 | Trường bắt buộc: tên hiển thị/biệt danh, tháng-năm sinh **hoặc** nhóm tuổi. Không bắt buộc họ tên đầy đủ, ngày sinh chính xác, giới tính | M |
| FR-CHILD-03 | Nhóm tuổi (3–4, 4–5, 5–6) tự tính từ tháng-năm sinh, phụ huynh có thể điều chỉnh | M |
| FR-CHILD-04 | Ảnh đại diện chọn từ bộ avatar có sẵn (không tải ảnh thật của trẻ ở MVP) | M |
| FR-CHILD-05 | Thiết lập mục tiêu học tập: chọn các lĩnh vực ưu tiên | M |
| FR-CHILD-06 | Cập nhật hồ sơ; đổi trạng thái (hoạt động / tạm ẩn) | M |
| FR-CHILD-07 | Xóa hồ sơ: xóa mềm ngay (ẩn khỏi mọi nơi, thu hồi kết nối giáo viên), xóa vĩnh viễn sau 30 ngày; phụ huynh có thể chọn xóa vĩnh viễn ngay | M |
| FR-CHILD-08 | Chỉ phụ huynh sở hữu (và giáo viên được cấp quyền, chỉ đọc phạm vi được cấp) truy cập được hồ sơ; truy cập sai chủ trả 404 (chống dò ID) | M |
| FR-CHILD-09 | Thiết lập thời lượng học gợi ý mỗi ngày (ví dụ 20 phút); hết thời lượng, chế độ trẻ hiển thị màn hình "nghỉ ngơi" nhẹ nhàng | S |

### 3.3. Module 3 – Quản lý học tập (LEARN)
| Mã | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-LEARN-01 | Nội dung được tổ chức: Lĩnh vực → Kỹ năng → Bài học → Hoạt động | M |
| FR-LEARN-02 | Lĩnh vực A–E theo yêu cầu (Chữ cái, Toán cơ bản, Màu sắc & Hình dạng, Thế giới xung quanh, Phát triển tư duy) và F – Cảm xúc (Module 5) | M |
| FR-LEARN-03 | Mỗi bài học có: tên, mô tả, độ tuổi (min–max tháng), kỹ năng, hình ảnh, âm thanh, hướng dẫn (chữ + âm thanh), độ khó (1–3), trạng thái xuất bản (nháp / chờ duyệt / đã xuất bản / lưu trữ) | M |
| FR-LEARN-04 | Hoạt động thuộc một trong các **kiểu tương tác** dùng chung: chọn đáp án đúng, kéo-thả ghép cặp, đếm, phân loại vào nhóm, lật thẻ ghi nhớ, tìm điểm khác biệt, ghép hình (jigsaw), nghe-chọn | M |
| FR-LEARN-05 | Trẻ chỉ thấy bài đã xuất bản, phù hợp nhóm tuổi (cho phép ±1 nhóm khi phụ huynh bật "mở rộng") | M |
| FR-LEARN-06 | Mỗi hoạt động có âm thanh hướng dẫn tự phát và nút "nghe lại" | M |
| FR-LEARN-07 | Phản hồi tức thì đúng/sai bằng hình + âm thanh tích cực; sai thì gợi ý và cho thử lại, không trừ điểm, không âm thanh tiêu cực | M |
| FR-LEARN-08 | Lưu kết quả từng lượt: số câu đúng, tổng câu, số lần thử, số gợi ý đã dùng, thời gian, trạng thái hoàn thành | M |
| FR-LEARN-09 | Hỗ trợ đa ngôn ngữ cho nội dung (bản dịch theo từng trường) | S |
| FR-LEARN-10 | Tải trước (preload) media của bài kế tiếp; hoạt động được khi mạng chập chờn và đồng bộ kết quả khi có mạng | S |

### 3.4. Module 4 – Trò chơi giáo dục (GAME)
| Mã | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-GAME-01 | 10 trò chơi: Ghép hình, Tìm hình đúng, Đếm số lượng, Nhận diện màu, Nhận diện hình dạng, Ghép chữ-hình, Tìm điểm khác biệt, Ghi nhớ hình ảnh, Phân loại đồ vật, Nhận diện cảm xúc | M (6 trò) / S (4 trò) – xem tài liệu 12 |
| FR-GAME-02 | Mỗi trò có nhiều cấp độ; cấp độ được mở dần, có thể chơi lại bất kỳ cấp đã mở | M |
| FR-GAME-03 | Hỗ trợ kéo-thả và chạm trên màn hình cảm ứng, chuột | M |
| FR-GAME-04 | Mặc định không giới hạn thời gian; không bảng xếp hạng; phần thưởng là sticker/sao cá nhân | M |
| FR-GAME-05 | Lưu phiên chơi (bắt đầu, kết thúc, cấp độ, kết quả) | M |
| FR-GAME-06 | Nội dung trò chơi cấu hình từ dữ liệu (không cần lập trình lại khi thêm bộ câu hỏi mới) | M |

### 3.5. Module 5 – Học cảm xúc (EMO)
| Mã | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-EMO-01 | Danh mục 6 cảm xúc: vui vẻ, buồn, tức giận, sợ hãi, ngạc nhiên, lo lắng (có hình minh họa, âm thanh, mô tả) | M |
| FR-EMO-02 | Hoạt động: truyện ngắn, tình huống thực tế, trò chơi nhận diện, gợi ý ứng xử tích cực | M |
| FR-EMO-03 | Kết quả hoạt động cảm xúc chỉ ghi nhận **sự tham gia**, không tính tỷ lệ đúng để đánh giá trẻ, không đưa vào phân tích "cần luyện thêm" | M |
| FR-EMO-04 | Có thông báo rõ: hoạt động không dùng để chẩn đoán tâm lý; gợi ý phụ huynh tìm chuyên gia khi lo lắng (nội dung tĩnh, đã kiểm duyệt) | M |

### 3.6. Module 6 – Tiến độ học tập (PROG)
| Mã | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-PROG-01 | Ghi nhận: bài đã hoàn thành, số lượt, số câu đúng, tỷ lệ chính xác, thời gian, hoạt động đã tham gia, tiến độ theo kỹ năng | M |
| FR-PROG-02 | Dashboard phụ huynh: tổng quan, biểu đồ theo ngày/tuần/tháng, lịch sử | M |
| FR-PROG-03 | Tiến độ kỹ năng thể hiện bằng **mức độ mô tả** (Chưa đủ dữ liệu / Đang làm quen / Đang tiến bộ / Đã thành thạo) cùng số liệu gốc, không có "điểm tổng" duy nhất | M |
| FR-PROG-04 | Trẻ xem thành tích đơn giản: bộ sưu tập sticker, số ngày đã học | M |
| FR-PROG-05 | Báo cáo xuất PDF/CSV cho phụ huynh | C |

### 3.7. Module 7 – Phân tích & Đề xuất AI (AI)
| Mã | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-AI-01 | Đầu vào: kết quả bài học, kết quả trò chơi, tần suất, lịch sử, nhóm tuổi, kỹ năng đã luyện, mục tiêu do phụ huynh đặt | M |
| FR-AI-02 | Phân tích theo từng kỹ năng: tỷ lệ đúng gần đây (có trọng số thời gian), xu hướng, số ngày chưa luyện, mức dùng gợi ý | M |
| FR-AI-03 | **Ngưỡng dữ liệu tối thiểu**: chỉ đưa nhận xét khi kỹ năng có ≥ 3 lượt và ≥ 10 câu trong 30 ngày; dưới ngưỡng hiển thị "Chưa đủ dữ liệu" | M |
| FR-AI-04 | Đề xuất cho trẻ: 3–5 bài học/trò chơi tiếp theo phù hợp tuổi, ưu tiên kỹ năng cần luyện, có đa dạng lĩnh vực | M |
| FR-AI-05 | Đề xuất cho phụ huynh: kỹ năng đã luyện, nội dung nên tiếp tục, trò chơi nên chơi, hoạt động tại nhà (từ thư viện đã kiểm duyệt), **lý do** và **mức độ tin cậy của dữ liệu** | M |
| FR-AI-06 | Mọi câu chữ phát sinh đều đi qua bộ lọc từ ngữ cấm (ví dụ: "chậm phát triển", "kém", "rối loạn", "bất thường") | M |
| FR-AI-07 | Chạy phân tích sau mỗi lượt hoàn thành (bất đồng bộ) và định kỳ hằng đêm | M |
| FR-AI-08 | Lưu bằng chứng (snapshot số liệu) và phiên bản bộ quy tắc cho mỗi đề xuất để kiểm tra lại được | M |
| FR-AI-09 | Lớp LLM tùy chọn: chỉ viết lại lời giải thích từ dữ liệu có cấu trúc, có timeout; lỗi/không bật thì dùng mẫu câu có sẵn | C |
| FR-AI-10 | Phụ huynh có thể ẩn đề xuất hoặc đánh dấu "đã làm" (phản hồi dùng để cải tiến quy tắc) | S |
| FR-AI-11 | Phụ huynh có thể tắt phân tích AI cho từng trẻ (rút đồng ý); khi tắt, hệ thống vẫn gợi ý theo lộ trình mặc định theo tuổi | M |

### 3.8. Module 8 – Dashboard phụ huynh (PARENT)
| Mã | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-PAR-01 | Tổng quan nhiều trẻ, chuyển nhanh giữa các trẻ | M |
| FR-PAR-02 | Kết quả học tập, biểu đồ tiến độ, lịch sử hoạt động | M |
| FR-PAR-03 | Khu vực đề xuất AI | M |
| FR-PAR-04 | Thư viện hoạt động tại nhà (lọc theo kỹ năng, tuổi) | M |
| FR-PAR-05 | Quản lý kết nối giáo viên: xem lời mời, chấp nhận/từ chối, chọn phạm vi chia sẻ, thu hồi | M |
| FR-PAR-06 | Cài đặt tài khoản, PIN, thời lượng học | M |
| FR-PAR-07 | Quyền riêng tư: xem/rút đồng ý, yêu cầu xuất dữ liệu (file JSON/CSV trong 72 giờ), yêu cầu xóa dữ liệu | M |
| FR-PAR-08 | Thông báo trong ứng dụng (lời mời giáo viên, bài được giao, đề xuất mới) | M |

### 3.9. Module 9 – Giáo viên & Lớp học (TEACH)
| Mã | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-TEA-01 | Cập nhật hồ sơ giáo viên (tên, trường, ghi chú); Admin xác minh | M |
| FR-TEA-02 | Tạo/sửa/lưu trữ lớp học | M |
| FR-TEA-03 | Gửi lời mời kết nối tới phụ huynh qua email phụ huynh **hoặc** chia sẻ mã lớp cho phụ huynh nhập | M |
| FR-TEA-04 | Giáo viên không tìm kiếm được trẻ; chỉ thấy trẻ sau khi phụ huynh chấp nhận | M |
| FR-TEA-05 | Phạm vi quyền do phụ huynh chọn: xem tiến độ, xem kết quả chi tiết, giao bài | M |
| FR-TEA-06 | Thu hồi quyền có hiệu lực **ngay lập tức** (kiểm tra mỗi request, không cache quyền) | M |
| FR-TEA-07 | Giao bài học/trò chơi cho cả lớp hoặc một số trẻ, có hạn gợi ý | M |
| FR-TEA-08 | Theo dõi kết quả bài được giao, báo cáo lớp (tổng hợp, không so sánh xếp hạng trẻ công khai) | M |
| FR-TEA-09 | Giáo viên tạo hoạt động học tập riêng (từ kiểu tương tác có sẵn), cần Admin duyệt trước khi dùng | S |
| FR-TEA-10 | Không có kênh nhắn tin giáo viên ↔ trẻ | M |

### 3.10. Module 10 – Quản trị (ADMIN)
| Mã | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-ADM-01 | Dashboard tổng quan: số người dùng, hồ sơ, lượt học, lỗi hệ thống | M |
| FR-ADM-02 | Quản lý tài khoản: tìm kiếm, khóa/mở, duyệt giáo viên | M |
| FR-ADM-03 | Quản lý danh mục lĩnh vực, kỹ năng | M |
| FR-ADM-04 | Quản lý bài học, hoạt động, trò chơi, cấp độ, cảm xúc, hoạt động tại nhà, quy trình duyệt nội dung (soạn → duyệt → xuất bản) | M |
| FR-ADM-05 | Thư viện media: tải lên ảnh/âm thanh, kiểm tra định dạng/dung lượng, gắn thẻ, xem nơi đang dùng | M |
| FR-ADM-06 | Quản lý mẫu câu giải thích AI, danh sách từ cấm, tham số ngưỡng quy tắc | M |
| FR-ADM-07 | Xem hồ sơ trẻ **chỉ ở mức tối thiểu** (ID, nhóm tuổi, trạng thái) phục vụ hỗ trợ; xem chi tiết phải nhập lý do và được ghi nhật ký | M |
| FR-ADM-08 | Xử lý yêu cầu xuất/xóa dữ liệu | M |
| FR-ADM-09 | Xem nhật ký hệ thống (audit log), lọc theo người, hành động, thời gian | M |
| FR-ADM-10 | Phân quyền nội bộ Admin: Super Admin, Content Editor, Content Reviewer, Support | S |

## 4. Yêu cầu phi chức năng

| Mã | Nhóm | Yêu cầu |
|---|---|---|
| NFR-01 | Hiệu năng | API đọc p95 < 300 ms, ghi p95 < 500 ms ở 200 người dùng đồng thời; trang trẻ em tương tác được < 3 s trên 4G |
| NFR-02 | Hiệu năng | Bundle JS khu vực trẻ < 250 KB gzip; ảnh WebP/AVIF, âm thanh Opus/MP3 ≤ 100 KB/file hướng dẫn |
| NFR-03 | Khả năng mở rộng | Backend stateless, chạy nhiều instance; media qua CDN; thiết kế cho 100.000 hồ sơ trẻ ở năm đầu |
| NFR-04 | Sẵn sàng | Mục tiêu 99,5%/tháng; chức năng học không phụ thuộc dịch vụ AI bên ngoài |
| NFR-05 | Bảo mật | HTTPS bắt buộc (HSTS), mật khẩu hash Argon2, JWT ngắn hạn, CSP, chống IDOR, rate limit, validate mọi đầu vào |
| NFR-06 | Quyền riêng tư | Tối thiểu hóa dữ liệu, đồng ý có phiên bản, rút đồng ý, xuất/xóa dữ liệu, mã hóa khi truyền và khi lưu (disk/backup) |
| NFR-07 | Nhật ký | Ghi audit log mọi truy cập/thay đổi dữ liệu nhạy cảm; lưu tối thiểu 12 tháng; không ghi mật khẩu/token vào log |
| NFR-08 | Sao lưu | Backup DB hằng ngày + WAL liên tục (RPO ≤ 15 phút, RTO ≤ 4 giờ); diễn tập phục hồi hằng quý |
| NFR-09 | Khả dụng (Usability) | Khu vực trẻ: nút ≥ 64×64 px, khoảng cách ≥ 12 px, không cần biết đọc; khu vực người lớn: WCAG 2.1 AA |
| NFR-10 | Tương thích | 2 phiên bản mới nhất của Chrome, Safari (iOS/iPadOS), Edge, Firefox; Android 9+, iOS 15+ |
| NFR-11 | Đa ngôn ngữ | Toàn bộ chuỗi giao diện qua i18n; nội dung có bản dịch theo trường; định dạng ngày/số theo locale |
| NFR-12 | Bảo trì | Phân lớp Model/Serializer/Service/View; độ phủ test backend ≥ 80% cho services & permissions; lint/format bắt buộc trong CI |
| NFR-13 | Tài liệu | OpenAPI tự sinh (drf-spectacular); README chạy local; hướng dẫn triển khai |
| NFR-14 | An toàn nội dung | Mọi nội dung cho trẻ và mọi mẫu câu AI phải qua kiểm duyệt; không liên kết ra ngoài từ khu vực trẻ |
| NFR-15 | Dữ liệu demo | Dữ liệu demo gắn cờ `is_demo`, chỉ nạp ở môi trường dev/staging; lệnh nạp bị chặn ở production |

## 5. Quy tắc nghiệp vụ chính

| Mã | Quy tắc |
|---|---|
| BR-01 | Trẻ không có tài khoản; chỉ phụ huynh đã xác minh email và đã đồng ý xử lý dữ liệu trẻ mới tạo được hồ sơ |
| BR-02 | Mỗi hồ sơ trẻ thuộc đúng một phụ huynh (owner). Chia sẻ đồng quản lý với phụ huynh thứ hai: để mở rộng sau |
| BR-03 | Giáo viên chỉ truy cập dữ liệu trẻ khi có bản ghi quyền trạng thái `approved` còn hiệu lực, trong đúng phạm vi |
| BR-04 | Thu hồi quyền / xóa hồ sơ / rút đồng ý chia sẻ → mọi quyền giáo viên liên quan chuyển `revoked` trong cùng giao dịch |
| BR-05 | Kết quả học tập là dữ liệu gốc bất biến (chỉ thêm); số liệu tổng hợp (skill_progress) có thể tính lại từ dữ liệu gốc |
| BR-06 | AI không đưa ra kết luận khi dưới ngưỡng dữ liệu; không dùng từ ngữ tiêu cực; luôn kèm lý do và giới hạn |
| BR-07 | Hoạt động cảm xúc không tham gia vào phân tích năng lực |
| BR-08 | Nội dung chỉ hiển thị cho trẻ khi trạng thái `published`; sửa nội dung đã xuất bản tạo phiên bản chờ duyệt |
| BR-09 | Xóa tài khoản phụ huynh kéo theo xóa toàn bộ hồ sơ trẻ của họ (sau thời gian ân hạn 30 ngày) |
| BR-10 | Audit log không bị sửa/xóa bởi ứng dụng; chỉ hết hạn theo chính sách lưu trữ |

## 6. Ràng buộc

- Công nghệ cố định: ReactJS + Tailwind + React Router + Axios + Recharts + Lucide; Django + DRF + JWT + drf-spectacular; PostgreSQL. Mọi bổ sung (Redis, Celery, i18next…) được nêu rõ lý do ở tài liệu 09 và chờ xác nhận.
- Không hardcode bí mật; cấu hình qua biến môi trường.
- Pháp lý Việt Nam (định hướng, cần luật sư xác nhận):
  - Luật BVDLCN 2025 và Nghị định 356/2025/NĐ-CP: xử lý dữ liệu của trẻ em cần sự đồng ý của cha mẹ/người giám hộ; dữ liệu trẻ em cần biện pháp bảo vệ tăng cường; chủ thể có quyền rút đồng ý, truy cập, xóa dữ liệu.
  - Chuyển dữ liệu cá nhân ra nước ngoài có nghĩa vụ hồ sơ đánh giá tác động. **Khuyến nghị đặt backend, database, media tại Việt Nam** để giảm rủi ro (frontend tĩnh trên Vercel không chứa dữ liệu cá nhân).
  - Cần soạn: Điều khoản sử dụng, Chính sách quyền riêng tư dành cho phụ huynh, quy trình xử lý sự cố lộ lọt dữ liệu (thông báo trong thời hạn luật định).

## 7. Tiêu chí chấp nhận chung (Definition of Done)
1. Có code hoàn chỉnh, không TODO cho chức năng thuộc phạm vi.
2. Có validation phía backend (và frontend cho trải nghiệm).
3. Có xử lý lỗi theo định dạng lỗi thống nhất.
4. Có kiểm tra quyền ở backend + test IDOR tương ứng.
5. Có unit test/integration test qua CI.
6. Có tài liệu API (Swagger) và hướng dẫn sử dụng.
7. Không phá vỡ test của module đã hoàn thành.
8. Không có nút bấm không hoạt động trên giao diện.
