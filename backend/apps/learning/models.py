"""Learning content (doc 08, group C): categories, skills, media, lessons, activities,
home activities. Content shown to children must be `published` (BR-08)."""

from django.conf import settings
from django.db import models
from django.db.models import F, Q

from apps.core.models import UUIDModel

MIN_AGE_MONTHS = 36
MAX_AGE_MONTHS = 84


class ContentStatus(models.TextChoices):
    DRAFT = "draft", "Nháp"
    IN_REVIEW = "in_review", "Chờ duyệt"
    PUBLISHED = "published", "Đã xuất bản"
    ARCHIVED = "archived", "Lưu trữ"


class InteractionType(models.TextChoices):
    CHOOSE_CORRECT = "choose_correct", "Chọn đáp án đúng"
    DRAG_MATCH = "drag_match", "Kéo-thả ghép cặp"
    COUNTING = "counting", "Đếm"
    SORTING = "sorting", "Phân loại vào nhóm"
    MEMORY_FLIP = "memory_flip", "Lật thẻ ghi nhớ"
    SPOT_DIFFERENCE = "spot_difference", "Tìm điểm khác biệt"
    JIGSAW = "jigsaw", "Ghép hình"
    LISTEN_CHOOSE = "listen_choose", "Nghe và chọn"


class LearningCategory(UUIDModel):
    """The 6 learning areas shown to children (catalogue data, not demo data)."""

    code = models.CharField(max_length=30, unique=True)
    name = models.CharField(max_length=80)
    description = models.TextField(blank=True)
    icon_key = models.CharField(max_length=40, blank=True)
    color_token = models.CharField(max_length=40, blank=True)
    sort_order = models.PositiveSmallIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    translations = models.JSONField(default=dict, blank=True)

    class Meta:
        db_table = "learning_categories"
        ordering = ["sort_order", "code"]
        verbose_name = "lĩnh vực"
        verbose_name_plural = "lĩnh vực"

    def __str__(self):
        return self.name


class AgeRangeMixin(models.Model):
    min_age_months = models.PositiveSmallIntegerField(default=MIN_AGE_MONTHS)
    max_age_months = models.PositiveSmallIntegerField(default=MAX_AGE_MONTHS)

    class Meta:
        abstract = True

    @classmethod
    def age_constraints(cls, prefix: str):
        return [
            models.CheckConstraint(
                condition=Q(min_age_months__gte=MIN_AGE_MONTHS)
                & Q(max_age_months__lte=MAX_AGE_MONTHS)
                & Q(min_age_months__lte=F("max_age_months")),
                name=f"{prefix}_age_range_valid",
            )
        ]


class CurriculumDomain(models.TextChoices):
    """The 5 developmental areas of the national preschool curriculum (Chương trình GDMN)."""

    PHYSICAL = "physical", "Phát triển thể chất"
    COGNITIVE = "cognitive", "Phát triển nhận thức"
    LANGUAGE = "language", "Phát triển ngôn ngữ"
    SOCIO_EMOTIONAL = "socio_emotional", "Phát triển tình cảm và kỹ năng xã hội"
    AESTHETIC = "aesthetic", "Phát triển thẩm mỹ"


class SourceStatus(models.TextChoices):
    IN_FORCE = "in_force", "Đang có hiệu lực"
    PILOT = "pilot", "Thí điểm"
    REPEALED = "repealed", "Hết hiệu lực"


# Sources a skill may be backed by when content is reviewed or published.
CITABLE_SOURCE_STATUSES = (SourceStatus.IN_FORCE,)


class CurriculumSource(UUIDModel):
    """An official document that learning content is grounded in (catalogue data)."""

    code = models.CharField(max_length=40, unique=True)
    title = models.CharField(max_length=255)
    document_number = models.CharField(max_length=60)
    issuer = models.CharField(max_length=120)
    issued_on = models.DateField()
    status = models.CharField(max_length=10, choices=SourceStatus.choices)
    url = models.URLField(max_length=500)
    accessed_on = models.DateField()
    notes = models.TextField(blank=True)

    class Meta:
        db_table = "curriculum_sources"
        ordering = ["-issued_on", "code"]
        constraints = [
            models.CheckConstraint(
                condition=Q(status__in=SourceStatus.values), name="curriculum_source_status_valid"
            )
        ]
        verbose_name = "văn bản nguồn"
        verbose_name_plural = "văn bản nguồn"

    def __str__(self):
        return f"{self.document_number} – {self.title}"


class CurriculumItem(UUIDModel, AgeRangeMixin):
    """One content heading of a source document, cited by skills (catalogue data).

    `title` is the heading as written in the document; `summary` is our short
    paraphrase of the age-specific content and is labelled as such in the API."""

    source = models.ForeignKey(CurriculumSource, on_delete=models.RESTRICT, related_name="items")
    code = models.CharField(max_length=60, unique=True)
    domain = models.CharField(max_length=20, choices=CurriculumDomain.choices)
    section_ref = models.CharField(max_length=255)
    title = models.CharField(max_length=255)
    summary = models.TextField(blank=True)
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        db_table = "curriculum_items"
        ordering = ["source", "sort_order", "code"]
        constraints = [
            *AgeRangeMixin.age_constraints("curriculum_item"),
            models.CheckConstraint(
                condition=Q(domain__in=CurriculumDomain.values),
                name="curriculum_item_domain_valid",
            ),
        ]
        indexes = [models.Index(fields=["source", "domain"], name="curriculum_item_domain_ix")]
        verbose_name = "mục chương trình"
        verbose_name_plural = "mục chương trình"

    def __str__(self):
        return f"{self.section_ref}: {self.title}"


class Skill(UUIDModel, AgeRangeMixin):
    category = models.ForeignKey(LearningCategory, on_delete=models.RESTRICT, related_name="skills")
    code = models.CharField(max_length=50, unique=True)
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    # False for emotion skills: never assessed by the AI engine (BR-07).
    is_assessable = models.BooleanField(default=True)
    sort_order = models.PositiveSmallIntegerField(default=0)
    is_demo = models.BooleanField(default=False)
    translations = models.JSONField(default=dict, blank=True)
    # Where the skill comes from in the official curriculum (no content is published
    # for a skill without at least one in-force reference).
    curriculum_items = models.ManyToManyField(
        CurriculumItem, related_name="skills", blank=True, db_table="skill_curriculum_items"
    )

    class Meta:
        db_table = "skills"
        ordering = ["category__sort_order", "sort_order", "code"]
        constraints = AgeRangeMixin.age_constraints("skill")
        indexes = [models.Index(fields=["category"], name="skill_category_ix")]

    def __str__(self):
        return self.name


class MediaKind(models.TextChoices):
    IMAGE = "image", "Hình ảnh"
    AUDIO = "audio", "Âm thanh"


ALLOWED_MIME_TYPES = {
    MediaKind.IMAGE: ["image/webp", "image/png", "image/svg+xml"],
    MediaKind.AUDIO: ["audio/mpeg", "audio/ogg"],
}
MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_AUDIO_BYTES = 2 * 1024 * 1024


class MediaAsset(UUIDModel):
    kind = models.CharField(max_length=10, choices=MediaKind.choices)
    storage_key = models.CharField(max_length=255, unique=True)
    mime_type = models.CharField(max_length=40)
    size_bytes = models.PositiveIntegerField()
    duration_ms = models.PositiveIntegerField(null=True, blank=True)
    alt_text = models.CharField(max_length=200, blank=True)
    license_note = models.CharField(max_length=255)
    checksum_sha256 = models.CharField(max_length=64, unique=True)
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )
    is_demo = models.BooleanField(default=False)

    class Meta:
        db_table = "media_assets"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(condition=Q(kind__in=MediaKind.values), name="media_kind_valid"),
            models.CheckConstraint(
                condition=Q(
                    mime_type__in=[m for mimes in ALLOWED_MIME_TYPES.values() for m in mimes]
                ),
                name="media_mime_allowed",
            ),
            models.CheckConstraint(
                condition=Q(size_bytes__gt=0) & Q(size_bytes__lte=MAX_IMAGE_BYTES),
                name="media_size_limit",
            ),
        ]

    def __str__(self):
        return self.alt_text or self.storage_key


class PublishableContent(UUIDModel, AgeRangeMixin):
    slug = models.SlugField(max_length=80, unique=True)
    title = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    instruction_text = models.TextField(blank=True)
    status = models.CharField(
        max_length=12, choices=ContentStatus.choices, default=ContentStatus.DRAFT
    )
    version = models.PositiveIntegerField(default=1)
    published_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )
    translations = models.JSONField(default=dict, blank=True)
    is_demo = models.BooleanField(default=False)

    class Meta:
        abstract = True

    def __str__(self):
        return self.title

    @classmethod
    def content_constraints(cls, prefix: str):
        return [
            *cls.age_constraints(prefix),
            models.CheckConstraint(
                condition=Q(status__in=ContentStatus.values), name=f"{prefix}_status_valid"
            ),
            models.CheckConstraint(
                condition=~Q(status=ContentStatus.PUBLISHED) | Q(published_at__isnull=False),
                name=f"{prefix}_published_has_time",
            ),
        ]


class Lesson(PublishableContent):
    skill = models.ForeignKey(Skill, on_delete=models.RESTRICT, related_name="lessons")
    instruction_audio = models.ForeignKey(
        MediaAsset, null=True, blank=True, on_delete=models.RESTRICT, related_name="+"
    )
    cover_image = models.ForeignKey(
        MediaAsset, null=True, blank=True, on_delete=models.RESTRICT, related_name="+"
    )
    difficulty = models.PositiveSmallIntegerField(default=1)

    class Meta:
        db_table = "lessons"
        ordering = ["skill__sort_order", "difficulty", "title"]
        constraints = [
            *PublishableContent.content_constraints("lesson"),
            models.CheckConstraint(
                condition=Q(difficulty__gte=1) & Q(difficulty__lte=3),
                name="lesson_difficulty_1_3",
            ),
        ]
        indexes = [
            models.Index(fields=["status", "skill"], name="lesson_status_skill_ix"),
            models.Index(
                fields=["status", "min_age_months", "max_age_months"], name="lesson_status_age_ix"
            ),
        ]


class LessonContent(UUIDModel):
    """One activity of a lesson. `config` is validated against the JSON Schema of its
    interaction type (apps.learning.interactions)."""

    lesson = models.ForeignKey(Lesson, on_delete=models.CASCADE, related_name="contents")
    position = models.PositiveSmallIntegerField()
    interaction_type = models.CharField(max_length=20, choices=InteractionType.choices)
    skill = models.ForeignKey(
        Skill, null=True, blank=True, on_delete=models.RESTRICT, related_name="+"
    )
    prompt_text = models.CharField(max_length=255, blank=True)
    prompt_audio = models.ForeignKey(
        MediaAsset, null=True, blank=True, on_delete=models.RESTRICT, related_name="+"
    )
    config = models.JSONField()
    translations = models.JSONField(default=dict, blank=True)

    class Meta:
        db_table = "lesson_contents"
        ordering = ["lesson", "position"]
        constraints = [
            models.UniqueConstraint(
                fields=["lesson", "position"], name="lesson_content_position_uq"
            ),
            models.CheckConstraint(
                condition=Q(interaction_type__in=InteractionType.values),
                name="lesson_content_type_valid",
            ),
        ]

    def __str__(self):
        return f"{self.lesson_id}#{self.position}"

    def clean(self):
        from .interactions import validate_config

        validate_config(self.interaction_type, self.config)


class HomeActivity(UUIDModel, AgeRangeMixin):
    skill = models.ForeignKey(Skill, on_delete=models.RESTRICT, related_name="home_activities")
    title = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    steps = models.JSONField(default=list)
    materials = models.JSONField(default=list, blank=True)
    safety_note = models.TextField()
    duration_minutes = models.PositiveSmallIntegerField(default=10)
    image = models.ForeignKey(
        MediaAsset, null=True, blank=True, on_delete=models.RESTRICT, related_name="+"
    )
    status = models.CharField(
        max_length=12, choices=ContentStatus.choices, default=ContentStatus.DRAFT
    )
    published_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )
    translations = models.JSONField(default=dict, blank=True)
    is_demo = models.BooleanField(default=False)

    class Meta:
        db_table = "home_activities"
        ordering = ["title"]
        verbose_name_plural = "home activities"
        constraints = [
            *AgeRangeMixin.age_constraints("home_activity"),
            models.CheckConstraint(
                condition=Q(status__in=ContentStatus.values), name="home_activity_status_valid"
            ),
            models.CheckConstraint(
                condition=~Q(status=ContentStatus.PUBLISHED) | Q(published_at__isnull=False),
                name="home_activity_published_has_time",
            ),
            models.CheckConstraint(
                condition=~Q(safety_note=""), name="home_activity_safety_note_required"
            ),
            models.CheckConstraint(
                condition=Q(duration_minutes__gte=1) & Q(duration_minutes__lte=120),
                name="home_activity_duration_valid",
            ),
        ]
        indexes = [models.Index(fields=["status", "skill"], name="home_act_status_skill_ix")]

    def __str__(self):
        return self.title
