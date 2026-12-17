"""Official curriculum references (catalogue data, not demo data).

Source: Chương trình giáo dục mầm non, consolidated text 01/VBHN-BGDĐT of 13/4/2021
(Thông tư 17/2009/TT-BGDĐT as amended by 28/2016/TT-BGDĐT and 51/2020/TT-BGDĐT),
Part three "Chương trình giáo dục mẫu giáo" (children aged 3–6), section
"Nội dung giáo dục theo độ tuổi".

`title` keeps the heading wording of the document. `summary` is our own short
paraphrase of the age-specific content; see docs/13-curriculum-mapping.md for the
verification status of each row.
"""

import datetime

from django.db import migrations

SOURCE = {
    "code": "gdmn_vbhn_01_2021",
    "title": "Chương trình giáo dục mầm non (văn bản hợp nhất)",
    "document_number": "01/VBHN-BGDĐT",
    "issuer": "Bộ Giáo dục và Đào tạo",
    "issued_on": datetime.date(2021, 4, 13),
    "status": "in_force",
    "url": (
        "https://luatvietnam.vn/giao-duc/"
        "van-ban-hop-nhat-01-vbhn-bgddt-bo-giao-duc-va-dao-tao-150202-d5.html"
    ),
    "accessed_on": datetime.date(2026, 12, 17),
    "notes": (
        "Hợp nhất Thông tư 17/2009/TT-BGDĐT, 28/2016/TT-BGDĐT và 51/2020/TT-BGDĐT. "
        "Chương trình thí điểm theo Quyết định 388/QĐ-BGDĐT (12/02/2026) chỉ áp dụng "
        "tại 510 cơ sở trong năm học 2026–2027 nên không dùng làm nguồn chính."
    ),
}

PART = "Phần thứ ba – Chương trình giáo dục mẫu giáo › Nội dung giáo dục theo độ tuổi"
M36, M72 = 36, 72

# (code, domain, section, title, summary, min_age_months, max_age_months)
ITEMS = [
    ("gdmn_mg_1a_van_dong", "physical", "1.a", "Phát triển vận động",
     "Động tác phát triển các nhóm cơ và hô hấp; kỹ năng vận động cơ bản; "
     "cử động của bàn tay, ngón tay và phối hợp tay – mắt.", M36, M72),
    ("gdmn_mg_1b_dinh_duong_suc_khoe", "physical", "1.b", "Giáo dục dinh dưỡng và sức khỏe",
     "Nhận biết món ăn, thực phẩm; tập làm một số việc tự phục vụ; "
     "giữ gìn sức khỏe và an toàn.", M36, M72),
    ("gdmn_mg_2a_co_the", "cognitive", "2.a Khám phá khoa học",
     "Các bộ phận của cơ thể con người",
     "Tên, chức năng của các giác quan và một số bộ phận cơ thể.", M36, M72),
    ("gdmn_mg_2a_do_vat", "cognitive", "2.a Khám phá khoa học", "Đồ vật",
     "Đặc điểm, công dụng, cách sử dụng đồ dùng, đồ chơi; so sánh, phân loại "
     "theo dấu hiệu; một số phương tiện giao thông.", M36, M72),
    ("gdmn_mg_2a_dong_thuc_vat", "cognitive", "2.a Khám phá khoa học",
     "Động vật và thực vật",
     "Đặc điểm nổi bật, ích lợi của con vật, cây, hoa, quả quen thuộc; "
     "cách chăm sóc, bảo vệ.", M36, M72),
    ("gdmn_mg_2a_hien_tuong_tu_nhien", "cognitive", "2.a Khám phá khoa học",
     "Một số hiện tượng tự nhiên",
     "Thời tiết, mùa; ngày và đêm, mặt trời, mặt trăng; nước, không khí, ánh sáng; "
     "đất, đá, cát, sỏi.", M36, M72),
    ("gdmn_mg_2b_so_luong_dem", "cognitive",
     "2.b Làm quen với một số khái niệm sơ đẳng về toán",
     "Tập hợp, số lượng, số thứ tự và đếm",
     "3–4 tuổi: đếm trong phạm vi 5, nhận biết một và nhiều; 4–5 và 5–6 tuổi: "
     "đếm, nhận biết số lượng trong phạm vi 10, gộp và tách nhóm đối tượng.", M36, M72),
    ("gdmn_mg_2b_xep_tuong_ung", "cognitive",
     "2.b Làm quen với một số khái niệm sơ đẳng về toán", "Xếp tương ứng",
     "Xếp tương ứng 1–1, ghép đôi các đối tượng.", M36, M72),
    ("gdmn_mg_2b_so_sanh_quy_tac", "cognitive",
     "2.b Làm quen với một số khái niệm sơ đẳng về toán", "So sánh, sắp xếp theo quy tắc",
     "So sánh kích thước hai đối tượng; xếp xen kẽ; 5–6 tuổi: nhận ra quy tắc sắp xếp, "
     "tiếp tục và tự tạo ra quy tắc.", M36, M72),
    ("gdmn_mg_2b_do_luong", "cognitive",
     "2.b Làm quen với một số khái niệm sơ đẳng về toán", "Đo lường",
     "Đo độ dài, dung tích bằng một đơn vị đo; 5–6 tuổi: đo bằng các đơn vị khác nhau.",
     48, M72),
    ("gdmn_mg_2b_hinh_dang", "cognitive",
     "2.b Làm quen với một số khái niệm sơ đẳng về toán", "Hình dạng",
     "Nhận biết, gọi tên hình vuông, hình tam giác, hình tròn, hình chữ nhật; "
     "lớn hơn: khối cầu, khối vuông, khối chữ nhật, khối trụ; chắp ghép, tạo hình.",
     M36, M72),
    ("gdmn_mg_2b_dinh_huong", "cognitive",
     "2.b Làm quen với một số khái niệm sơ đẳng về toán",
     "Định hướng trong không gian và định hướng thời gian",
     "Phía trên – dưới, trước – sau, phải – trái; các buổi trong ngày; "
     "5–6 tuổi: các thứ trong tuần, hôm qua – hôm nay – ngày mai.", M36, M72),
    ("gdmn_mg_2c_ban_than_gia_dinh", "cognitive", "2.c Khám phá xã hội",
     "Bản thân, gia đình, họ hàng và cộng đồng",
     "Họ tên, tuổi, giới tính của bé; thành viên và công việc trong gia đình; "
     "nơi bé sống.", M36, M72),
    ("gdmn_mg_2c_truong_mam_non", "cognitive", "2.c Khám phá xã hội", "Trường mầm non",
     "Tên lớp, cô giáo, bạn bè, đồ dùng và hoạt động ở trường.", M36, M72),
    ("gdmn_mg_2c_nghe_nghiep", "cognitive", "2.c Khám phá xã hội", "Một số nghề phổ biến",
     "Tên gọi, công cụ, sản phẩm, ý nghĩa của một số nghề quen thuộc.", M36, M72),
    ("gdmn_mg_2c_danh_lam_le_hoi", "cognitive", "2.c Khám phá xã hội",
     "Danh lam, thắng cảnh, các ngày lễ hội, sự kiện văn hóa",
     "Cờ Tổ quốc, lễ hội, danh lam thắng cảnh, di tích của quê hương, đất nước.",
     M36, M72),
    ("gdmn_mg_3a_nghe", "language", "3.a", "Nghe",
     "Nghe hiểu lời nói, câu hỏi, yêu cầu; nghe kể chuyện, đọc thơ, ca dao, đồng dao.",
     M36, M72),
    ("gdmn_mg_3b_noi", "language", "3.b", "Nói",
     "Phát âm rõ tiếng Việt; dùng từ, câu để diễn đạt nhu cầu, kể lại sự việc, "
     "đọc thơ, kể chuyện.", M36, M72),
    ("gdmn_mg_3c_doc_viet", "language", "3.c", "Làm quen với việc đọc, viết",
     "3–4 tuổi: làm quen với ký hiệu thông thường, tiếp xúc với chữ và sách; "
     "4–5 tuổi: nhận dạng một số chữ cái, tập tô, đồ nét chữ; 5–6 tuổi: nhận dạng các "
     "chữ cái, sao chép ký hiệu, chữ cái, tên của mình, biết hướng đọc, viết tiếng Việt.",
     M36, M72),
    ("gdmn_mg_4a_y_thuc_ban_than", "socio_emotional", "4.a Phát triển tình cảm",
     "Ý thức về bản thân",
     "Tên, tuổi, giới tính, sở thích, khả năng của bản thân; điểm giống và khác người "
     "khác; 5–6 tuổi: vị trí, trách nhiệm trong gia đình, lớp học.", M36, M72),
    ("gdmn_mg_4a_cam_xuc", "socio_emotional", "4.a Phát triển tình cảm",
     "Nhận biết và thể hiện cảm xúc, tình cảm với con người, sự vật và hiện tượng "
     "xung quanh",
     "Nhận biết cảm xúc vui, buồn, sợ hãi, tức giận; 4–5 tuổi thêm ngạc nhiên; "
     "5–6 tuổi thêm xấu hổ; bộc lộ cảm xúc phù hợp qua cử chỉ, lời nói, nét mặt.",
     M36, M72),
    ("gdmn_mg_4b_ung_xu", "socio_emotional", "4.b Phát triển kỹ năng xã hội",
     "Hành vi và quy tắc ứng xử xã hội",
     "Quy định ở lớp, gia đình, nơi công cộng; cử chỉ lời nói lễ phép; chờ đến lượt, "
     "hợp tác, chia sẻ; nhận biết hành vi đúng – sai, tốt – xấu.", M36, M72),
    ("gdmn_mg_4b_moi_truong", "socio_emotional", "4.b Phát triển kỹ năng xã hội",
     "Quan tâm, bảo vệ môi trường",
     "Tiết kiệm điện, nước; giữ gìn vệ sinh môi trường; chăm sóc con vật, cây cối.",
     M36, M72),
    ("gdmn_mg_5a_cam_nhan", "aesthetic", "5.a",
     "Cảm nhận và thể hiện cảm xúc trước vẻ đẹp của thiên nhiên, cuộc sống và các tác "
     "phẩm nghệ thuật",
     "Bộc lộ cảm xúc khi nghe nhạc, ngắm cảnh, xem tranh, sản phẩm tạo hình.", M36, M72),
    ("gdmn_mg_5b_am_nhac_tao_hinh", "aesthetic", "5.b",
     "Một số kĩ năng trong hoạt động âm nhạc và hoạt động tạo hình",
     "Nghe, hát, vận động theo nhạc; vẽ, nặn, cắt, xé dán, xếp hình; 4–6 tuổi: tạo sản "
     "phẩm và nhận xét sản phẩm về màu sắc, hình dáng, đường nét, bố cục.", M36, M72),
    ("gdmn_mg_5c_sang_tao", "aesthetic", "5.c",
     "Thể hiện sự sáng tạo khi tham gia các hoạt động nghệ thuật",
     "Tự chọn dụng cụ, vật liệu, cách vận động; nói ý tưởng và đặt tên cho sản phẩm.",
     M36, M72),
]


def seed(apps, schema_editor):
    Source = apps.get_model("learning", "CurriculumSource")
    Item = apps.get_model("learning", "CurriculumItem")
    source, _ = Source.objects.update_or_create(code=SOURCE["code"], defaults=SOURCE)
    for order, (code, domain, section, title, summary, lo, hi) in enumerate(ITEMS, start=1):
        Item.objects.update_or_create(
            code=code,
            defaults={
                "source": source,
                "domain": domain,
                "section_ref": f"{PART} › {section}",
                "title": title,
                "summary": summary,
                "min_age_months": lo,
                "max_age_months": hi,
                "sort_order": order,
            },
        )


def unseed(apps, schema_editor):
    apps.get_model("learning", "CurriculumItem").objects.filter(
        code__in=[i[0] for i in ITEMS]
    ).delete()
    apps.get_model("learning", "CurriculumSource").objects.filter(code=SOURCE["code"]).delete()


class Migration(migrations.Migration):
    dependencies = [("learning", "0003_curriculum_sources")]
    operations = [migrations.RunPython(seed, unseed)]
