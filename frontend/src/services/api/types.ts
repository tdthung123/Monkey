// Shapes of the backend responses used by the frontend (see backend OpenAPI, /api/docs).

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
  created_at: string;
}

export interface TokenResponse {
  access: string;
  access_expires_in: number;
  user: User;
}

export interface PolicyDocument {
  version: string;
  url: string;
}

export interface Policies {
  terms: PolicyDocument;
  privacy_policy: PolicyDocument;
  consent_types: Array<{ code: string; label: string; policy_version: string | null }>;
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
