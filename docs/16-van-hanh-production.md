# 16. Vận hành production (Sprint 9)

Tài liệu này hướng dẫn dựng staging và production, deploy, sao lưu, khôi phục, giám sát và các việc phải làm trước ngày ra mắt. Các tệp cấu hình nằm trong `infra/prod/`. Không mật khẩu hay khoá bí mật nào nằm trong mã nguồn: tất cả được nhập trên máy chủ (`infra/prod/.env`) hoặc trong GitHub Secrets.

## 1. Kiến trúc triển khai

Bám theo tài liệu 09:

| Thành phần | Chạy ở đâu | Tệp cấu hình |
|---|---|---|
| Ứng dụng web (React SPA) | Vercel, tên miền `app.<tên-miền>` | `frontend/scripts/write-vercel-config.ts` sinh `vercel.json` (header bảo mật, CSP, rewrite SPA) |
| API Django (gunicorn) | VPS tại Việt Nam, tên miền `api.<tên-miền>` | `backend/Dockerfile` (target `prod`), `backend/config/gunicorn.conf.py` |
| Reverse proxy | Caddy trên VPS: HTTPS tự động (Let's Encrypt), chuyển HTTP sang HTTPS, HSTS, nén, giới hạn 10 MB mỗi request | `infra/prod/Caddyfile` |
| Celery worker và beat | VPS | `infra/prod/docker-compose.yml` |
| Redis | VPS, chỉ trong mạng nội bộ Docker, có mật khẩu | như trên |
| PostgreSQL 17 + pgBackRest | VPS. WAL được đẩy liên tục sang bucket sao lưu riêng, có mã hoá | `infra/prod/postgres/` |
| Ảnh, âm thanh | Object storage S3-compatible + CDN | biến `S3_*`, `MEDIA_PUBLIC_BASE_URL` |
| Theo dõi lỗi | Sentry hoặc GlitchTip (tự host được) | `backend/config/sentry.py`, biến `SENTRY_DSN` |

**Vì sao trình duyệt gọi thẳng `api.<tên-miền>` mà không đi qua Vercel?** Dữ liệu học tập của trẻ đi thẳng từ trình duyệt đến máy chủ tại Việt Nam, không qua máy chủ nước ngoài. Nhờ vậy không phát sinh việc chuyển dữ liệu cá nhân ra nước ngoài cho phần API (xem mục 8). Vercel chỉ phục vụ tệp tĩnh (HTML, JS, CSS). `app.` và `api.` cùng một "site", nên cookie refresh `SameSite=Strict` vẫn hoạt động. CORS chỉ cho phép đúng origin của ứng dụng.

Đã kiểm tra trên trình duyệt Chromium với hai tên miền cùng site, `app.aikids.test` và `api.aikids.test`. SPA được build với `VITE_API_BASE_URL` trỏ sang tên miền API, và CSP được sinh từ `security-headers.ts`. Kết quả: đăng nhập thành công, cookie refresh được lưu trên `api.`, tải lại trang vẫn giữ phiên, không có lỗi CSP hay CORS.

**Hai role cơ sở dữ liệu.** `aikids_owner` sở hữu bảng và chỉ dùng khi migrate. `aikids_app` là role gunicorn và Celery dùng: được đọc và ghi dữ liệu, nhưng không sửa hay xoá được `audit_logs` (tài liệu 08, bảng 31). Lệnh `apply_db_privileges` áp quyền này sau mỗi lần migrate. Đã kiểm tra thật: `aikids_app` chạy `DELETE FROM audit_logs` thì bị báo `permission denied`.

## 2. Chuẩn bị (người phụ trách hạ tầng làm một lần)

1. **VPS tại Việt Nam**: Ubuntu 24.04 LTS, tối thiểu 2 vCPU, 4 GB RAM, 60 GB SSD cho production (staging có thể nhỏ hơn). Xem so sánh giá ở tài liệu 20. Ổ chứa dữ liệu phải được **mã hoá khi lưu**, vì chính sách quyền riêng tư cam kết điều này: chọn nhà cung cấp có mã hoá ổ đĩa, hoặc bật LUKS cho ổ chứa volume Docker. Đặt múi giờ `Asia/Ho_Chi_Minh`. Chỉ mở cổng 22 (SSH bằng khoá, tắt đăng nhập bằng mật khẩu), 80 và 443. Bật cập nhật bảo mật tự động (`unattended-upgrades`).
2. **Cài Docker Engine và Compose plugin** theo hướng dẫn chính thức cho Ubuntu.
3. **Tên miền và DNS**:
   - `api.<tên-miền>`: bản ghi A trỏ về IP của VPS.
   - `app.<tên-miền>`: theo hướng dẫn "Domains" của Vercel.
   - `cdn.<tên-miền>`: theo nhà cung cấp CDN của object storage.
   - Staging dùng tên miền phụ riêng, ví dụ `api-staging.` và `app-staging.`.
4. **Hai bucket S3-compatible**: một cho media, một **riêng** cho sao lưu, nên ở nhà cung cấp hoặc vùng khác. Mỗi bucket một khoá truy cập riêng, chỉ có quyền trên bucket đó.
5. **SMTP** gửi email xác minh và đặt lại mật khẩu. Cấu hình SPF, DKIM và DMARC cho tên miền gửi thư.
6. **Sentry hoặc GlitchTip** (không bắt buộc nhưng nên có): tạo project Django, lấy DSN.
7. **Uptime monitor** (UptimeRobot, Better Stack hoặc Uptime Kuma tự host), xem mục 6.

## 3. Cài đặt máy chủ lần đầu

```bash
sudo mkdir -p /opt/aikids && sudo chown "$USER" /opt/aikids
git clone https://github.com/tdthung123/Monkey.git /opt/aikids
cd /opt/aikids/infra/prod
cp .env.example .env && chmod 600 .env
nano .env        # điền mọi giá trị đang trống, theo chú thích trong tệp
```

Tạo giá trị bí mật **trên máy chủ**. Không dán các giá trị này vào chat, email hay ticket:

```bash
python3 -c "import secrets; print(secrets.token_urlsafe(64))"   # DJANGO_SECRET_KEY, JWT_SIGNING_KEY, IP_HASH_SALT, mật khẩu DB/Redis
python3 -c "import base64, os; print(base64.urlsafe_b64encode(os.urandom(32)).decode())"   # MFA_ENCRYPTION_KEY
```

Lưu `BACKUP_CIPHER_PASS` và `MFA_ENCRYPTION_KEY` ở một nơi an toàn ngoài máy chủ, ví dụ trình quản lý mật khẩu của tổ chức:
- Mất `BACKUP_CIPHER_PASS` thì bản sao lưu không giải mã được.
- Mất `MFA_ENCRYPTION_KEY` thì mọi quản trị viên phải đăng ký lại 2FA.

Đăng nhập GHCR một lần bằng token chỉ có quyền `read:packages`:

```bash
docker login ghcr.io -u <tài-khoản-github>      # dán token khi được hỏi, không ghi vào lệnh
```

Lần chạy đầu tiên, với `<sha>` là commit muốn chạy:

```bash
cd /opt/aikids && infra/prod/deploy.sh <sha>
```

Lệnh này sẽ:
1. pull image;
2. build image PostgreSQL có pgBackRest;
3. chạy bước `release`: migrate, áp quyền DB, collectstatic, và `golive_check --deploy-only`, lệnh này từ chối máy chủ cấu hình sai;
4. bật toàn bộ dịch vụ;
5. đợi backend báo `healthy`.

Sau đó khởi tạo kho sao lưu và tạo quản trị viên đầu tiên:

```bash
cd /opt/aikids/infra/prod
backup/backup.sh full                                   # tự chạy stanza-create lần đầu
docker compose exec backend python manage.py createsuperuser
docker compose exec backend python manage.py set_admin_groups <email> super_admin
```

Quản trị viên đăng nhập lần đầu sẽ bị chuyển tới trang **Bảo mật tài khoản** để bật xác thực 2 bước trước khi dùng các chức năng quản trị (FR-AUTH-13). Xem hướng dẫn trong tài liệu 17.

Cuối cùng, cài lịch sao lưu: `crontab -e`, rồi chép nội dung `infra/prod/backup/crontab.example` và sửa đường dẫn cho đúng.

## 4. Deploy tự động (GitHub Actions)

Workflow `.github/workflows/deploy.yml` chạy theo thứ tự:

1. **build image**: build image backend, đẩy lên `ghcr.io/<owner>/aikids-backend:<sha>`, rồi kiểm tra image khởi động được với cấu hình production.
2. **staging**: tự chạy khi có commit vào `main`. Deploy qua SSH, thử `https://api.../health/ready`, rồi build và deploy SPA lên Vercel (bản preview, gắn alias tên miền staging).
3. **production**: chạy tay bằng *Actions → deploy → Run workflow → production*. Môi trường `production` có **Required reviewers**, nên phải có người duyệt mới chạy.

Workflow không làm gì cho tới khi đặt biến repository `DEPLOY_ENABLED=true`. Cần cấu hình một lần trong *Settings → Environments* của GitHub (tên các biến cũng có trong đầu tệp workflow):

| Loại | Tên | Ghi chú |
|---|---|---|
| Secret | `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY`, `SSH_KNOWN_HOSTS` | Khoá SSH riêng cho deploy. `SSH_KNOWN_HOSTS` lấy bằng `ssh-keyscan <host>` rồi so khớp fingerprint |
| Secret | `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | Từ tài khoản Vercel |
| Variable | `API_BASE_URL` | `https://api.<tên-miền>/api/v1` |
| Variable | `API_DOMAIN` | `api.<tên-miền>` |
| Variable | `MEDIA_ORIGINS` | `https://cdn.<tên-miền>`, có thể để trống |
| Variable | `DEPLOY_PATH` | `/opt/aikids` |
| Variable | `APP_ALIAS` | Chỉ cho staging, ví dụ `app-staging.<tên-miền>` |

Trong project Vercel, đặt thêm biến `VITE_API_BASE_URL` giống `API_BASE_URL` cho cả Production và Preview.

**Rollback**: chạy `infra/prod/deploy.sh <sha-trước-đó>` trên máy chủ. Mỗi lần deploy, script in ra SHA cũ. Migration phải tương thích ngược với bản trước (thêm cột cho phép null, không xoá cột ngay trong cùng một bản phát hành), để rollback không bao giờ cần khôi phục DB.

## 5. Sao lưu và khôi phục (PITR)

- **WAL archiving liên tục** (`archive_timeout=60`): khôi phục được tới bất kỳ thời điểm nào, mất tối đa khoảng 1 phút dữ liệu (RPO ≈ 1 phút).
- **Full backup Chủ nhật 02:00, differential các ngày khác** (`backup/backup.sh`). Giữ 4 bản full cùng toàn bộ WAL cần thiết, tức khoảng 4 tuần.
- **Mã hoá AES-256** trước khi gửi lên bucket sao lưu. Nén zstd.
- Sau mỗi lần sao lưu thành công, script gọi `BACKUP_HEARTBEAT_URL`. Nếu không có tín hiệu quá 26 giờ, uptime monitor sẽ cảnh báo.

**Khôi phục thử (diễn tập) mỗi tháng.** Cron chạy `backup/restore-drill.sh`. Script khôi phục vào một container tạm, không đụng tới DB đang chạy, rồi in số migration, số người dùng, số hồ sơ trẻ, số dòng audit log và thời điểm audit log cuối. Ghi kết quả vào sổ vận hành.

**Khôi phục thật sau sự cố**, ví dụ dữ liệu bị xoá nhầm lúc 09:20:

```bash
cd /opt/aikids/infra/prod
backup/restore-drill.sh "2026-12-20 09:15:00+07"        # 1. thử trước: kiểm tra số liệu ở thời điểm đó
docker compose stop backend worker beat                 # 2. dừng ứng dụng
docker compose exec -u postgres db pg_ctl stop -m fast  # 3. dừng PostgreSQL (container sẽ dừng theo)
docker compose run --rm --no-deps -u postgres --entrypoint bash db -c \
  'pgbackrest --stanza=aikids --delta --type=time --target="2026-12-20 09:15:00+07" --target-action=promote restore'
docker compose up -d                                    # 4. chạy lại, rồi kiểm tra /health/ready
backup/backup.sh full                                   # 5. tạo bản full mới trên dòng thời gian mới
```

### Kết quả diễn tập ngày 20/12/2026 (trên máy thử nghiệm)

Môi trường: PostgreSQL 16 và pgBackRest 2.50, cùng cấu hình mã hoá và nén như production. Kho sao lưu là thư mục cục bộ thay cho S3. API chạy bằng gunicorn với settings production, kết nối bằng role `aikids_app`.

| Bước | Kết quả |
|---|---|
| Khởi tạo role bằng `postgres/10-roles.sh`, migrate bằng `aikids_owner`, `apply_db_privileges` | Đạt |
| `aikids_app` thử `DELETE FROM audit_logs` và `DROP TABLE users` | Bị từ chối (đúng thiết kế) |
| Đăng ký 3 phụ huynh qua API → full backup → đăng ký thêm 2 → ghi lại mốc T1 → đăng ký thêm 1 → `TRUNCATE users CASCADE` (giả lập xoá nhầm) | 6 tài khoản được tạo, sau đó bảng bị xoá sạch |
| Khôi phục về T1 (`restore-check.sh "<T1>"`) | Có **5** người dùng (đúng số tại T1), 15 dòng audit log, đủ 43 migration. Mất 1 giây |
| Khôi phục bản mới nhất (không chỉ định thời điểm) | Có 0 người dùng, đúng trạng thái sau lệnh xoá. Chứng tỏ WAL được phát lại tới cuối |
| Khôi phục với passphrase sai | Thất bại, không đọc được kho. Chứng tỏ dữ liệu sao lưu đã được mã hoá |

Phần chưa chạy được ở đây: build image PostgreSQL và chạy đúng `docker compose` trên VPS, vì máy thử nghiệm bị chặn mạng tới kho gói Debian và PGDG. Lần diễn tập đầu tiên trên staging phải chạy `backup/restore-drill.sh` và ghi kết quả vào bảng trên.

## 6. Giám sát và cảnh báo

| Cần theo dõi | Cách làm | Ngưỡng cảnh báo |
|---|---|---|
| API sống và kết nối được DB, Redis | Uptime monitor gọi `https://api.<tên-miền>/health/ready` mỗi 1 phút | 2 lần lỗi liên tiếp |
| Ứng dụng web | Uptime monitor gọi `https://app.<tên-miền>/` | 2 lần lỗi liên tiếp |
| Chứng chỉ HTTPS | Uptime monitor kiểm tra SSL | Còn dưới 14 ngày (Caddy tự gia hạn trước 30 ngày) |
| Sao lưu | Heartbeat từ `backup.sh` | Không có tín hiệu quá 26 giờ |
| Lỗi ứng dụng | Sentry/GlitchTip, đặt `SENTRY_DSN` | Lỗi mới, hoặc trên 10 lỗi trong 5 phút |
| Ổ đĩa, RAM | Agent của nhà cung cấp VPS, hoặc Uptime Kuma | Ổ đĩa trên 80% |
| Log | `docker compose logs -f backend worker proxy`. Log ở dạng JSON, có `request_id`. Mỗi dịch vụ giữ tối đa 5 × 20 MB | |

Về quyền riêng tư:
- Báo cáo lỗi gửi đi **không** kèm nội dung request, cookie, header, email, IP hay biến cục bộ (`scrub_event`, có test). Query string bị cắt bỏ.
- Log của Caddy và gunicorn không ghi IP người dùng, cũng không ghi query string hay token.

Khi có cảnh báo, ghép `request_id` trong phản hồi lỗi (`error.request_id`) với log để tìm nguyên nhân.

## 7. Trước ngày ra mắt

Chạy trên production, sau khi đã nạp nội dung thật:

```bash
docker compose exec backend python manage.py golive_check
```

Lệnh trả về mã lỗi 1 nếu còn mục **KHÔNG ĐẠT**. Các mục được kiểm tra:
- DEBUG tắt; khoá bí mật đủ dài và khác nhau; HTTPS, HSTS và cookie bảo mật; CORS chỉ cho origin https.
- Đường dẫn Django admin không phải mặc định; SMTP có TLS; có object storage; khoá MFA hợp lệ; bắt buộc 2FA cho quản trị viên.
- DB: ứng dụng không kết nối bằng superuser; audit log chỉ được thêm, không sửa hay xoá được.
- Dữ liệu: **không còn dữ liệu demo** (`is_demo`) ở bất kỳ bảng nào; có ít nhất một quản trị viên và **mọi quản trị viên đã bật 2FA**; có bài học thật đã xuất bản.
- `manage.py check --deploy` không còn cảnh báo nào.

Danh sách việc cùng làm:
- [ ] `golive_check` đạt toàn bộ trên production.
- [ ] Diễn tập khôi phục trên staging đạt, đã ghi kết quả vào mục 5.
- [ ] Uptime monitor và heartbeat sao lưu đã gửi thử cảnh báo tới đúng người.
- [ ] Nội dung thật đã được duyệt theo quy trình hai người (người soạn khác người duyệt), media có ghi rõ nguồn và giấy phép.
- [ ] UAT theo tài liệu 15 đã xong, các lỗi nghiêm trọng đã sửa.
- [ ] Các việc pháp lý ở mục 8 đã được luật sư xác nhận.
- [ ] Chính sách quyền riêng tư và điều khoản có phiên bản cuối cùng; `LEGAL_*_VERSION` khớp phiên bản đó.
- [ ] Đã điền `DATA_CONTROLLER_*`, `DPO_*`, `DATA_PROCESSORS`, để trang Chính sách hiện đúng đơn vị chịu trách nhiệm và đầu mối liên hệ.
- [ ] Đã điền tên người phụ trách trong kế hoạch ứng phó sự cố (tài liệu 18) và diễn tập ít nhất một lần.
- [ ] Đã nộp, hoặc lên lịch nộp trong 60 ngày, hồ sơ đánh giá tác động (bản nháp: tài liệu 19).

## 8. Bảo vệ dữ liệu cá nhân: việc cần rà soát trước khi công khai

Từ 01/01/2026, khung pháp lý áp dụng là [Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15](https://thuvienphapluat.vn/van-ban/EN/Bo-may-hanh-chinh/Law-91-2025-QH15-Personal-Data-Protection/665440/tieng-anh.aspx) và [Nghị định 356/2025/NĐ-CP](https://thuvienphapluat.vn/van-ban/Quyen-dan-su/Nghi-dinh-356-2025-ND-CP-huong-dan-Luat-Bao-ve-du-lieu-ca-nhan-687428.aspx) hướng dẫn luật này. Nghị định 356 thay thế Nghị định 13/2023/NĐ-CP ([PwC Việt Nam, 01/2026](https://www.pwc.com/vn/vn/publications/legal-news-brief/20260128-new-rules-personal-data-protection.html)). Các điểm dưới đây đọc từ văn bản luật. **Đây không phải ý kiến pháp lý**: cần luật sư xác nhận trước khi ra mắt.

| Điều | Nội dung chính | AI Kids đang đáp ứng thế nào | Việc còn phải làm |
|---|---|---|---|
| Đ.24 khoản 2 | Dữ liệu của trẻ em do người đại diện theo pháp luật thực hiện quyền. Xử lý dữ liệu làm lộ đời sống riêng tư của trẻ từ đủ 7 tuổi cần cả trẻ và người đại diện đồng ý | Chỉ phụ huynh có tài khoản. Phụ huynh đồng ý trước khi trẻ học (bước "Đồng ý xử lý dữ liệu"). Hồ sơ trẻ tối thiểu: biệt danh, nhóm tuổi, avatar có sẵn. Không có ảnh, họ tên thật hay vị trí. Người dùng 3–6 tuổi | Luật sư xác nhận nội dung phiếu đồng ý và chính sách quyền riêng tư theo luật mới |
| Đ.21, Đ.22 | Lập hồ sơ đánh giá tác động xử lý dữ liệu cá nhân, gửi cơ quan chuyên trách **trong 60 ngày** kể từ ngày bắt đầu xử lý; cập nhật khi có thay đổi | Tài liệu 08 và 14 có sẵn phần lớn thông tin: loại dữ liệu, mục đích, biện pháp bảo vệ | Lập và nộp hồ sơ trong 60 ngày sau ngày ra mắt |
| Đ.20 | Chuyển dữ liệu cá nhân ra nước ngoài phải lập hồ sơ đánh giá tác động, gửi trong 60 ngày kể từ lần chuyển đầu tiên | API, DB, sao lưu và log đặt tại Việt Nam. Vercel chỉ phục vụ tệp tĩnh. Báo cáo lỗi đã lọc thông tin cá nhân | Chọn object storage, CDN, SMTP và GlitchTip đặt tại Việt Nam. Nếu dùng dịch vụ đặt ngoài Việt Nam (ví dụ Sentry cloud, SMTP quốc tế, vì email phụ huynh đi qua đó), phải lập hồ sơ theo Đ.20 |
| Đ.23 khoản 1 | Vi phạm dữ liệu cá nhân có thể gây hại phải thông báo cơ quan chuyên trách **trong 72 giờ** kể từ khi phát hiện | Có audit log, `request_id`, theo dõi lỗi, khôi phục được theo thời điểm | Viết quy trình ứng phó sự cố (ai phát hiện, ai quyết định, mẫu thông báo), gắn với cảnh báo ở mục 6 |
| Đ.33 khoản 2 | Bộ phận hoặc nhân sự bảo vệ dữ liệu cá nhân | Chưa có | Chỉ định người phụ trách, ghi tên vào chính sách quyền riêng tư |
| Đ.38 | Luật có hiệu lực từ 01/01/2026. Doanh nghiệp nhỏ và khởi nghiệp được chọn có thực hiện Đ.21, Đ.22 và Đ.33(2) hay không trong 5 năm, **trừ** khi xử lý dữ liệu nhạy cảm hoặc xử lý dữ liệu của số lượng lớn chủ thể | Dữ liệu trẻ em có thể bị xếp vào nhóm nhạy cảm, nên **không nên dựa vào miễn trừ này** | Luật sư xác nhận dữ liệu trẻ em có thuộc nhóm nhạy cảm theo Nghị định 356 hay không |

Các quyền của chủ thể dữ liệu đã có trong sản phẩm:
- Xem dữ liệu, xuất dữ liệu (JSON), xoá hồ sơ trẻ (có 30 ngày ân hạn), xoá tài khoản.
- Rút lại đồng ý; bật hoặc tắt phân tích AI cho từng trẻ.
- Thu hồi quyền của giáo viên ngay lập tức.

Quản trị viên xử lý yêu cầu dữ liệu ở trang **Yêu cầu dữ liệu**, sắp theo hạn xử lý.
