"""Internal admin groups (FR-ADM-10), stored as Django auth groups (no new table)."""

SUPER = "super_admin"
SUPPORT = "support"
EDITOR = "content_editor"
REVIEWER = "content_reviewer"
ALL = (SUPER, SUPPORT, EDITOR, REVIEWER)
LABELS = {
    SUPER: "Super Admin",
    SUPPORT: "Hỗ trợ",
    EDITOR: "Biên soạn nội dung",
    REVIEWER: "Duyệt nội dung",
}


def groups_of(user) -> set[str]:
    if not (user and user.is_authenticated and getattr(user, "role", None) == "admin"):
        return set()
    names = set(user.groups.values_list("name", flat=True))
    if user.is_superuser:
        names.add(SUPER)
    return names
