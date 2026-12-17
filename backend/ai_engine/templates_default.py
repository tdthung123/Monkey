"""First version of the explanation templates (vi). Seeded as approved by a data
migration; admins edit them and approve new versions in "Cấu hình AI" (FR-ADM-06).
Before public launch they must be reviewed by an early-childhood educator (doc 12.4)."""

PARENT = {
    "PRACTICE_MORE": (
        "Trong {window_days} ngày qua, bé đã luyện {skill_name} qua {n_attempts} lượt "
        "({n_items} câu) và đang làm quen với kỹ năng này. Gợi ý: cùng bé thử {target_title}."
    ),
    "KEEP_GOING": (
        "Bé đang tiến bộ ở {skill_name} ({n_attempts} lượt, {n_items} câu trong "
        "{window_days} ngày qua). Gợi ý tiếp theo: {target_title}."
    ),
    "LEVEL_UP": (
        "Bé đã làm tốt {from_skill_name} trong {window_days} ngày qua. Có thể chuyển sang "
        "kỹ năng tiếp theo: {skill_name}, bắt đầu với {target_title}."
    ),
    "REFRESH": (
        "Đã {days_since_last} ngày bé chưa luyện {skill_name}. Ôn lại nhẹ nhàng với "
        "{target_title} nhé."
    ),
    "GOAL_FOCUS": (
        "{category_name} là lĩnh vực bạn ưu tiên cho bé, và bé mới luyện ít ở đây. "
        "Gợi ý bắt đầu với {target_title}."
    ),
    "EXPLORE_NEW": "Bé chưa thử lĩnh vực {category_name}. Gợi ý khám phá với {target_title}.",
    "INSUFFICIENT_DATA": (
        "Chưa đủ dữ liệu để nhận xét về {skill_name}. Cứ để bé tiếp tục khám phá, "
        "ví dụ với {target_title}."
    ),
    "AGE_PATH": "Gợi ý theo độ tuổi của bé trong lĩnh vực {category_name}: {target_title}.",
}

# Children do not read yet: the child screen shows pictures and reads the title aloud.
# These short sentences are kept for screen readers and the parent's preview.
CHILD = dict.fromkeys(PARENT, "Mình cùng chơi {target_title} nhé!")
