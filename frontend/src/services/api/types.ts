// Shapes of the backend responses used by the frontend (see backend OpenAPI, /api/docs).

import type { ContentCard, MediaMap } from '@/features/learning/types';

export type Role = 'parent' | 'teacher' | 'admin';
export type Locale = 'vi' | 'en';

export interface User {
  id: string;
  email: string;
  role: Role;
  full_name: string;
  phone: string | null;
  locale: Locale;
  is_email_verified: boolean;
  has_parent_pin: boolean;
  deletion_scheduled_at: string | null;
  /** Internal admin groups (super_admin, support, content_editor, content_reviewer). */
  admin_groups: AdminGroup[];
  /** Admins only: two-factor authentication state (FR-AUTH-13). */
  mfa: { enabled: boolean; required: boolean } | null;
  created_at: string;
}

/** Answer of /auth/login for an admin with 2FA: the session starts after /auth/login/mfa. */
export interface MfaChallenge {
  mfa_required: true;
  mfa_token: string;
}

export interface MfaStatus {
  enabled: boolean;
  required: boolean;
  recovery_codes_left: number;
}

export interface MfaSetup {
  secret: string;
  otpauth_uri: string;
  qr_data_uri: string;
}

export type AdminGroup = 'super_admin' | 'support' | 'content_editor' | 'content_reviewer';

export interface TokenResponse {
  access: string;
  access_expires_in: number;
  user: User;
}

export interface PolicyDocument {
  version: string;
  url: string;
}

export interface DataController {
  name: string;
  address: string;
  email: string;
  dpo_name: string;
  dpo_email: string;
  hosting_location: string;
  processors: string[];
}

export interface Policies {
  terms: PolicyDocument;
  privacy_policy: PolicyDocument;
  consent_types: Array<{ code: string; label: string; policy_version: string | null }>;
  controller: DataController;
}

export interface Category {
  code: string;
  name: string;
  description: string;
  icon_key: string;
  color_token: string;
}

export interface PublicStats {
  categories: number;
  lessons: number;
  games: number;
  home_activities: number;
}

export interface CurriculumItem {
  code: string;
  domain: string;
  domain_name: string;
  section_ref: string;
  title: string;
  summary: string;
  min_age_months: number;
  max_age_months: number;
  skills: Array<{ code: string; name: string; category: string }>;
}

export interface CurriculumSource {
  code: string;
  title: string;
  document_number: string;
  issuer: string;
  issued_on: string;
  status: string;
  url: string;
  accessed_on: string;
  notes: string;
  items: CurriculumItem[];
}

export type AgeGroup = '3-4' | '4-5' | '5-6';

export interface ChildProfile {
  id: string;
  display_name: string;
  birth_month: string | null;
  age_group: AgeGroup | null;
  age_group_overridden: boolean;
  effective_age_group: AgeGroup | null;
  avatar_key: string;
  daily_minutes_limit: number | null;
  allow_adjacent_age: boolean;
  status: 'active' | 'paused';
  goals: string[];
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface ChildSession {
  child_token: string;
  expires_in: number;
  child: ChildProfile;
}

export type VerificationStatus = 'pending' | 'verified' | 'rejected';

export interface TeacherProfile {
  email: string;
  full_name: string;
  school_name: string;
  province: string;
  verification_status: VerificationStatus;
  verified_at: string | null;
  created_at: string;
}

export interface Classroom {
  id: string;
  name: string;
  school_year: string;
  age_group: AgeGroup | '' | null;
  join_code: string;
  join_code_enabled: boolean;
  status: string;
  active_members: number;
  created_at: string;
}

export interface AdminDashboard {
  users: Record<Role, number>;
  children: number;
  results_last_7_days: number;
  teachers_pending_verification: number;
  open_data_requests: number;
  content: { lessons: number; games: number; home_activities: number; in_review: number };
}

// --- Account, privacy -------------------------------------------------------------------
export type ConsentType =
  | 'terms'
  | 'privacy_policy'
  | 'child_data_processing'
  | 'ai_analysis'
  | 'teacher_sharing'
  | 'marketing_email';

export interface Consent {
  id: string;
  consent_type: ConsentType;
  child_id: string | null;
  consent_type_label: string;
  policy_version: string;
  status: 'granted' | 'withdrawn' | 'superseded';
  granted_at: string;
  withdrawn_at: string | null;
  can_withdraw: boolean;
}

export interface DataRequest {
  id: string;
  request_type: 'export' | 'delete';
  status: 'pending' | 'processing' | 'completed' | 'cancelled' | 'failed';
  created_at: string;
  due_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  result_expires_at: string | null;
  download_available: boolean;
}

export interface AuthSessionInfo {
  id: string;
  user_agent: string;
  created_at: string;
  last_used_at: string | null;
  expires_at: string;
  is_current: boolean;
}

export interface Page<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface AvatarOption {
  key: string;
  label: string;
}

export interface ChildInput {
  display_name: string;
  birth_month?: string | null;
  age_group?: AgeGroup | null;
  avatar_key: string;
  daily_minutes_limit?: number | null;
  allow_adjacent_age?: boolean;
  goal_category_codes?: string[];
  status?: 'active' | 'paused';
}

// --- Progress ---------------------------------------------------------------------------
export interface ProgressSummary {
  child_id: string;
  from: string;
  to: string;
  attempts: number;
  lessons_completed: number;
  games_completed: number;
  duration_ms: number;
  days_learned: number;
  by_category: Array<{
    code: string;
    name: string;
    attempts: number;
    items_total: number | null;
    items_correct: number | null;
    participation_only: boolean;
  }>;
}

export type SkillLevel = 'insufficient' | 'exploring' | 'progressing' | 'mastered';

export interface SkillProgressRow {
  skill: { code: string; name: string; category: string };
  level: SkillLevel;
  level_label: string;
  attempts_count: number;
  items_total: number;
  items_correct: number;
  first_try_correct: number;
  days_practiced: number;
  recent_accuracy: number | null;
  last_practiced_at: string | null;
  window_days: number;
}

export type Period = 'day' | 'week' | 'month';

export interface Timeseries {
  period: Period;
  from: string;
  to: string;
  skill: string | null;
  points: Array<{
    date: string;
    attempts: number;
    items_total: number;
    items_correct: number;
    duration_ms: number;
  }>;
}

export interface ResultRow {
  id: number;
  type: 'lesson' | 'game';
  target: { id: string; title: string };
  skill: { code: string; name: string };
  category: string;
  status: 'completed' | 'abandoned';
  participation_only: boolean;
  total_items: number;
  correct_items: number | null;
  hints_used: number;
  duration_ms: number;
  started_at: string;
  completed_at: string;
  sticker: string | null;
}

export interface ResultDetail extends ResultRow {
  items: Array<{
    content_ref: string;
    skill: string | null;
    correct: boolean | null;
    tries: number;
    hint_used: boolean;
    ms: number;
  }>;
}

// --- Home activities --------------------------------------------------------------------
export interface MediaRef {
  kind: 'image' | 'audio';
  url: string;
  mime_type: string;
  alt_text: string;
  duration_ms: number | null;
}

export interface HomeActivity {
  id: string;
  title: string;
  description: string;
  skill: { code: string; name: string };
  category_code: string;
  duration_minutes: number;
  min_age_months: number;
  max_age_months: number;
  image: MediaRef | null;
  steps?: string[];
  materials?: string[];
  safety_note?: string;
}

// --- Parent ↔ teacher -------------------------------------------------------------------
export interface ClassroomPreview {
  classroom: { id: string; name: string };
  teacher_name: string;
  school_name: string;
}

export interface ParentInvitation extends ClassroomPreview {
  id: string;
  child_hint: string;
  expires_at: string;
}

export interface Scopes {
  can_view_progress: boolean;
  can_view_details: boolean;
  can_assign: boolean;
}

export interface TeacherPermission extends Scopes {
  id: string;
  child_id: string;
  teacher_name: string;
  school_name: string;
  classrooms: Array<{ id: string; name: string }>;
  status: 'approved' | 'revoked';
  granted_at: string;
}

export interface ConnectInput {
  child_id: string;
  scopes: Scopes;
  display_name_in_class?: string;
}

// --- Notifications ----------------------------------------------------------------------
export interface AppNotification {
  id: string;
  kind:
    | 'teacher_invitation'
    | 'connection_accepted'
    | 'permission_revoked'
    | 'assignment_new'
    | 'teacher_verified'
    | 'teacher_rejected';
  title: string;
  body: string;
  payload: Record<string, unknown> | null;
  read_at: string | null;
  created_at: string;
}

// ---- Teacher (Sprint 6) ----
export interface ClassroomInput {
  name: string;
  school_year?: string;
  age_group?: AgeGroup | '';
}

export interface ClassroomMemberRow {
  id: string;
  child_id: string;
  display_name: string;
  age_group: AgeGroup;
  joined_at: string;
  scopes: Scopes;
}

export interface ClassroomInvitation {
  id: string;
  parent_email: string;
  child_hint: string;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'expired';
  expires_at: string;
  created_at: string;
}

export interface TeacherAssignment {
  id: string;
  classroom_id: string;
  target: { type: 'lesson' | 'game'; id: string; title: string };
  note: string;
  available_from: string;
  due_date: string | null;
  status: 'active' | 'closed';
  /** Empty = the whole class. */
  child_ids: string[];
  created_at: string;
}

export interface AssignmentInput {
  lesson_id?: string;
  game_id?: string;
  note?: string;
  available_from?: string;
  due_date?: string | null;
  child_ids?: string[];
}

export interface AssignmentResultRow {
  member_id: string;
  display_name: string;
  completed: boolean;
  completed_at: string | null;
  /** Only for children whose parent allowed detailed results. */
  correct_items?: number;
  total_items?: number;
}

export interface ClassroomReport {
  classroom_id: string;
  weekly: Array<{ week_start: string; active_children: number; results: number }>;
  members: number;
  members_sharing_progress: number;
  active_last_30_days: number;
  assignments: Array<{
    id: string;
    title: string;
    due_date: string | null;
    eligible: number;
    completed: number;
  }>;
  skills_to_practice: Array<{
    skill: { code: string; name: string };
    children_by_level: Record<SkillLevel, number>;
  }>;
}

export interface TeacherContentItem {
  type: 'lesson' | 'game';
  id: string;
  title: string;
  description: string;
  skill: { code: string; name: string };
  category: string;
  cover_image_id: string | null;
  min_age_months: number;
  max_age_months: number;
  difficulty?: number;
  game_type?: string;
}

// ---- Admin (Sprint 6) ----
export type ContentStatus = 'draft' | 'in_review' | 'published' | 'archived';
export type Translations = Record<string, Record<string, unknown>>;

export interface AdminUser {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  is_active: boolean;
  is_email_verified: boolean;
  verification_status: VerificationStatus | null;
  teacher: { school_name: string; province: string } | null;
  groups: AdminGroup[];
  created_at: string;
  last_login: string | null;
  deleted_at: string | null;
}

export interface AdminChildRow {
  id: string;
  age_group: AgeGroup;
  status: string;
  is_demo: boolean;
  deleted: boolean;
}

export interface AdminChildAccess {
  id: string;
  display_name: string;
  age_group: AgeGroup;
  status: string;
  parent: { id: string; email: string };
  created_at: string;
  results: number;
  teacher_permissions: number;
}

export interface AdminCategory {
  id: string;
  code: string;
  name: string;
  description: string;
  icon_key: string;
  color_token: string;
  sort_order: number;
  is_active: boolean;
  translations: Translations;
}

export interface AdminSkill {
  id: string;
  category: string;
  code: string;
  name: string;
  description: string;
  min_age_months: number;
  max_age_months: number;
  is_assessable: boolean;
  sort_order: number;
  curriculum_items: string[];
  is_demo: boolean;
  translations: Translations;
}

interface Publishable {
  id: string;
  slug: string;
  title: string;
  description: string;
  instruction_text: string;
  skill: string;
  min_age_months: number;
  max_age_months: number;
  translations: Translations;
  status: ContentStatus;
  version: number;
  published_at: string | null;
  created_by: string | null;
  reviewed_by: string | null;
  is_demo: boolean;
}

export interface AdminLessonContent {
  id: string;
  position: number;
  interaction_type: string;
  skill: string | null;
  prompt_text: string;
  prompt_audio: string | null;
  config: Record<string, unknown>;
  translations: Translations;
}

export interface AdminLesson extends Publishable {
  difficulty: number;
  cover_image: string | null;
  instruction_audio: string | null;
  contents: AdminLessonContent[];
}

export interface AdminGameLevel {
  id: string;
  level_number: number;
  difficulty: number;
  items_count: number;
  config: Record<string, unknown>;
}

export interface AdminGame extends Publishable {
  game_type: string;
  cover_image: string | null;
  instruction_audio: string | null;
  levels: AdminGameLevel[];
}

export interface AdminHomeActivity {
  id: string;
  skill: string;
  title: string;
  description: string;
  steps: string[];
  materials: string[];
  safety_note: string;
  duration_minutes: number;
  image: string | null;
  min_age_months: number;
  max_age_months: number;
  translations: Translations;
  status: ContentStatus;
  published_at: string | null;
  created_by: string | null;
  reviewed_by: string | null;
  is_demo: boolean;
}

export interface AdminEmotion {
  id: string;
  code: string;
  name: string;
  description: string;
  image: string | null;
  audio: string | null;
  sort_order: number;
  translations: Translations;
}

export interface AdminEmotionActivity {
  lesson: string;
  emotion: string;
  activity_kind: 'story' | 'situation' | 'recognition' | 'behavior_tip';
  positive_behavior_tip: string;
}

export interface AdminMedia {
  id: string;
  kind: 'image' | 'audio';
  mime_type: string;
  size_bytes: number;
  duration_ms: number | null;
  alt_text: string;
  license_note: string;
  is_demo: boolean;
  url: string;
  created_at: string;
  used_by?: Array<{ type: string; id: string; title: string }>;
}

export interface AdminDataRequest {
  id: string;
  requested_by_id: string | null;
  request_type: 'export' | 'delete';
  status: 'pending' | 'processing' | 'completed' | 'cancelled' | 'failed';
  created_at: string;
  due_at: string;
  completed_at: string | null;
  failure_reason: string;
}

export interface AuditRow {
  id: number;
  actor_id: string | null;
  actor_role: string;
  action: string;
  target_type: string;
  target_id: string;
  child_id: string | null;
  request_id: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface UsageReport {
  activity: Array<{ day: string; results: number; active_children: number }>;
  signups: Array<{ day: string; role: Role; count: number }>;
}

// --- AI recommendations (Sprint 7) -----------------------------------------------------
export type ReasonCode =
  | 'PRACTICE_MORE'
  | 'KEEP_GOING'
  | 'LEVEL_UP'
  | 'REFRESH'
  | 'GOAL_FOCUS'
  | 'EXPLORE_NEW'
  | 'INSUFFICIENT_DATA'
  | 'AGE_PATH';

export type DataSufficiency = 'low' | 'medium' | 'high';

export type RecommendationTarget =
  (ContentCard & { type: 'lesson' | 'game' }) | (HomeActivity & { type: 'home_activity' });

export interface Recommendation {
  id: string;
  rec_type: 'lesson' | 'game' | 'home_activity';
  target: RecommendationTarget;
  skill: { code: string; name: string; category_code: string } | null;
  reason_code: ReasonCode;
  explanation: string;
  data_sufficiency: DataSufficiency;
  evidence: {
    n_attempts?: number;
    n_items?: number;
    window_days?: number;
    days_practiced?: number;
    days_since_last?: number;
  };
  status: 'active' | 'dismissed' | 'done';
  created_at: string;
}

export interface RecommendationList {
  generated_at: string | null;
  data_window_days: number;
  ai_enabled: boolean;
  limitations: string;
  results: Recommendation[];
  media: MediaMap;
}

export interface ChildHome {
  today: Array<ContentCard & { recommendation_id: string }>;
  media: MediaMap;
}

export type AIAudience = 'child' | 'parent';
export type TemplateStatus = 'draft' | 'approved' | 'retired';

export interface AITemplate {
  id: string;
  reason_code: ReasonCode;
  audience: AIAudience;
  locale: string;
  template_text: string;
  version: number;
  status: TemplateStatus;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AITemplateList {
  reasons: Array<{ code: ReasonCode; label: string }>;
  variables: Array<{ name: string; label: string }>;
  results: AITemplate[];
}

export interface AISetting {
  key: string;
  label: string;
  value: unknown;
  default: unknown;
  version: number;
  updated_at: string | null;
  updated_by: string | null;
}

export interface AIPreviewRec {
  rec_type: string;
  target_id: string;
  target_title: string;
  reason_code: ReasonCode;
  priority: number;
  data_sufficiency: DataSufficiency;
  explanation: string;
  explanation_source: 'template' | 'fallback';
}

export interface AIPreview {
  passed: boolean;
  template: AITemplate | null;
  scenarios: Array<{
    key: string;
    title: string;
    passed: boolean;
    problems: string[];
    parent: AIPreviewRec[];
    child: AIPreviewRec[];
  }>;
}
