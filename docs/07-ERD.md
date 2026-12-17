# 07. ERD chi tiết

## 7.1. Thay đổi so với danh sách 20 bảng dự kiến

Giữ nguyên toàn bộ 20 bảng gốc và **bổ sung 11 bảng**, mỗi bảng có lý do riêng, không trùng chức năng:

| Bảng bổ sung | Lý do |
|---|---|
| `auth_sessions` | Đáp ứng "Quản lý phiên đăng nhập": liệt kê thiết bị, thu hồi từng phiên. Liên kết với `jti` của refresh token |
| `child_learning_goals` | Mục tiêu học tập là danh sách lĩnh vực (N-N giữa trẻ và lĩnh vực). Dùng bảng nối để có FK, tránh lưu mảng tự do |
| `skills` | `skill_progress` và AI cần đơn vị kỹ năng nhỏ hơn lĩnh vực (ví dụ "Đếm 1–5" thuộc "Toán"). Admin yêu cầu "Quản lý danh mục kỹ năng" |
| `media_assets` | Admin yêu cầu quản lý ảnh/âm thanh tập trung; tái sử dụng một file ở nhiều bài; kiểm soát định dạng, dung lượng, bản quyền |
| `game_levels` | Trò chơi "có nhiều cấp độ"; kết quả cần biết cấp độ nào |
| `classroom_invitations` | Lời mời qua email tồn tại **trước** khi phụ huynh chọn trẻ, nên không thể là bản ghi quyền (chưa có child_id) |
| `assignments` | "Giao bài học" cần lưu bài, lớp, hạn, người giao |
| `assignment_targets` | Giao bài cho một số trẻ trong lớp (N-N assignment–child); không có bản ghi = giao cả lớp |
| `ai_explanation_templates` | Nguyên tắc "nội dung hướng dẫn phải được kiểm duyệt": mẫu câu giải thích do Admin quản lý, có phiên bản |
| `ai_rule_settings` | Ngưỡng dữ liệu, trọng số, danh sách từ cấm có phiên bản, thay đổi không cần deploy |
| `data_requests` | Theo dõi yêu cầu xuất/xóa dữ liệu (trạng thái, hạn xử lý, file kết quả) – nghĩa vụ pháp lý |

**Không thêm bảng nào cho:** đặt lại mật khẩu (dùng token không trạng thái của Django), blacklist JWT (dùng bảng có sẵn của `djangorestframework-simplejwt`), quyền nội bộ Admin (dùng `auth_group`/`auth_permission` của Django).

## 7.2. Làm rõ các cặp bảng dễ bị coi là trùng

| Cặp | Phân biệt |
|---|---|
| `teacher_child_permissions` vs `classroom_members` | *Permission* = phụ huynh cho phép **giáo viên nào** xem **gì** của trẻ (đồng ý, phạm vi, thu hồi). *Member* = trẻ thuộc **lớp nào** của giáo viên đó (tổ chức danh sách). Một quyền có thể dùng cho nhiều lớp của cùng giáo viên. Member bắt buộc trỏ tới một permission đang `approved` |
| `game_sessions` vs `learning_results` | *Game session* = trạng thái phiên chơi (bắt đầu, cấp độ, đang chơi/bỏ dở). *Learning result* = kết quả chuẩn hóa của **mọi** lượt (bài học hoặc trò chơi), là nguồn dữ liệu duy nhất cho tiến độ và AI. Quan hệ 1-1 tùy chọn |
| `lessons` vs `emotion_activities` | Hoạt động cảm xúc **là** một bài học thuộc lĩnh vực "Cảm xúc"; `emotion_activities` là bảng mở rộng 1-1 của `lessons` lưu thông tin riêng (cảm xúc, loại truyện/tình huống, gợi ý ứng xử). Nhờ đó dùng chung trình chạy bài học và bảng kết quả |
| `learning_categories` vs `skills` | Lĩnh vực (6 nhóm lớn, hiển thị cho trẻ) vs kỹ năng (đơn vị đo, ~40–60 mục) |
| `skill_progress` vs `learning_results` | `skill_progress` là bảng tổng hợp (cache) tính lại được từ `learning_results`; tồn tại để dashboard và AI đọc nhanh |

## 7.3. Sơ đồ ERD (Mermaid)

### 7.3.1. Tài khoản, hồ sơ trẻ, quyền riêng tư

```mermaid
erDiagram
    users ||--o| teacher_profiles : "1-1 nếu là giáo viên"
    users ||--o{ auth_sessions : "có"
    users ||--o{ parent_consents : "cấp"
    users ||--o{ child_profiles : "sở hữu (parent)"
    users ||--o{ data_requests : "yêu cầu"
    users ||--o{ notifications : "nhận"
    users ||--o{ audit_logs : "thực hiện"
    child_profiles ||--o{ child_learning_goals : "có"
    learning_categories ||--o{ child_learning_goals : "được chọn"
    child_profiles ||--o{ parent_consents : "áp dụng cho"
    child_profiles ||--o{ data_requests : "liên quan"

    users {
        uuid id PK
        citext email UK
        varchar password "Argon2 hash"
        varchar role "parent|teacher|admin"
        varchar full_name
        varchar phone "tùy chọn"
        varchar locale "vi mặc định"
        varchar parent_pin_hash "chỉ parent"
        boolean is_email_verified
        boolean is_active
        timestamptz last_login
        timestamptz deleted_at "xóa mềm"
        timestamptz created_at
        timestamptz updated_at
    }
    teacher_profiles {
        uuid user_id PK, FK
        varchar school_name
        varchar province
        varchar verification_status "pending|verified|rejected"
        uuid verified_by FK
        timestamptz verified_at
    }
    auth_sessions {
        uuid id PK
        uuid user_id FK
        varchar refresh_jti UK
        varchar user_agent
        varchar ip_hash
        timestamptz last_used_at
        timestamptz expires_at
        timestamptz revoked_at
    }
    parent_consents {
        uuid id PK
        uuid parent_id FK
        uuid child_id FK "null = cấp tài khoản"
        varchar consent_type
        varchar policy_version
        varchar status "granted|withdrawn"
        timestamptz granted_at
        timestamptz withdrawn_at
        varchar ip_hash
    }
    child_profiles {
        uuid id PK
        uuid parent_id FK
        varchar display_name
        date birth_month "ngày = 01"
        varchar age_group "3-4|4-5|5-6"
        boolean age_group_overridden
        varchar avatar_key
        smallint daily_minutes_limit
        boolean allow_adjacent_age
        varchar status "active|paused|deleted"
        varchar connect_code UK "tùy chọn"
        boolean is_demo
        timestamptz deleted_at
        timestamptz created_at
        timestamptz updated_at
    }
    child_learning_goals {
        uuid child_id PK, FK
        uuid category_id PK, FK
        smallint priority
    }
    data_requests {
        uuid id PK
        uuid requested_by FK
        uuid child_id FK "null = toàn tài khoản"
        varchar request_type "export|delete"
        varchar status
        varchar result_file_key
        timestamptz due_at
        timestamptz completed_at
    }
```

### 7.3.2. Nội dung học tập

```mermaid
erDiagram
    learning_categories ||--o{ skills : "gồm"
    skills ||--o{ lessons : "kỹ năng chính"
    lessons ||--o{ lesson_contents : "gồm hoạt động"
    skills ||--o{ lesson_contents : "kỹ năng riêng (tùy chọn)"
    skills ||--o{ games : "kỹ năng chính"
    games ||--o{ game_levels : "có cấp độ"
    lessons ||--o| emotion_activities : "mở rộng 1-1"
    emotions ||--o{ emotion_activities : "chủ đề"
    skills ||--o{ home_activities : "luyện"
    media_assets ||--o{ lessons : "ảnh bìa / âm thanh"
    media_assets ||--o{ games : "ảnh bìa"
    media_assets ||--o{ emotions : "minh họa"
    media_assets ||--o{ home_activities : "minh họa"

    learning_categories {
        uuid id PK
        varchar code UK "letters|math|colors_shapes|world|thinking|emotions"
        varchar name
        text description
        varchar icon_key
        varchar color_token
        smallint sort_order
        boolean is_active
        jsonb translations
    }
    skills {
        uuid id PK
        uuid category_id FK
        varchar code UK
        varchar name
        text description
        smallint min_age_months
        smallint max_age_months
        boolean is_assessable "false cho cảm xúc"
        jsonb translations
    }
    media_assets {
        uuid id PK
        varchar kind "image|audio"
        varchar storage_key UK
        varchar mime_type
        integer size_bytes
        integer duration_ms
        varchar alt_text
        varchar license_note
        varchar checksum_sha256 UK
        uuid uploaded_by FK
        timestamptz created_at
    }
    lessons {
        uuid id PK
        uuid skill_id FK
        varchar slug UK
        varchar title
        text description
        text instruction_text
        uuid instruction_audio_id FK
        uuid cover_image_id FK
        smallint min_age_months
        smallint max_age_months
        smallint difficulty "1-3"
        varchar status "draft|in_review|published|archived"
        integer version
        uuid created_by FK
        uuid reviewed_by FK
        timestamptz published_at
        jsonb translations
        boolean is_demo
    }
    lesson_contents {
        uuid id PK
        uuid lesson_id FK
        smallint position
        varchar interaction_type
        uuid skill_id FK "null = theo lesson"
        varchar prompt_text
        uuid prompt_audio_id FK
        jsonb config "đáp án, lựa chọn, media ids"
        jsonb translations
    }
    games {
        uuid id PK
        uuid skill_id FK
        varchar game_type "jigsaw|find_correct|counting|..."
        varchar slug UK
        varchar title
        text description
        text instruction_text
        uuid instruction_audio_id FK
        uuid cover_image_id FK
        smallint min_age_months
        smallint max_age_months
        varchar status
        jsonb translations
        boolean is_demo
    }
    game_levels {
        uuid id PK
        uuid game_id FK
        smallint level_number
        smallint difficulty
        jsonb config
        smallint items_count
    }
    emotions {
        uuid id PK
        varchar code UK "happy|sad|angry|scared|surprised|worried"
        varchar name
        text description
        uuid image_id FK
        uuid audio_id FK
        jsonb translations
    }
    emotion_activities {
        uuid lesson_id PK, FK
        uuid emotion_id FK
        varchar activity_kind "story|situation|recognition|behavior_tip"
        text positive_behavior_tip
    }
    home_activities {
        uuid id PK
        uuid skill_id FK
        varchar title
        text description
        jsonb steps
        jsonb materials
        text safety_note
        smallint duration_minutes
        smallint min_age_months
        smallint max_age_months
        uuid image_id FK
        varchar status
        jsonb translations
    }
```

### 7.3.3. Lớp học, học tập, tiến độ, AI

```mermaid
erDiagram
    users ||--o{ classrooms : "giáo viên tạo"
    classrooms ||--o{ classroom_invitations : "gửi"
    users ||--o{ teacher_child_permissions : "giáo viên được cấp"
    child_profiles ||--o{ teacher_child_permissions : "được chia sẻ"
    teacher_child_permissions ||--o{ classroom_members : "cho phép"
    classrooms ||--o{ classroom_members : "gồm"
    child_profiles ||--o{ classroom_members : "thuộc"
    classrooms ||--o{ assignments : "giao"
    assignments ||--o{ assignment_targets : "cho trẻ cụ thể"
    child_profiles ||--o{ assignment_targets : "nhận"
    child_profiles ||--o{ game_sessions : "chơi"
    games ||--o{ game_sessions : "được chơi"
    game_levels ||--o{ game_sessions : "ở cấp"
    child_profiles ||--o{ learning_results : "đạt"
    lessons ||--o{ learning_results : "của bài"
    games ||--o{ learning_results : "của trò chơi"
    game_sessions ||--o| learning_results : "1-1"
    assignments ||--o{ learning_results : "theo bài giao"
    child_profiles ||--o{ skill_progress : "có"
    skills ||--o{ skill_progress : "đo"
    child_profiles ||--o{ ai_recommendations : "nhận"
    lessons ||--o{ ai_recommendations : "đề xuất"
    games ||--o{ ai_recommendations : "đề xuất"
    home_activities ||--o{ ai_recommendations : "đề xuất"
    skills ||--o{ ai_recommendations : "về kỹ năng"
    ai_explanation_templates ||--o{ ai_recommendations : "dùng mẫu"

    classrooms {
        uuid id PK
        uuid teacher_id FK
        varchar name
        varchar school_year
        varchar age_group
        varchar join_code UK
        boolean join_code_enabled
        varchar status "active|archived"
        timestamptz created_at
    }
    classroom_invitations {
        uuid id PK
        uuid classroom_id FK
        citext parent_email
        varchar child_hint "tên gọi ở lớp, tùy chọn"
        varchar token_hash UK
        varchar status "pending|accepted|rejected|expired|cancelled"
        timestamptz expires_at
        timestamptz responded_at
    }
    teacher_child_permissions {
        uuid id PK
        uuid teacher_id FK
        uuid child_id FK
        uuid granted_by FK "parent"
        boolean can_view_progress
        boolean can_view_details
        boolean can_assign
        varchar status "approved|revoked"
        timestamptz granted_at
        timestamptz revoked_at
        varchar revoke_reason
    }
    classroom_members {
        uuid id PK
        uuid classroom_id FK
        uuid child_id FK
        uuid permission_id FK
        varchar display_name_in_class
        varchar status "active|removed"
        timestamptz joined_at
        timestamptz removed_at
    }
    assignments {
        uuid id PK
        uuid classroom_id FK
        uuid assigned_by FK
        uuid lesson_id FK
        uuid game_id FK
        varchar note
        date available_from
        date due_date
        varchar status "active|closed"
    }
    assignment_targets {
        uuid assignment_id PK, FK
        uuid child_id PK, FK
    }
    game_sessions {
        uuid id PK
        uuid child_id FK
        uuid game_id FK
        uuid level_id FK
        varchar status "in_progress|completed|abandoned"
        timestamptz started_at
        timestamptz ended_at
        jsonb client_meta
    }
    learning_results {
        bigint id PK
        uuid client_attempt_id UK
        uuid child_id FK
        uuid lesson_id FK
        uuid game_id FK
        uuid game_session_id FK, UK
        uuid assignment_id FK
        varchar status "completed|abandoned"
        smallint total_items
        smallint correct_items
        smallint total_tries
        smallint hints_used
        integer duration_ms
        jsonb item_details
        timestamptz started_at
        timestamptz completed_at
        timestamptz created_at
    }
    skill_progress {
        bigint id PK
        uuid child_id FK
        uuid skill_id FK
        integer attempts_count
        integer items_total
        integer items_correct
        numeric recent_accuracy
        varchar level "insufficient|exploring|progressing|mastered"
        timestamptz last_practiced_at
        timestamptz updated_at
    }
    ai_recommendations {
        uuid id PK
        uuid child_id FK
        varchar audience "child|parent"
        varchar rec_type "lesson|game|home_activity|skill_focus"
        uuid lesson_id FK
        uuid game_id FK
        uuid home_activity_id FK
        uuid skill_id FK
        varchar reason_code
        text explanation
        varchar explanation_source "template|llm|fallback"
        uuid template_id FK
        varchar data_sufficiency "low|medium|high"
        numeric priority_score
        jsonb evidence
        varchar rules_version
        varchar status "active|dismissed|done|superseded|expired"
        timestamptz created_at
        timestamptz expires_at
    }
    ai_explanation_templates {
        uuid id PK
        varchar reason_code
        varchar audience
        varchar locale
        text template_text
        integer version
        varchar status
        uuid approved_by FK
    }
```

### 7.3.4. Bảng hệ thống

```mermaid
erDiagram
    users ||--o{ notifications : "nhận"
    users ||--o{ audit_logs : "actor"
    users ||--o{ ai_rule_settings : "cập nhật"
    notifications {
        uuid id PK
        uuid recipient_id FK
        varchar kind
        varchar title
        text body
        jsonb payload "id liên quan, không chứa dữ liệu nhạy cảm"
        timestamptz read_at
        timestamptz created_at
    }
    audit_logs {
        bigint id PK
        uuid actor_id FK "null = hệ thống"
        varchar actor_role
        varchar action
        varchar target_type
        varchar target_id
        uuid child_id "không FK để giữ log khi xóa"
        varchar ip_hash
        varchar user_agent
        varchar request_id
        jsonb metadata
        timestamptz created_at
    }
    ai_rule_settings {
        uuid id PK
        varchar key
        jsonb value
        integer version
        boolean is_active
        uuid updated_by FK
        timestamptz created_at
    }
```

## 7.4. Tổng hợp quan hệ

| Loại | Quan hệ |
|---|---|
| **1-1** | users – teacher_profiles; lessons – emotion_activities; game_sessions – learning_results (tùy chọn) |
| **1-N** | users(parent) – child_profiles; users – auth_sessions / parent_consents / notifications / audit_logs / data_requests; learning_categories – skills; skills – lessons / games / home_activities; lessons – lesson_contents; games – game_levels; users(teacher) – classrooms; classrooms – classroom_invitations / assignments; child_profiles – game_sessions / learning_results / skill_progress / ai_recommendations; emotions – emotion_activities |
| **N-N** (qua bảng nối) | child_profiles ↔ learning_categories (child_learning_goals); users(teacher) ↔ child_profiles (teacher_child_permissions); classrooms ↔ child_profiles (classroom_members); assignments ↔ child_profiles (assignment_targets); child_profiles ↔ skills (skill_progress, kèm số liệu) |

Tổng: **31 bảng nghiệp vụ** (20 gốc + 11 bổ sung), cộng các bảng của Django/thư viện (`auth_group`, `django_migrations`, `token_blacklist_*`, `django_celery_beat_*`).
