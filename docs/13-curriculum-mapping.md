# 13. Ánh xạ kỹ năng AI Kids sang Chương trình giáo dục mầm non

Ngày tra cứu: 17/12/2026. Tài liệu này cho biết mỗi kỹ năng của AI Kids dựa trên mục nào của văn bản chính thức. Nó cũng ghi rõ phần nào đã kiểm chứng và phần nào cần đối chiếu thêm.

## 1. Văn bản nguồn

| Văn bản | Tình trạng (17/12/2026) | Cách dùng trong AI Kids |
|---|---|---|
| **Chương trình giáo dục mầm non**, văn bản hợp nhất **01/VBHN-BGDĐT** ngày 13/4/2021 của Bộ GD&ĐT. Văn bản này hợp nhất TT 17/2009/TT-BGDĐT, TT 28/2016/TT-BGDĐT và TT 51/2020/TT-BGDĐT. | Đang có hiệu lực | **Nguồn chính.** Dùng Phần thứ ba (Chương trình giáo dục mẫu giáo, 3–6 tuổi), mục "Nội dung giáo dục theo độ tuổi". |
| **Chương trình GDMN thí điểm**, Quyết định 388/QĐ-BGDĐT ngày 12/02/2026. Hướng dẫn kèm theo là Công văn 2595/BGDĐT-GDMN. | Thí điểm tại 510 cơ sở trong năm học 2026–2027 | Không dùng làm nguồn chính. Sẽ xem lại khi Bộ ban hành chính thức. |
| **Bộ chuẩn phát triển trẻ em năm tuổi**, TT 23/2010/TT-BGDĐT | **Hết hiệu lực** từ 14/01/2025. Bị bãi bỏ bởi TT 21/2024/TT-BGDĐT. | Không dùng. |

Đường dẫn đã truy cập:
- Toàn văn 01/VBHN-BGDĐT: [luatvietnam.vn](https://luatvietnam.vn/giao-duc/van-ban-hop-nhat-01-vbhn-bgddt-bo-giao-duc-va-dao-tao-150202-d5.html), [caselaw.vn](https://caselaw.vn/van-ban-phap-luat/364454-van-ban-hop-nhat-so-01-vbhn-bgddt-ngay-13-04-2021-cua-bo-giao-duc-va-dao-tao-hop-nhat-thong-tu-ve-chuong-trinh-giao-duc-mam-non)
- Văn bản hiện hành và chương trình thí điểm: [hoatieu.vn](https://hoatieu.vn/phap-luat/chuong-trinh-giao-duc-mam-non-moi-nhat-208019)
- Tin về chương trình thí điểm 2026–2027: [vietgiaitri.com](https://vietgiaitri.com/chuong-trinh-giao-duc-mam-non-moi-khong-so-sanh-ton-trong-su-khac-biet-cua-tung-tre-20260828i7760655)
- Tình trạng TT 23/2010: [caselaw.vn](https://caselaw.vn/van-ban-phap-luat/268824-thong-tu-23-2010-tt-bgddt-ban-hanh-quy-dinh-ve-bo-chuan-phat-trien-tre-em-nam-tuoi-do-bo-giao-duc-va-dao-tao-ban-hanh)
- Văn bản bãi bỏ: [TT 21/2024/TT-BGDĐT](https://caselaw.vn/van-ban-phap-luat/412026-thong-tu-so-21-2024-tt-bgddt-ngay-28-11-2024-cua-bo-truong-bo-giao-duc-va-dao-tao-bai-bo-van-ban-quy-pham-phap-luat-do-bo-truong-bo-giao-duc-va-dao-tao-ban-hanh-va-lien-tich-ban-hanh-trong-linh-vuc-giao-duc)

## 2. Mức độ kiểm chứng

- **Đã kiểm chứng:**
  - Cấu trúc 5 lĩnh vực.
  - Tên các tiểu mục: 2.a Khám phá khoa học, 2.b Làm quen với một số khái niệm sơ đẳng về toán, 2.c Khám phá xã hội, 3.a Nghe, 3.b Nói, 3.c Làm quen với việc đọc, viết, 4.a, 4.b, 5.a–c.
  - Các đề mục con của 2.b, 2.c, 4.a.
  - Danh sách cảm xúc: vui, buồn, sợ hãi, tức giận, ngạc nhiên, xấu hổ.
  
  Tất cả được đọc từ bản toàn văn trên luatvietnam.vn và caselaw.vn.
- **Cần đối chiếu bản gốc:** phân chia nội dung theo từng độ tuổi (3–4, 4–5, 5–6). Lý do: trong bản web, các cột độ tuổi bị lệch khi hiển thị. Ví dụ, "nhận dạng một số chữ cái" thuộc nhóm 4–5 tuổi hay 3–4 tuổi.
  - Cần đối chiếu với bản PDF gốc trên Công báo hoặc vbpl.vn. Hai trang này không truy cập được từ môi trường làm việc hiện tại.
- **Chưa trích được:** phần "Kết quả mong đợi" của chương trình mẫu giáo. Lý do: các trang web cắt ngắn văn bản trước phần này.
- **Cột "Tóm tắt" là diễn giải của nhóm phát triển**, không phải nguyên văn. API trả cột này trong trường `summary`. Tên mục (`title`) giữ đúng cách gọi trong văn bản.

## 3. Bảng ánh xạ

Tất cả các mục thuộc Phần thứ ba › Nội dung giáo dục theo độ tuổi.

| Lĩnh vực AI Kids | Mã kỹ năng | Kỹ năng | Mục chương trình | Tuổi |
|---|---|---|---|---|
| Chữ cái | `letters_symbols_books` | Làm quen với ký hiệu, chữ viết và sách | 3.c Làm quen với việc đọc, viết | 3–6 |
| Chữ cái | `letters_alphabet` | Nhận dạng chữ cái tiếng Việt | 3.c Làm quen với việc đọc, viết | 4–6 |
| Chữ cái | `letters_listen_speak` | Nghe hiểu và nói | 3.a Nghe; 3.b Nói | 3–6 |
| Toán | `math_counting` | Đếm và nhận biết số lượng | 2.b › Tập hợp, số lượng, số thứ tự và đếm | 3–6 |
| Toán | `math_matching` | Xếp tương ứng | 2.b › Xếp tương ứng | 3–6 |
| Toán | `math_compare_order` | So sánh và sắp xếp theo quy tắc | 2.b › So sánh, sắp xếp theo quy tắc | 3–6 |
| Toán | `math_measurement` | Đo lường | 2.b › Đo lường | 4–6 |
| Toán | `math_orientation` | Định hướng không gian và thời gian | 2.b › Định hướng trong không gian và định hướng thời gian | 3–6 |
| Màu sắc và hình dạng | `shapes_recognition` | Nhận biết hình dạng | 2.b › Hình dạng | 3–6 |
| Màu sắc và hình dạng | `colors_recognition` | Nhận biết và sử dụng màu sắc | 2.a › Đồ vật; 5.b Một số kĩ năng trong hoạt động âm nhạc và tạo hình | 3–6 |
| Thế giới xung quanh | `world_body` | Cơ thể của bé | 2.a › Các bộ phận của cơ thể con người | 3–6 |
| Thế giới xung quanh | `world_objects` | Đồ vật quanh bé | 2.a › Đồ vật | 3–6 |
| Thế giới xung quanh | `world_animals_plants` | Động vật và thực vật | 2.a › Động vật và thực vật | 3–6 |
| Thế giới xung quanh | `world_nature` | Hiện tượng tự nhiên | 2.a › Một số hiện tượng tự nhiên | 3–6 |
| Thế giới xung quanh | `world_family_school` | Gia đình, trường mầm non và cộng đồng | 2.c › Bản thân, gia đình, họ hàng và cộng đồng; Trường mầm non | 3–6 |
| Thế giới xung quanh | `world_jobs` | Một số nghề phổ biến | 2.c › Một số nghề phổ biến | 3–6 |
| Phát triển tư duy | `thinking_classify` | Phân loại, tìm điểm giống và khác | 2.a › Đồ vật; 2.b › So sánh, sắp xếp theo quy tắc | 3–6 |
| Phát triển tư duy | `thinking_patterns` | Nhận ra và tiếp tục quy tắc sắp xếp | 2.b › So sánh, sắp xếp theo quy tắc | 3–6 |
| Cảm xúc | `emotions_recognition` | Nhận biết và thể hiện cảm xúc | 4.a › Nhận biết và thể hiện cảm xúc, tình cảm với con người, sự vật và hiện tượng xung quanh | 3–6 |
| Cảm xúc | `emotions_self_awareness` | Ý thức về bản thân | 4.a › Ý thức về bản thân | 3–6 |
| Cảm xúc | `emotions_social_behaviour` | Hành vi và quy tắc ứng xử | 4.b › Hành vi và quy tắc ứng xử xã hội | 3–6 |

Kỹ năng thuộc lĩnh vực Cảm xúc không được AI đánh giá (`is_assessable=false`, BR-07).

## 4. Những điểm cần biết

1. **Màu sắc không có đề mục riêng** trong chương trình mẫu giáo.
   - Màu cơ bản là nội dung của chương trình nhà trẻ (dưới 3 tuổi).
   - Ở mẫu giáo, màu sắc nằm trong 2.a (đặc điểm của đồ vật) và 5.b (tạo hình: tạo và nhận xét sản phẩm về màu sắc).
   - Lĩnh vực "Màu sắc và hình dạng" của AI Kids vẫn giữ, nhưng kỹ năng màu sắc dẫn chiếu hai mục này.
2. **"Phát triển tư duy" không phải một lĩnh vực của chương trình.** Kỹ năng phân loại và quy tắc sắp xếp dẫn chiếu 2.a và 2.b.
   - Các trò ghi nhớ (lật thẻ), ghép hình và tìm điểm khác biệt chưa có mục tương ứng trực tiếp.
   - Vì vậy chưa tạo kỹ năng riêng cho các trò này. Khi tạo, phải gắn vào một kỹ năng có nguồn ở trên. Ví dụ: ghép hình gắn vào `shapes_recognition`.
3. **Cảm xúc:** chương trình nêu vui, buồn, sợ hãi, tức giận (3–4 tuổi), thêm ngạc nhiên (4–5 tuổi), thêm xấu hổ (5–6 tuổi).
   - "Lo lắng" không có trong chương trình. Theo quyết định ngày 17/12/2026, AI Kids bỏ cảm xúc này và giữ 5 cảm xúc.
   - "Xấu hổ" chưa được thêm.
4. **Độ tuổi:** AI Kids phục vụ 36–84 tháng, còn chương trình mẫu giáo chỉ đến 72 tháng.
   - Các mục chương trình lưu 36–72 tháng.
   - Kỹ năng để đến 84 tháng cho trẻ 6–7 tuổi ôn tập. Chương trình không quy định nội dung cho độ tuổi này.
5. **Quy tắc trong phần mềm:** bài học, trò chơi và hoạt động tại nhà chỉ gửi duyệt hoặc xuất bản được khi kỹ năng của chúng gắn ít nhất một mục thuộc văn bản đang có hiệu lực.
   - Văn bản thí điểm hoặc hết hiệu lực không được tính.
6. **Vẫn cần chuyên gia giáo dục mầm non duyệt.** Bảng này chỉ bảo đảm mỗi kỹ năng có căn cứ trong văn bản. Nó không thay việc chuyên gia duyệt từng bài học (điểm mở số 15 của thiết kế).
