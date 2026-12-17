# 08. Thiết kế Database PostgreSQL

## 8.1. Quyết định chung

| Chủ đề | Quyết định | Lý do |
|---|---|---|
| Phiên bản | PostgreSQL 17 trở lên (khuyến nghị bản ổn định mới nhất khi bắt đầu Giai đoạn 2) | Hỗ trợ dài hạn, JSONB, partitioning tốt |
| Khóa chính | `UUID` (sinh phía ứng dụng, UUIDv7 để có thứ tự thời gian) cho mọi thực thể xuất hiện trên URL; `BIGINT GENERATED ALWAYS AS IDENTITY` cho bảng ghi nhiều, không lộ ra ngoài trực tiếp (`learning_results`, `skill_progress`, `audit_logs`) | UUID khó đoán, giảm rủi ro dò ID (IDOR là lớp phòng thủ chính, UUID là lớp phụ). UUIDv7 giữ index B-tree gọn |
| Email | Kiểu `citext` + `UNIQUE` | Không phân biệt hoa thường, tránh trùng tài khoản |
| Enum | `VARCHAR` + `CHECK` (Django `TextChoices`) thay vì `ENUM` của PostgreSQL | Dễ thêm giá trị bằng migration, không khóa bảng |
| Thời gian | `TIMESTAMPTZ`, lưu UTC, hiển thị theo múi giờ người dùng (mặc định Asia/Ho_Chi_Minh) | Chuẩn hóa |
| Xóa | Xóa mềm (`deleted_at`) cho `users`, `child_profiles`; xóa cứng sau 30 ngày bằng job | Cho phép hoàn tác, vẫn tuân thủ quyền xóa |
| Đa ngôn ngữ | Trường chính lưu tiếng Việt + cột `translations JSONB` dạng `{"en": {"title": "...", "description": "..."}}` | Đơn giản, không nhân đôi bảng; đủ cho vài ngôn ngữ. Nếu sau này cần quy trình dịch phức tạp có thể tách bảng |
| Cấu hình hoạt động | `lesson_contents.config`, `game_levels.config` là JSONB, **được validate bằng JSON Schema theo `interaction_type` ở tầng Service** | Thêm bộ câu hỏi mới không cần migration; vẫn đảm bảo cấu trúc |
| Dữ liệu demo | Cột `is_demo` trên bảng nội dung và `child_profiles`; lệnh seed demo từ chối chạy khi `ENVIRONMENT=production` | Đáp ứng yêu cầu phân biệt dữ liệu demo |
| Tên bảng | Đặt rõ bằng `Meta.db_table` trùng tên trong tài liệu | Dễ đối chiếu, viết báo cáo SQL |

## 8.2. Đặc tả bảng

Ký hiệu: **NN** = NOT NULL, **UQ** = UNIQUE, **IX** = index. Các cột `created_at`, `updated_at` (NN, mặc định `now()`) có ở mọi bảng trừ khi ghi chú khác, không lặp lại bên dưới.

### Nhóm A – Tài khoản & quyền riêng tư (app `accounts`)

**1. users**
| Cột | Kiểu | Ràng buộc |
|---|---|---|
| id | uuid | PK |
| email | citext | NN, UQ |
| password | varchar(128) | NN (hash Argon2id) |
| role | varchar(16) | NN, CHECK in ('parent','teacher','admin') |
| full_name | varchar(100) | NN |
| phone | varchar(20) | NULL |
| locale | varchar(10) | NN, mặc định 'vi' |
| parent_pin_hash | varchar(128) | NULL; CHECK (role='parent' OR parent_pin_hash IS NULL) |
| pin_failed_count / pin_locked_until | smallint / timestamptz | mặc định 0 / NULL |
| is_email_verified, is_active, is_staff | boolean | NN |
| last_login, deleted_at | timestamptz | NULL |

IX: `(role, is_active)`; partial IX `WHERE deleted_at IS NULL`.

**2. teacher_profiles** – PK = FK `user_id → users.id ON DELETE CASCADE`; `school_name` NN; `province`; `verification_status` CHECK ('pending','verified','rejected'); `verified_by → users.id ON DELETE SET NULL`. IX: `verification_status`.

**3. auth_sessions** – `user_id → users ON DELETE CASCADE`; `refresh_jti` UQ; `ip_hash` (SHA-256 + salt, không lưu IP thô quá 30 ngày); `expires_at` NN; `revoked_at`. IX: `(user_id, revoked_at)`.

**4. parent_consents**
| Cột | Kiểu | Ràng buộc |
|---|---|---|
| parent_id | uuid | FK users, NN, ON DELETE CASCADE |
| child_id | uuid | FK child_profiles, NULL, ON DELETE CASCADE |
| consent_type | varchar(40) | NN, CHECK in ('terms','privacy_policy','child_data_processing','ai_analysis','teacher_sharing','marketing_email') |
| policy_version | varchar(20) | NN |
| status | varchar(12) | CHECK in ('granted','withdrawn') |
| granted_at | timestamptz | NN |
| withdrawn_at | timestamptz | CHECK (status='granted' OR withdrawn_at IS NOT NULL) |

Bảng **chỉ thêm**: đổi phiên bản chính sách = bản ghi mới. Partial UQ: `(parent_id, COALESCE(child_id, '00000000-...'), consent_type) WHERE status='granted'` – mỗi loại chỉ có một đồng ý hiệu lực.

**5. data_requests** – `requested_by → users ON DELETE SET NULL`; `child_id → child_profiles ON DELETE SET NULL`; `request_type` CHECK ('export','delete'); `status` CHECK ('pending','processing','completed','cancelled','failed'); `due_at` NN (mặc định +72 giờ cho export, +30 ngày cho delete); `result_file_key` (file xuất mã hóa, link tải hết hạn 7 ngày). IX: `(status, due_at)`.

### Nhóm B – Hồ sơ trẻ (app `children`)

**6. child_profiles**
| Cột | Kiểu | Ràng buộc |
|---|---|---|
| id | uuid | PK |
| parent_id | uuid | FK users NN, ON DELETE CASCADE |
| display_name | varchar(30) | NN, CHECK length ≥ 1 |
| birth_month | date | NULL; CHECK (EXTRACT(day FROM birth_month)=1) |
| age_group | varchar(5) | NN, CHECK in ('3-4','4-5','5-6') |
| age_group_overridden | boolean | NN |
| avatar_key | varchar(40) | NN (mã avatar có sẵn) |
| daily_minutes_limit | smallint | NULL, CHECK between 5 and 120 |
| allow_adjacent_age | boolean | NN mặc định false |
| status | varchar(10) | CHECK in ('active','paused','deleted') |
| is_demo | boolean | NN |
| deleted_at | timestamptz | NULL |

IX: `(parent_id) WHERE deleted_at IS NULL`. Giới hạn 6 hồ sơ/phụ huynh kiểm tra ở Service (kèm `SELECT ... FOR UPDATE` trên dòng phụ huynh để tránh race).

**7. child_learning_goals** – PK `(child_id, category_id)`; FK `child_id ON DELETE CASCADE`, `category_id ON DELETE CASCADE`; `priority` smallint 1–6.

### Nhóm C – Nội dung (apps `learning`, `games`, `emotions`)

**8. learning_categories** – `code` UQ; `sort_order`; `is_active`. Dữ liệu khởi tạo: 6 lĩnh vực (là dữ liệu danh mục thật, không phải demo).

**9. skills** – `category_id → learning_categories ON DELETE RESTRICT`; `code` UQ; `min_age_months`, `max_age_months` CHECK `36 ≤ min ≤ max ≤ 84`; `is_assessable` (false với kỹ năng cảm xúc → AI không đánh giá). IX: `category_id`.

**10. media_assets** – `kind` CHECK ('image','audio'); `storage_key` UQ; `checksum_sha256` UQ (chống tải trùng); `mime_type` CHECK in danh sách cho phép (image/webp, image/png, image/svg+xml đã làm sạch, audio/mpeg, audio/ogg); `size_bytes` CHECK ≤ 5 MB ảnh / 2 MB âm thanh (kiểm tra ở Service, CHECK tổng ≤ 5 MB ở DB).

**11. lessons**
- FK: `skill_id ON DELETE RESTRICT`; `instruction_audio_id`, `cover_image_id → media_assets ON DELETE RESTRICT` (không cho xóa media đang dùng); `created_by`, `reviewed_by → users ON DELETE SET NULL`.
- CHECK: `difficulty BETWEEN 1 AND 3`; `min_age_months ≤ max_age_months`; `status IN ('draft','in_review','published','archived')`; `status <> 'published' OR published_at IS NOT NULL`.
- UQ: `slug`.
- IX: `(status, skill_id)`, `(status, min_age_months, max_age_months)`.

**12. lesson_contents** – `lesson_id ON DELETE CASCADE`; UQ `(lesson_id, position)`; `interaction_type` CHECK in ('choose_correct','drag_match','counting','sorting','memory_flip','spot_difference','jigsaw','listen_choose'); `skill_id` NULL; `config` NN.

**13. games** – tương tự `lessons`; `game_type` CHECK in ('jigsaw','find_correct','counting','color_recognition','shape_recognition','letter_picture_match','spot_difference','memory','sorting','emotion_recognition'). UQ `slug`.

**14. game_levels** – `game_id ON DELETE CASCADE`; UQ `(game_id, level_number)`; `level_number ≥ 1`; `items_count` CHECK 1–30.

**15. emotions** – `code` UQ CHECK in 6 giá trị; `image_id`, `audio_id → media_assets`.

**16. emotion_activities** – PK = FK `lesson_id → lessons ON DELETE CASCADE`; `emotion_id → emotions ON DELETE RESTRICT`; `activity_kind` CHECK ('story','situation','recognition','behavior_tip'). Service đảm bảo lesson thuộc kỹ năng của lĩnh vực `emotions`.

**17. home_activities** – `skill_id ON DELETE RESTRICT`; `steps` JSONB mảng chuỗi; `materials` JSONB; `safety_note` NN (bắt buộc có lưu ý an toàn, ví dụ vật nhỏ dễ nuốt); `status` như lessons. IX: `(status, skill_id)`.

### Nhóm D – Lớp học (apps `teachers`, `classrooms`)

**18. classrooms** – `teacher_id → users ON DELETE CASCADE`; `join_code` UQ (8 ký tự, bỏ ký tự dễ nhầm như 0/O, 1/I); `status` CHECK ('active','archived'). IX: `teacher_id`.

**19. classroom_invitations** – `classroom_id ON DELETE CASCADE`; `token_hash` UQ (chỉ lưu hash của token trong link); `status` CHECK; `expires_at` NN (+14 ngày). Partial UQ `(classroom_id, parent_email) WHERE status='pending'`. Rate limit: 50 lời mời/giáo viên/ngày.

**20. teacher_child_permissions**
| Cột | Ràng buộc |
|---|---|
| teacher_id | FK users NN ON DELETE CASCADE |
| child_id | FK child_profiles NN ON DELETE CASCADE |
| granted_by | FK users NN (phụ huynh sở hữu trẻ – kiểm tra ở Service) |
| can_view_progress / can_view_details / can_assign | boolean NN |
| status | CHECK ('approved','revoked') |
| revoked_at | CHECK (status='approved' OR revoked_at IS NOT NULL) |

Partial UQ `(teacher_id, child_id) WHERE status='approved'`. IX: `(child_id, status)`, `(teacher_id, status)`. Lịch sử cấp/thu hồi được giữ (không xóa bản ghi revoked).

**21. classroom_members** – `classroom_id ON DELETE CASCADE`; `child_id ON DELETE CASCADE`; `permission_id → teacher_child_permissions ON DELETE CASCADE`; Partial UQ `(classroom_id, child_id) WHERE status='active'`. Service + trigger kiểm tra `permission.teacher_id = classroom.teacher_id` và `permission.child_id = child_id`.

**22. assignments** – `classroom_id ON DELETE CASCADE`; `assigned_by → users ON DELETE SET NULL`; `lesson_id`, `game_id → ON DELETE RESTRICT`; CHECK `num_nonnulls(lesson_id, game_id) = 1`; CHECK `due_date IS NULL OR due_date ≥ available_from`.

**23. assignment_targets** – PK `(assignment_id, child_id)`; cả hai FK ON DELETE CASCADE.

### Nhóm E – Học tập & tiến độ (app `progress`)

**24. game_sessions** – `child_id ON DELETE CASCADE`; `game_id`, `level_id ON DELETE RESTRICT`; `status` CHECK ('in_progress','completed','abandoned'); IX `(child_id, started_at DESC)`. Job dọn: phiên `in_progress` quá 2 giờ → `abandoned`.

**25. learning_results** (bảng lớn nhất)
| Cột | Ràng buộc |
|---|---|
| id | bigint identity PK |
| client_attempt_id | uuid NN UQ (chống gửi trùng khi thử lại mạng) |
| child_id | FK NN ON DELETE CASCADE |
| lesson_id / game_id | FK ON DELETE RESTRICT; CHECK `num_nonnulls(lesson_id, game_id) = 1` |
| game_session_id | FK UQ NULL (1-1) |
| assignment_id | FK ON DELETE SET NULL |
| status | CHECK ('completed','abandoned') |
| total_items, correct_items, total_tries, hints_used | smallint NN, CHECK `0 ≤ correct_items ≤ total_items`, `total_tries ≥ correct_items` |
| duration_ms | integer NN CHECK `0 ≤ duration_ms ≤ 3 600 000` |
| item_details | JSONB NN – mảng `{content_id, skill_id, correct, tries, hint_used, ms}` |
| started_at, completed_at | CHECK `completed_at ≥ started_at` |

IX: `(child_id, completed_at DESC)`, `(child_id, lesson_id)`, `(child_id, game_id)`, `(assignment_id) WHERE assignment_id IS NOT NULL`. Bảng **chỉ thêm** (không UPDATE). Khi vượt ~50 triệu dòng: partition theo tháng `completed_at`.

> Vì sao giữ `item_details` dạng JSONB thay vì bảng `attempt_items`? Ở MVP mỗi lượt 5–10 câu; AI tổng hợp theo kỹ năng ngay khi ghi vào `skill_progress`, nên không cần truy vấn từng câu bằng SQL. Nếu sau này cần phân tích sâu từng câu, tách bảng sẽ là thay đổi có giải thích.

**26. skill_progress** – UQ `(child_id, skill_id)`; `child_id ON DELETE CASCADE`; `skill_id ON DELETE CASCADE`; `recent_accuracy NUMERIC(5,4)` CHECK 0–1; `level` CHECK ('insufficient','exploring','progressing','mastered'). Cập nhật bằng `INSERT ... ON CONFLICT DO UPDATE` trong cùng giao dịch với `learning_results`. Có lệnh `recompute_skill_progress` để tính lại từ dữ liệu gốc.

### Nhóm F – AI (app `recommendations`)

**27. ai_recommendations** – `child_id ON DELETE CASCADE`; các FK mục tiêu `ON DELETE SET NULL`; CHECK `num_nonnulls(lesson_id, game_id, home_activity_id) <= 1`; CHECK theo `rec_type` (ví dụ `rec_type='lesson'` ⇒ `lesson_id IS NOT NULL`); `data_sufficiency` CHECK ('low','medium','high'); `evidence` JSONB NN (số lượt, số câu, khoảng thời gian, tỷ lệ – không chứa tên trẻ). IX: `(child_id, audience, status, created_at DESC)`, `(status, expires_at)`.

**28. ai_explanation_templates** – UQ `(reason_code, audience, locale, version)`; `status` CHECK ('draft','approved','retired'); chỉ template `approved` được dùng.

**29. ai_rule_settings** – UQ `(key, version)`; partial UQ `(key) WHERE is_active`. Ví dụ key: `min_attempts`, `min_items`, `window_days`, `mastery_threshold`, `banned_terms`.

### Nhóm G – Hệ thống (apps `notifications`, `core`)

**30. notifications** – `recipient_id ON DELETE CASCADE`; IX `(recipient_id, read_at, created_at DESC)`; job xóa thông báo đã đọc sau 90 ngày.

**31. audit_logs** – Không FK cứng tới `child_id` để log còn lại sau khi xóa trẻ (khi xóa vĩnh viễn: ẩn danh hóa `metadata`). `actor_id → users ON DELETE SET NULL`. IX: `(actor_id, created_at DESC)`, `(target_type, target_id)`, `(child_id, created_at DESC)`, BRIN `(created_at)`. Partition theo tháng; lưu 12 tháng (cần xác nhận). Quyền DB: user ứng dụng chỉ có `INSERT, SELECT` trên bảng này (không `UPDATE/DELETE`), job lưu trữ dùng role riêng.

## 8.3. Các hành động cần ghi audit log
`auth.login`, `auth.login_failed`, `auth.password_reset`, `auth.password_change`, `child.create|update|delete|restore`, `consent.grant|withdraw`, `teacher_permission.grant|revoke`, `teacher.view_child`, `admin.view_child` (kèm lý do), `admin.user_lock|unlock`, `content.publish|archive`, `ai_settings.update`, `data_request.create|complete`, `child_session.start|end`.

## 8.4. Toàn vẹn dữ liệu – kiểm tra ở 3 tầng
1. **DB**: PK, FK với `ON DELETE` rõ ràng, UNIQUE/partial UNIQUE, CHECK.
2. **Service (Django)**: quy tắc liên bảng (trẻ thuộc phụ huynh, member khớp permission, config đúng JSON Schema), chạy trong `transaction.atomic()`.
3. **Kiểm thử**: test cho từng ràng buộc và lệnh `manage.py check_integrity` chạy hằng tuần (ví dụ tìm `classroom_members` active có permission đã revoked → phải bằng 0).

## 8.5. Sao lưu & phục hồi
| Thành phần | Chiến lược |
|---|---|
| Base backup | `pg_basebackup`/công cụ của nhà cung cấp hằng ngày, giữ 7 bản ngày + 4 bản tuần + 3 bản tháng |
| WAL archiving | Liên tục lên Object Storage (pgBackRest hoặc WAL-G), cho phép PITR, RPO ≤ 15 phút |
| Logical dump | `pg_dump` hằng tuần để kiểm tra khả năng đọc độc lập |
| Mã hóa | Backup mã hóa (AES-256) trước khi tải lên; khóa lưu tách biệt |
| Vị trí | Bucket khác vùng/nhà cung cấp với DB chính (cùng lãnh thổ VN nếu chọn lưu trữ tại VN) |
| Diễn tập | Hằng quý khôi phục vào môi trường staging, đo RTO, ghi biên bản |
| Media | Bật versioning trên bucket; xóa media chỉ sau 30 ngày |
| Xóa dữ liệu & backup | Dữ liệu đã xóa sẽ biến mất khỏi backup khi backup cũ hết hạn (tối đa 90 ngày); nêu rõ trong Chính sách quyền riêng tư |
