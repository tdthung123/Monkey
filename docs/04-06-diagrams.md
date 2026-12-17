# 04. Use Case Diagram (Mermaid)

> Mermaid chưa có loại sơ đồ "use case" chuẩn UML, nên dùng `flowchart` với quy ước: actor là hình tròn kép, use case là hình bo tròn, ranh giới hệ thống là `subgraph`. Sơ đồ chia 3 phần để dễ đọc.

## 4.1. Phụ huynh, Trẻ em và Khách

```mermaid
flowchart LR
    Guest(((Khách)))
    Parent(((Phụ huynh)))
    Child(((Trẻ em)))

    subgraph SYS["Hệ thống AI Kids"]
        direction TB
        UC01([UC-01 Đăng ký phụ huynh])
        UC04([UC-04 Đăng nhập])
        UC07([UC-07 Quên mật khẩu])
        UC11([UC-11 Quản lý đồng ý dữ liệu])
        UC12([UC-12 Tạo hồ sơ trẻ])
        UC13([UC-13 Cập nhật hồ sơ trẻ])
        UC14([UC-14 Xóa hồ sơ trẻ])
        UC16([UC-16 Mở chế độ trẻ])
        UC18([UC-18 Xem tiến độ kỹ năng])
        UC20([UC-20 Xem đề xuất AI])
        UC22([UC-22 Thư viện hoạt động tại nhà])
        UC23([UC-23 Xử lý lời mời giáo viên])
        UC25([UC-25 Thu hồi quyền giáo viên])
        UC26([UC-26 Xuất dữ liệu])
        UC27([UC-27 Xóa dữ liệu])
        UC31([UC-31 Hôm nay học gì])
        UC32([UC-32 Học bài tương tác])
        UC33([UC-33 Chơi trò chơi])
        UC34([UC-34 Hoạt động cảm xúc])
        UC35([UC-35 Làm bài được giao])
        UC36([UC-36 Xem thành tích])
        UC37([UC-37 Thoát chế độ trẻ])
        UC70([UC-70 Ghi nhận kết quả])
    end

    Guest --- UC01
    Guest --- UC07
    Parent --- UC04
    Parent --- UC11
    Parent --- UC12
    Parent --- UC13
    Parent --- UC14
    Parent --- UC16
    Parent --- UC18
    Parent --- UC20
    Parent --- UC22
    Parent --- UC23
    Parent --- UC25
    Parent --- UC26
    Parent --- UC27
    Child --- UC31
    Child --- UC32
    Child --- UC33
    Child --- UC34
    Child --- UC35
    Child --- UC36
    Child --- UC37

    UC12 -. "«include»" .-> UC11
    UC32 -. "«include»" .-> UC70
    UC33 -. "«include»" .-> UC70
    UC35 -. "«extend»" .-> UC32
    UC37 -. "«include» nhập PIN" .-> UC16
```

## 4.2. Giáo viên

```mermaid
flowchart LR
    Teacher(((Giáo viên)))
    Parent(((Phụ huynh)))
    subgraph SYS["Hệ thống AI Kids"]
        direction TB
        UC02([UC-02 Đăng ký giáo viên])
        UC40([UC-40 Cập nhật hồ sơ])
        UC41([UC-41 Quản lý lớp học])
        UC42([UC-42 Mời phụ huynh kết nối])
        UC23([UC-23 Phụ huynh chấp nhận/từ chối])
        UC43([UC-43 Xem trẻ được phép])
        UC44([UC-44 Gỡ trẻ khỏi lớp])
        UC45([UC-45 Giao bài])
        UC46([UC-46 Theo dõi kết quả])
        UC47([UC-47 Báo cáo lớp])
        CHK([Kiểm tra quyền phụ huynh cấp])
    end
    Teacher --- UC02
    Teacher --- UC40
    Teacher --- UC41
    Teacher --- UC42
    Teacher --- UC43
    Teacher --- UC44
    Teacher --- UC45
    Teacher --- UC46
    Teacher --- UC47
    Parent --- UC23
    UC42 -. "«include»" .-> UC23
    UC43 -. "«include»" .-> CHK
    UC45 -. "«include»" .-> CHK
    UC46 -. "«include»" .-> CHK
    UC47 -. "«include»" .-> CHK
```

## 4.3. Admin và các actor hệ thống

```mermaid
flowchart LR
    Admin(((Admin)))
    AI(((AI Engine)))
    Sched(((Scheduler)))
    LLM(((LLM tùy chọn)))
    Mail(((Dịch vụ Email)))
    subgraph SYS["Hệ thống AI Kids"]
        direction TB
        UC50([UC-50 Dashboard hệ thống])
        UC51([UC-51 Quản lý tài khoản])
        UC52([UC-52 Xác minh giáo viên])
        UC53([UC-53 Lĩnh vực & kỹ năng])
        UC54([UC-54 Bài học & hoạt động])
        UC55([UC-55 Trò chơi & cấp độ])
        UC58([UC-58 Thư viện media])
        UC59([UC-59 Duyệt & xuất bản])
        UC60([UC-60 Cấu hình AI])
        UC61([UC-61 Xử lý yêu cầu dữ liệu])
        UC62([UC-62 Nhật ký hệ thống])
        UC71([UC-71 Phân tích & đề xuất])
        UC72([UC-72 Sinh lời giải thích])
        UC73([UC-73 Phân tích hằng đêm])
        UC74([UC-74 Xóa dữ liệu quá hạn])
        UC75([UC-75 Gửi email])
    end
    Admin --- UC50
    Admin --- UC51
    Admin --- UC52
    Admin --- UC53
    Admin --- UC54
    Admin --- UC55
    Admin --- UC58
    Admin --- UC59
    Admin --- UC60
    Admin --- UC61
    Admin --- UC62
    AI --- UC71
    AI --- UC72
    Sched --- UC73
    Sched --- UC74
    LLM --- UC72
    Mail --- UC75
    UC54 -. "«include»" .-> UC59
    UC71 -. "«include»" .-> UC72
    UC73 -. "«include»" .-> UC71
```

---

# 05. Activity Diagram – Quy trình học tập của trẻ

```mermaid
flowchart TD
    S((Bắt đầu)) --> P1[Phụ huynh đăng nhập]
    P1 --> P2{Có hồ sơ trẻ?}
    P2 -- Chưa --> P3[Tạo hồ sơ trẻ + đồng ý xử lý dữ liệu] --> P4
    P2 -- Có --> P4[Chọn hồ sơ trẻ]
    P4 --> P5{Đã đặt PIN?}
    P5 -- Chưa --> P6[Đặt PIN cổng phụ huynh] --> P7
    P5 -- Rồi --> P7[Mở chế độ trẻ: cấp child token]
    P7 --> C1[Màn hình chính của bé: lời chào bằng âm thanh]
    C1 --> C2{Bé chọn gì?}
    C2 -- "Hôm nay học gì" --> C3[Hiển thị 3–5 đề xuất phù hợp tuổi]
    C2 -- "Chọn chủ đề" --> C4[Chọn lĩnh vực → bài/trò chơi]
    C2 -- "Bài cô giao" --> C5[Danh sách bài được giao]
    C3 --> L1
    C4 --> L1
    C5 --> L1
    L1[Tải bài + preload hình, âm thanh] --> L2[Phát âm thanh hướng dẫn]
    L2 --> L3[Bé tương tác: chạm / kéo thả / chọn]
    L3 --> L4{Đúng?}
    L4 -- Đúng --> L5[Khen ngợi bằng hình + âm thanh]
    L4 -- Sai --> L6{Sai lần thứ mấy?}
    L6 -- "Lần 1" --> L7[Khuyến khích thử lại]
    L6 -- "Lần 2+" --> L8[Gợi ý: làm nổi bật đáp án / đọc lại] 
    L7 --> L3
    L8 --> L3
    L5 --> L9[Ghi đáp án vào bộ nhớ tạm của lượt học]
    L9 --> L10{Còn hoạt động?}
    L10 -- Còn --> L2
    L10 -- Hết --> L11[Màn hình hoàn thành: nhận sticker, không chấm điểm áp lực]
    L3 -. "Bé bấm thoát giữa chừng" .-> L12[Lưu lượt học trạng thái 'bỏ dở']
    L11 --> R1[Gửi kết quả lên API]
    R1 --> R2{Mạng OK?}
    R2 -- Không --> R3[Lưu hàng đợi cục bộ, thử lại sau] --> R1
    R2 -- Có --> R4[Backend: validate, lưu learning_results, cập nhật skill_progress]
    R4 --> R5[[Kích hoạt AI phân tích bất đồng bộ]]
    R4 --> T1{Đã đạt thời lượng gợi ý trong ngày?}
    L12 --> T1
    T1 -- Có --> T2[Màn hình 'Nghỉ ngơi thôi!' nhẹ nhàng]
    T1 -- Chưa --> C1
    T2 --> X1[Nhập PIN để thoát]
    C1 -. "Nút thoát nhỏ góc màn hình" .-> X1
    X1 --> X2{PIN đúng?}
    X2 -- "Sai dưới 5 lần" --> X1
    X2 -- "Sai 5 lần" --> X3[Khóa 5 phút] --> C1
    X2 -- Đúng --> X4[Hủy child token, khôi phục phiên phụ huynh]
    X4 --> E((Kết thúc))
```

**Giải thích quyết định:**
- Bé không bao giờ bị "kẹt" ở câu sai: sau lần sai thứ 2 hệ thống gợi ý mạnh dần, nhưng vẫn để bé tự chọn để ghi nhận chính xác số lần thử và số gợi ý (dữ liệu cho AI).
- Kết quả được gửi một lần ở cuối lượt (kèm chi tiết từng câu) để giảm số request và hoạt động tốt khi mạng yếu; có hàng đợi cục bộ thử lại với `client_attempt_id` (UUID) để backend chống ghi trùng (idempotent).
- "Bỏ dở" cũng được lưu nhưng AI chỉ dùng để tính tần suất, không coi là "sai".

---

# 06. Sequence Diagram – AI phân tích và đề xuất

## 6.1. Luồng sau mỗi lượt học

```mermaid
sequenceDiagram
    autonumber
    actor Child as Trẻ (Child Mode)
    participant FE as React App
    participant API as Django API
    participant DB as PostgreSQL
    participant Q as Hàng đợi (Redis/Celery)
    participant AN as ai_engine.analyzer
    participant RU as ai_engine.rules
    participant RE as ai_engine.recommendation
    participant EX as ai_engine.explanation
    participant LLM as LLM API (tùy chọn)
    actor Parent as Phụ huynh

    Child->>FE: Hoàn thành bài/trò chơi
    FE->>API: POST /api/v1/child/attempts (child token, client_attempt_id, answers)
    API->>API: Xác thực scope=child, child_id khớp token, validate dữ liệu
    API->>DB: Transaction: INSERT learning_results, game_sessions, UPSERT skill_progress
    API-->>FE: 201 Created (sticker, bài kế tiếp gợi ý sẵn)
    API->>Q: on_commit → enqueue analyze_child(child_id, trigger="attempt")
    Note over API,Q: Nếu hàng đợi lỗi: ghi log, phân tích hằng đêm sẽ bù lại

    Q->>AN: analyze_child(child_id)
    AN->>DB: Kiểm tra consent ai_analysis còn hiệu lực
    alt Phụ huynh đã tắt phân tích AI
        AN->>RE: Dùng lộ trình mặc định theo tuổi (không cá nhân hóa)
    else Có đồng ý
        AN->>DB: Đọc skill_progress, learning_results 30 ngày, mục tiêu, nhóm tuổi
        AN->>AN: Tính chỉ số mỗi kỹ năng (accuracy có trọng số, xu hướng, độ cũ, mức gợi ý)
        AN->>RU: Áp bộ quy tắc (phiên bản rules_version)
        RU-->>AN: Danh sách nhận định + reason_code + data_sufficiency
        Note over RU: Dưới ngưỡng dữ liệu thì trả insufficient_data, không kết luận
        AN->>RE: Nhận định + catalog nội dung đã xuất bản
        RE->>DB: Lọc bài/trò chơi/hoạt động tại nhà theo tuổi, kỹ năng, đã làm gần đây
        RE-->>AN: Danh sách đề xuất có điểm ưu tiên (đa dạng lĩnh vực)
    end
    AN->>EX: build_explanation(reason_code, facts)
    EX->>DB: Lấy mẫu câu đã kiểm duyệt (vi)
    opt LLM được bật và còn hạn mức
        EX->>LLM: Prompt chỉ chứa số liệu ẩn danh (không tên, không ID)
        alt Phản hồi hợp lệ trong 5 giây
            LLM-->>EX: Văn bản giải thích
            EX->>EX: Bộ lọc từ cấm + kiểm tra số liệu khớp facts
        else Lỗi / timeout / vi phạm bộ lọc
            EX->>EX: Fallback mẫu câu
        end
    end
    EX-->>AN: Lời giải thích + nguồn (template / llm / fallback)
    AN->>DB: Đề xuất cũ chuyển superseded, INSERT ai_recommendations kèm snapshot và rules_version
    AN->>DB: INSERT notifications (nếu có đề xuất mới quan trọng, tối đa 1 lần/ngày)

    Parent->>FE: Mở Dashboard → mục Đề xuất
    FE->>API: GET /api/v1/children/{id}/recommendations
    API->>DB: Kiểm tra quyền sở hữu, đọc đề xuất active
    API-->>FE: Danh sách đề xuất + lý do + mức độ tin cậy dữ liệu
    FE-->>Parent: Hiển thị thẻ đề xuất, nhãn "Dựa trên N lượt học trong 30 ngày"
```

## 6.2. Luồng phân tích định kỳ

```mermaid
sequenceDiagram
    autonumber
    participant B as Celery Beat lúc 2h sáng
    participant W as Worker
    participant DB as PostgreSQL
    participant AN as ai_engine
    B->>W: nightly_analysis()
    W->>DB: Lấy các trẻ có hoạt động trong 7 ngày hoặc đề xuất hết hạn
    loop Theo lô 500 trẻ
        W->>AN: analyze_child(child_id, trigger="nightly")
        AN->>DB: Ghi ai_recommendations mới / gia hạn
    end
    W->>DB: Hết hạn đề xuất quá 14 ngày (status=expired)
    W->>DB: Ghi audit/job log (số trẻ, thời gian, lỗi)
```

**Giải thích quyết định:**
- **Bất đồng bộ** để trẻ không phải chờ AI; API trả về ngay. Rule-based đủ nhanh để chạy đồng bộ, nhưng dùng hàng đợi để sẵn sàng cho LLM (chậm, có thể lỗi) mà không đổi kiến trúc.
- **AI Engine là thư viện Python thuần** (`ai_engine/`) không import Django view; nhận dữ liệu đã chuẩn hóa → trả về kết quả → dễ unit test với bộ dữ liệu mẫu cố định.
- **LLM chỉ "diễn đạt lại"**, không quyết định đề xuất; dữ liệu gửi đi không có tên/ID trẻ; luôn có fallback. Hệ thống vẫn hoạt động đầy đủ khi tắt LLM.
- **Lưu snapshot bằng chứng + rules_version** để giải thích được "vì sao có đề xuất này" và để kiểm thử hồi quy khi đổi quy tắc.
