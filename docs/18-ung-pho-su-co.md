# 18. Kế hoạch ứng phó sự cố lộ lọt dữ liệu

Đây là mục cuối còn thiếu trong checklist go-live (tài liệu 12, mục 12.4): "Kế hoạch ứng phó sự cố lộ lọt dữ liệu và đầu mối liên hệ". Căn cứ pháp lý: Điều 23 [Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15](https://thuvienphapluat.vn/van-ban/EN/Bo-may-hanh-chinh/Law-91-2025-QH15-Personal-Data-Protection/665440/tieng-anh.aspx) và [Nghị định 356/2025/NĐ-CP](https://thuvienphapluat.vn/van-ban/Quyen-dan-su/Nghi-dinh-356-2025-ND-CP-huong-dan-Luat-Bao-ve-du-lieu-ca-nhan-687428.aspx). Luật sư cần xác nhận mẫu thông báo và thời hạn trước khi ra mắt.

## 1. Vai trò (điền tên trước ngày ra mắt)

| Vai trò | Việc chính | Người phụ trách | Người thay thế |
|---|---|---|---|
| Chỉ huy sự cố | Quyết định khoanh vùng, thông báo, kết thúc sự cố | | |
| Kỹ thuật | Điều tra log, khoanh vùng, khôi phục | | |
| Đầu mối bảo vệ dữ liệu (`DPO_EMAIL`) | Đánh giá mức độ, soạn và gửi thông báo cho cơ quan chức năng và phụ huynh | | |
| Liên lạc | Trả lời phụ huynh, giáo viên, báo chí | | |

Một người có thể giữ nhiều vai trò, nhưng **phải có người thay thế** cho chỉ huy sự cố và kỹ thuật.

## 2. Thế nào là sự cố

- Người không có quyền xem, sao chép, sửa hoặc xoá dữ liệu cá nhân. Ví dụ: một giáo viên xem được trẻ không thuộc quyền của mình; lộ tệp xuất dữ liệu; lộ bản sao lưu.
- Lộ bí mật hệ thống: `.env`, khoá JWT, khoá S3, mật khẩu DB, `BACKUP_CIPHER_PASS`, `MFA_ENCRYPTION_KEY`, khoá SSH deploy.
- Tài khoản quản trị bị chiếm.
- Mất dữ liệu không khôi phục được.

Nguồn phát hiện có thể là:
- cảnh báo Sentry/GlitchTip;
- nhật ký hệ thống (trang **Nhật ký hệ thống**);
- uptime monitor;
- phụ huynh báo lại;
- nhà cung cấp dịch vụ báo;
- một nhà nghiên cứu bảo mật báo.

## 3. Các bước, tính từ lúc phát hiện

**Giờ 0–1: ghi nhận và khoanh vùng**

1. Mở **sổ sự cố**: một tài liệu ghi theo thời gian, gồm giờ phát hiện, ai phát hiện, đã thấy gì. Mọi bước sau đều ghi vào đây.
2. Chỉ huy sự cố quyết định mức độ:
   - **Nghiêm trọng**: dữ liệu trẻ hoặc phụ huynh đã hoặc có thể đã bị lộ.
   - **Cao**: lộ bí mật nhưng chưa thấy dữ liệu bị truy cập.
   - **Thấp**: lỗi đã chặn được, không có dữ liệu bị lộ.
3. Khoanh vùng, dùng các lệnh có sẵn (chạy trong `infra/prod`):

```bash
# Đăng xuất tất cả mọi người; access token cũ bị từ chối ngay
docker compose exec backend python manage.py revoke_all_sessions --reason "Sự cố <mã>: <mô tả ngắn>"
# Chỉ đăng xuất quản trị viên
docker compose exec backend python manage.py revoke_all_sessions --role admin --reason "..."
# Khoá một tài khoản: trang Người dùng → Khoá tài khoản (bắt buộc ghi lý do)
# Đặt lại 2FA của quản trị viên bị chiếm tài khoản
docker compose exec backend python manage.py reset_admin_mfa <email> --reason "..."
# Trường hợp nặng: tạm dừng API (SPA trên Vercel vẫn hiện trang lỗi kết nối)
docker compose stop backend worker beat
```

4. **Giữ bằng chứng trước khi sửa**:
   - `docker compose logs --since 72h > /root/su-co-<mã>/logs.txt`;
   - xuất nhật ký hệ thống trong khoảng thời gian liên quan;
   - chụp lại cấu hình.

   Không xoá log, không khôi phục đè lên DB trước khi đã sao lưu trạng thái hiện tại (`backup/backup.sh full`).

**Giờ 1–24: điều tra và chặn nguyên nhân**

5. Xác định nguyên nhân, phạm vi (bảng nào, bao nhiêu tài khoản, bao nhiêu trẻ) và khoảng thời gian bị ảnh hưởng.
6. Đổi các bí mật có thể đã lộ (mục 5), vá lỗi, deploy bản sửa qua quy trình thường. Bản sửa khẩn được duyệt nhanh nhưng **không** bỏ qua CI.
7. Nếu dữ liệu bị sửa hoặc xoá trái phép: khôi phục về thời điểm ngay trước sự cố (tài liệu 16, mục 5). Diễn tập khôi phục trước trên container tạm.

**Trước giờ 72: thông báo**

8. Đầu mối bảo vệ dữ liệu đánh giá sự cố có "có thể gây hại tới quốc phòng, an ninh, trật tự xã hội hoặc tính mạng, sức khoẻ, danh dự, nhân phẩm, tài sản" của chủ thể dữ liệu hay không (Điều 23 khoản 1). Nếu có, hoặc chưa chắc, thì **thông báo cho cơ quan chuyên trách bảo vệ dữ liệu cá nhân trong 72 giờ kể từ khi phát hiện**. Theo các bản tóm tắt Nghị định 356 hiện có, cơ quan này là Cục An ninh mạng và phòng, chống tội phạm sử dụng công nghệ cao (A05), Bộ Công an ([EY Việt Nam, 03/2026](https://www.ey.com/content/dam/ey-unified-site/ey-com/vi-vn/technical/tax/documents/ey-vietnam-legal-alert-march-2026-decree-no356-2025-nd-cp-providing-detailed-guidance-for-implementation-of-personal-data-protection-law-viet.pdf)). Dùng mẫu theo Nghị định 356; luật sư xác nhận số mẫu.
9. Thông báo cho phụ huynh và giáo viên bị ảnh hưởng. Lấy danh sách bằng lệnh:

```bash
# Ai đang trực tuyến trong khoảng thời gian bị ảnh hưởng (giờ có múi giờ)
docker compose exec -T backend python manage.py incident_contacts --scope active \
  --since "2027-01-05T08:00+07:00" --until "2027-01-05T12:00+07:00" > /root/su-co-<mã>/danh-sach.csv
# Hoặc mọi tài khoản
docker compose exec -T backend python manage.py incident_contacts --scope all > /root/su-co-<mã>/danh-sach.csv
```

   Tệp CSV chứa email, nên chỉ để trên máy chủ và xoá sau khi gửi xong. Mỗi lần xuất đều được ghi vào nhật ký hệ thống.

**Sau sự cố**

10. Viết báo cáo trong 2 tuần: diễn biến, nguyên nhân gốc, đã làm gì, việc phòng ngừa (có người phụ trách và hạn chót). Không quy lỗi cho cá nhân.
11. **Lưu hồ sơ sự cố ít nhất 5 năm** sau khi khắc phục (Nghị định 356, theo bản tóm tắt của EY).
12. Cập nhật tài liệu này, và cập nhật hồ sơ đánh giá tác động (tài liệu 19) nếu có thay đổi.

## 4. Mẫu email cho phụ huynh

> **Tiêu đề:** [AI Kids] Thông báo sự cố liên quan đến dữ liệu của bạn
>
> Chào anh/chị,
>
> Ngày `<ngày>`, chúng tôi phát hiện `<mô tả ngắn, dễ hiểu: chuyện gì đã xảy ra>`. Dữ liệu có thể bị ảnh hưởng: `<ví dụ: email và biệt danh của bé; không có mật khẩu (mật khẩu được lưu dạng băm)>`.
>
> Chúng tôi đã: `<khoanh vùng, vá lỗi, đăng xuất mọi thiết bị, báo cơ quan chức năng ngày ...>`.
>
> Anh/chị nên: `<đăng nhập lại; đổi mật khẩu nếu dùng chung mật khẩu ở nơi khác; cảnh giác với email giả danh AI Kids hỏi mật khẩu>`.
>
> Nếu có câu hỏi, xin liên hệ `<DPO_EMAIL>`. Chúng tôi thành thật xin lỗi.
>
> `<Tên đơn vị>`

Không ghi chi tiết kỹ thuật có thể giúp kẻ xấu tấn công tiếp. Không đổ lỗi cho nhà cung cấp trước khi có kết luận.

## 5. Đổi bí mật

Sửa giá trị trong `infra/prod/.env` trên máy chủ, rồi chạy `docker compose up -d`.

| Bí mật | Ảnh hưởng khi đổi | Ghi chú |
|---|---|---|
| `JWT_SIGNING_KEY` | Mọi người bị đăng xuất | Đổi ngay khi nghi lộ |
| `DJANGO_SECRET_KEY` | Link xác minh email và đặt lại mật khẩu đang chờ hết hiệu lực; thử thách 2FA dở dang phải làm lại | Nếu không đặt `MFA_ENCRYPTION_KEY` riêng thì khoá 2FA cũng dẫn xuất từ đây. Production luôn đặt riêng |
| `DB_APP_PASSWORD`, `DB_OWNER_PASSWORD` | Không ảnh hưởng người dùng | Đổi trong PostgreSQL trước: `ALTER ROLE aikids_app PASSWORD '...'`, sau đó sửa `.env` |
| `REDIS_PASSWORD` | Hàng đợi Celery chưa chạy bị mất; cache bị làm mới | |
| Khoá S3 (media, sao lưu) | Không ảnh hưởng | Tạo khoá mới ở nhà cung cấp, sửa `.env`, rồi **thu hồi khoá cũ** |
| `BACKUP_CIPHER_PASS` | Phải tạo kho sao lưu mới | Kho cũ vẫn cần passphrase cũ để đọc. Giữ passphrase cũ cho tới khi kho cũ hết hạn |
| `MFA_ENCRYPTION_KEY` | Mọi quản trị viên phải đăng ký lại 2FA (chạy `reset_admin_mfa` cho từng người) | Chỉ đổi khi chắc chắn khoá đã lộ |
| Khoá SSH deploy, token Vercel, token GHCR | Không ảnh hưởng người dùng | Thu hồi trên GitHub hoặc Vercel, tạo khoá mới, cập nhật GitHub Secrets |

## 6. Diễn tập

Diễn tập sự cố **trước ngày ra mắt** trên staging, sau đó mỗi 6 tháng một lần. Kịch bản gợi ý: "khoá JWT bị đẩy nhầm lên một kênh chat công khai lúc 9 giờ sáng". Đo thời gian từ lúc phát hiện tới lúc khoanh vùng xong và tới lúc gửi được thông báo nháp.
