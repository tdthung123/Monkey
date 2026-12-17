import { api } from './client';
import type {
  AdminDashboard,
  Category,
  ChildProfile,
  ChildSession,
  Classroom,
  CurriculumSource,
  Locale,
  Policies,
  PublicStats,
  TeacherProfile,
  TokenResponse,
  User,
} from './types';

const data = <T>(promise: Promise<{ data: T }>) => promise.then((response) => response.data);
const noRefresh = { skipAuthRefresh: true };

// --- Public ----------------------------------------------------------------------------
export const publicApi = {
  categories: () => data(api.get<Category[]>('/public/categories', noRefresh)),
  stats: () => data(api.get<PublicStats>('/public/stats', noRefresh)),
  curriculum: () => data(api.get<CurriculumSource[]>('/public/curriculum', noRefresh)),
  policies: () => data(api.get<Policies>('/legal/policies/current', noRefresh)),
};

// --- Auth ------------------------------------------------------------------------------
export interface SignupPayload {
  email: string;
  password: string;
  full_name: string;
  locale: Locale;
  accept_terms: boolean;
  accept_privacy_policy: boolean;
  terms_version: string;
  privacy_policy_version: string;
}

export const authApi = {
  login: (email: string, password: string) =>
    data(api.post<TokenResponse>('/auth/login', { email, password }, noRefresh)),
  logout: () => api.post('/auth/logout', null, noRefresh),
  registerParent: (payload: SignupPayload & { phone?: string }) =>
    data(api.post<User>('/auth/register/parent', payload, noRefresh)),
  registerTeacher: (payload: SignupPayload & { school_name: string; province: string }) =>
    data(api.post<User>('/auth/register/teacher', payload, noRefresh)),
  verifyEmail: (token: string) =>
    data(api.post<{ detail: string }>('/auth/verify-email', { token }, noRefresh)),
  resendVerification: (email: string) =>
    data(api.post<{ detail: string }>('/auth/verify-email/resend', { email }, noRefresh)),
  forgotPassword: (email: string) =>
    data(api.post<{ detail: string }>('/auth/password/forgot', { email }, noRefresh)),
  resetPassword: (uid: string, token: string, new_password: string) =>
    data(
      api.post<{ detail: string }>('/auth/password/reset', { uid, token, new_password }, noRefresh),
    ),
  parentGate: (pin: string) =>
    data(api.post<TokenResponse>('/auth/parent-gate', { pin }, noRefresh)),
};

// --- Signed-in areas -------------------------------------------------------------------
export const accountApi = {
  me: () => data(api.get<User>('/me')),
};

export const parentApi = {
  children: () => data(api.get<ChildProfile[]>('/children')),
  openChildMode: (childId: string) =>
    data(api.post<ChildSession>('/child-sessions', { child_id: childId })),
};

export const teacherApi = {
  profile: () => data(api.get<TeacherProfile>('/teacher/profile')),
  classrooms: () => data(api.get<Classroom[]>('/teacher/classrooms')),
};

export const adminApi = {
  dashboard: () => data(api.get<AdminDashboard>('/admin-api/dashboard')),
};

export const childApi = {
  categories: () => data(api.get<Category[]>('/child/categories')),
};
