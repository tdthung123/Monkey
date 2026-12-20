import type {
  Achievements,
  Assignment,
  CategoryItems,
  ChildMe,
  EmotionsResponse,
  GameDetail,
  LessonDetail,
  MediaMap,
} from '@/features/learning/types';

import { api } from './client';
import type {
  AdminCategory,
  AdminChildAccess,
  AdminChildRow,
  AdminDashboard,
  AdminDataRequest,
  AdminEmotion,
  AdminEmotionActivity,
  AdminGameLevel,
  AdminLessonContent,
  AdminMedia,
  AdminSkill,
  AdminUser,
  AuditRow,
  ContentStatus,
  UsageReport,
  AssignmentInput,
  AssignmentResultRow,
  ClassroomInput,
  ClassroomInvitation,
  ClassroomMemberRow,
  ClassroomReport,
  TeacherAssignment,
  TeacherContentItem,
  AppNotification,
  AuthSessionInfo,
  MfaChallenge,
  MfaSetup,
  MfaStatus,
  AvatarOption,
  Category,
  ChildInput,
  ChildProfile,
  ClassroomPreview,
  Consent,
  ConnectInput,
  ConsentType,
  DataRequest,
  HomeActivity,
  Page,
  ParentInvitation,
  Period,
  ProgressSummary,
  ResultDetail,
  ResultRow,
  Scopes,
  SkillProgressRow,
  TeacherPermission,
  Timeseries,
  ChildSession,
  Classroom,
  CurriculumSource,
  Locale,
  Policies,
  PublicStats,
  TeacherProfile,
  TokenResponse,
  User,
  AIAudience,
  AIPreview,
  AISetting,
  AITemplate,
  AITemplateList,
  ChildHome,
  ReasonCode,
  RecommendationList,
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
    data(api.post<TokenResponse | MfaChallenge>('/auth/login', { email, password }, noRefresh)),
  loginMfa: (mfa_token: string, code: string) =>
    data(api.post<TokenResponse>('/auth/login/mfa', { mfa_token, code }, noRefresh)),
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
export const mfaApi = {
  status: () => data(api.get<MfaStatus>('/me/mfa')),
  setup: (password: string) => data(api.post<MfaSetup>('/me/mfa/setup', { password })),
  confirm: (code: string) =>
    data(api.post<{ recovery_codes: string[] }>('/me/mfa/confirm', { code })),
  regenerate: (password: string, code: string) =>
    data(api.post<{ recovery_codes: string[] }>('/me/mfa/recovery-codes', { password, code })),
  disable: (password: string, code: string) => api.post('/me/mfa/disable', { password, code }),
};

const id = encodeURIComponent;

export const accountApi = {
  me: () => data(api.get<User>('/me')),
  update: (payload: Partial<Pick<User, 'full_name' | 'phone' | 'locale'>>) =>
    data(api.patch<User>('/me', payload)),
  changePassword: (old_password: string, new_password: string) =>
    data(api.post<{ detail: string }>('/auth/password/change', { old_password, new_password })),
  setPin: (password: string, pin: string) =>
    data(api.put<{ detail: string }>('/me/parent-pin', { password, pin })),
  sessions: () =>
    data(api.get<Page<AuthSessionInfo>>('/auth/sessions', { params: { page_size: 50 } })),
  revokeSession: (sessionId: string) => api.delete(`/auth/sessions/${id(sessionId)}`),
  logoutAll: () => api.post('/auth/logout-all'),
  consents: () => data(api.get<Consent[]>('/me/consents')),
  grantConsent: (consent_type: ConsentType, policy_version: string, child_id?: string) =>
    data(api.post<Consent>('/me/consents', { consent_type, policy_version, child_id })),
  withdrawConsent: (consentId: string) =>
    data(api.post<Consent>(`/me/consents/${id(consentId)}/withdraw`)),
  dataRequests: () =>
    data(api.get<Page<DataRequest>>('/me/data-requests', { params: { page_size: 50 } })),
  requestExport: (password: string) =>
    data(api.post<DataRequest>('/me/data-requests', { request_type: 'export', password })),
  cancelDataRequest: (requestId: string) =>
    data(api.post<DataRequest>(`/me/data-requests/${id(requestId)}/cancel`)),
  downloadExport: (requestId: string) =>
    data(api.get<Blob>(`/me/data-requests/${id(requestId)}/download`, { responseType: 'blob' })),
  deleteAccount: (password: string) => data(api.delete<DataRequest>('/me', { data: { password } })),
  notifications: (page = 1) =>
    data(
      api.get<Page<AppNotification> & { unread_count: number }>('/notifications', {
        params: { page },
      }),
    ),
  readNotification: (notificationId: string) =>
    api.post(`/notifications/${id(notificationId)}/read`),
  readAllNotifications: () => api.post('/notifications/read-all'),
};

export interface RangeParams {
  from?: string;
  to?: string;
}

export const progressApi = {
  summary: (childId: string, range: RangeParams = {}) =>
    data(api.get<ProgressSummary>(`/children/${id(childId)}/progress/summary`, { params: range })),
  skills: (childId: string, category?: string) =>
    data(
      api.get<SkillProgressRow[]>(`/children/${id(childId)}/progress/skills`, {
        params: category ? { category } : {},
      }),
    ),
  timeseries: (childId: string, params: RangeParams & { period: Period; skill?: string }) =>
    data(api.get<Timeseries>(`/children/${id(childId)}/progress/timeseries`, { params })),
  results: (
    childId: string,
    params: RangeParams & { type?: 'lesson' | 'game'; category?: string; page?: number },
  ) => data(api.get<Page<ResultRow>>(`/children/${id(childId)}/results`, { params })),
  result: (childId: string, resultId: number) =>
    data(api.get<ResultDetail>(`/children/${id(childId)}/results/${resultId}`)),
};

export const parentApi = {
  children: () => data(api.get<ChildProfile[]>('/children')),
  deletedChildren: () =>
    data(api.get<ChildProfile[]>('/children', { params: { include_deleted: 'true' } })),
  child: (childId: string) => data(api.get<ChildProfile>(`/children/${id(childId)}`)),
  createChild: (payload: ChildInput) => data(api.post<ChildProfile>('/children', payload)),
  updateChild: (childId: string, payload: Partial<ChildInput>) =>
    data(api.patch<ChildProfile>(`/children/${id(childId)}`, payload)),
  setGoals: (childId: string, category_codes: string[]) =>
    data(api.put<ChildProfile>(`/children/${id(childId)}/goals`, { category_codes })),
  deleteChild: (childId: string, permanent = false) =>
    api.delete(`/children/${id(childId)}`, { params: permanent ? { permanent: 'true' } : {} }),
  restoreChild: (childId: string) =>
    data(api.post<ChildProfile>(`/children/${id(childId)}/restore`)),
  avatars: () => data(api.get<AvatarOption[]>('/avatars')),
  openChildMode: (childId: string) =>
    data(api.post<ChildSession>('/child-sessions', { child_id: childId })),
  homeActivities: (params: {
    category?: string;
    age_group?: string;
    search?: string;
    page?: number;
  }) => data(api.get<Page<HomeActivity>>('/home-activities', { params })),
  homeActivity: (activityId: string) =>
    data(api.get<HomeActivity>(`/home-activities/${id(activityId)}`)),
  invitations: (token?: string) =>
    data(api.get<ParentInvitation[]>('/parent/invitations', { params: token ? { token } : {} })),
  acceptInvitation: (invitationId: string, payload: ConnectInput) =>
    data(
      api.post<{ permission_id: string }>(
        `/parent/invitations/${id(invitationId)}/accept`,
        payload,
      ),
    ),
  rejectInvitation: (invitationId: string) =>
    api.post(`/parent/invitations/${id(invitationId)}/reject`),
  previewJoin: (code: string) =>
    data(api.post<ClassroomPreview>('/parent/classrooms/join', { code })),
  confirmJoin: (code: string, payload: ConnectInput) =>
    data(
      api.post<{ permission_id: string }>('/parent/classrooms/join/confirm', {
        code,
        ...payload,
      }),
    ),
  permissions: () => data(api.get<TeacherPermission[]>('/parent/teacher-permissions')),
  updatePermission: (permissionId: string, scopes: Scopes) =>
    data(api.patch<TeacherPermission>(`/parent/teacher-permissions/${id(permissionId)}`, scopes)),
  revokePermission: (permissionId: string) =>
    api.post(`/parent/teacher-permissions/${id(permissionId)}/revoke`),
};

export const teacherApi = {
  profile: () => data(api.get<TeacherProfile>('/teacher/profile')),
  updateProfile: (input: { school_name?: string; province?: string }) =>
    data(api.patch<TeacherProfile>('/teacher/profile', input)),
  classrooms: () => data(api.get<Classroom[]>('/teacher/classrooms')),
  classroom: (classroomId: string) =>
    data(api.get<Classroom>(`/teacher/classrooms/${id(classroomId)}`)),
  createClassroom: (input: ClassroomInput) =>
    data(api.post<Classroom>('/teacher/classrooms', input)),
  updateClassroom: (classroomId: string, input: ClassroomInput) =>
    data(api.patch<Classroom>(`/teacher/classrooms/${id(classroomId)}`, input)),
  archiveClassroom: (classroomId: string) => api.delete(`/teacher/classrooms/${id(classroomId)}`),
  rotateJoinCode: (classroomId: string, enabled?: boolean) =>
    data(
      api.post<Classroom>(
        `/teacher/classrooms/${id(classroomId)}/join-code/rotate`,
        enabled === undefined ? {} : { enabled },
      ),
    ),
  invitations: (classroomId: string) =>
    data(api.get<ClassroomInvitation[]>(`/teacher/classrooms/${id(classroomId)}/invitations`)),
  invite: (classroomId: string, input: { parent_email: string; child_hint?: string }) =>
    data(
      api.post<ClassroomInvitation>(`/teacher/classrooms/${id(classroomId)}/invitations`, input),
    ),
  cancelInvitation: (invitationId: string) =>
    data(api.post<ClassroomInvitation>(`/teacher/invitations/${id(invitationId)}/cancel`)),
  members: (classroomId: string) =>
    data(api.get<ClassroomMemberRow[]>(`/teacher/classrooms/${id(classroomId)}/members`)),
  removeMember: (classroomId: string, memberId: string) =>
    api.delete(`/teacher/classrooms/${id(classroomId)}/members/${id(memberId)}`),
  assignments: (classroomId: string) =>
    data(api.get<TeacherAssignment[]>(`/teacher/classrooms/${id(classroomId)}/assignments`)),
  createAssignment: (classroomId: string, input: AssignmentInput) =>
    data(api.post<TeacherAssignment>(`/teacher/classrooms/${id(classroomId)}/assignments`, input)),
  updateAssignment: (
    assignmentId: string,
    input: { note?: string; due_date?: string | null; status?: 'closed' },
  ) => data(api.patch<TeacherAssignment>(`/teacher/assignments/${id(assignmentId)}`, input)),
  assignmentResults: (assignmentId: string) =>
    data(api.get<AssignmentResultRow[]>(`/teacher/assignments/${id(assignmentId)}/results`)),
  report: (classroomId: string) =>
    data(api.get<ClassroomReport>(`/teacher/classrooms/${id(classroomId)}/report`)),
  content: (params: { type?: string; category?: string; age_group?: string; search?: string }) =>
    data(api.get<{ items: TeacherContentItem[]; media: MediaMap }>('/teacher/content', { params })),
  lessonPreview: (lessonId: string) =>
    data(api.get<LessonDetail>(`/teacher/content/lesson/${id(lessonId)}`)),
  gamePreview: (gameId: string) => data(api.get<GameDetail>(`/teacher/content/game/${id(gameId)}`)),
};

type Query = Record<string, string | number | boolean | undefined>;
const A = '/admin-api';

/** Lessons, games and home activities share list / detail / workflow endpoints. */
export type ContentKind = 'lessons' | 'games' | 'home-activities';
export type WorkflowAction = 'submit-review' | 'approve' | 'reject' | 'archive';

export const adminApi = {
  aiTemplates: () => data(api.get<AITemplateList>(`${A}/ai/templates`)),
  createAiTemplate: (payload: {
    reason_code: ReasonCode;
    audience: AIAudience;
    template_text: string;
  }) => data(api.post<AITemplate>(`${A}/ai/templates`, payload)),
  updateAiTemplate: (templateId: string, template_text: string) =>
    data(api.patch<AITemplate>(`${A}/ai/templates/${id(templateId)}`, { template_text })),
  deleteAiTemplate: (templateId: string) => api.delete(`${A}/ai/templates/${id(templateId)}`),
  aiTemplateAction: (templateId: string, action: 'approve' | 'retire') =>
    data(api.post<AITemplate>(`${A}/ai/templates/${id(templateId)}/${action}`)),
  aiSettings: () => data(api.get<{ results: AISetting[] }>(`${A}/ai/settings`)),
  setAiSetting: (key: string, value: unknown) =>
    data(api.post<{ results: AISetting[] }>(`${A}/ai/settings`, { key, value })),
  aiPreview: (payload: { settings?: Record<string, unknown>; template_id?: string } = {}) =>
    data(api.post<AIPreview>(`${A}/ai/preview`, payload)),
  dashboard: () => data(api.get<AdminDashboard>(`${A}/dashboard`)),
  users: (params: Query) => data(api.get<Page<AdminUser>>(`${A}/users`, { params })),
  user: (userId: string) => data(api.get<AdminUser>(`${A}/users/${id(userId)}`)),
  setUserActive: (userId: string, isActive: boolean, reason: string) =>
    data(api.patch<AdminUser>(`${A}/users/${id(userId)}`, { is_active: isActive, reason })),
  verifyTeacher: (userId: string, decision: 'verify' | 'reject') =>
    data(api.post<AdminUser>(`${A}/teachers/${id(userId)}/${decision}`)),
  children: (params: Query) => data(api.get<Page<AdminChildRow>>(`${A}/children`, { params })),
  childAccess: (childId: string, reason: string) =>
    data(api.post<AdminChildAccess>(`${A}/children/${id(childId)}/access`, { reason })),
  categories: () => data(api.get<AdminCategory[]>(`${A}/categories`)),
  saveCategory: (input: Partial<AdminCategory>, categoryId?: string) =>
    data(
      categoryId
        ? api.patch<AdminCategory>(`${A}/categories/${id(categoryId)}`, input)
        : api.post<AdminCategory>(`${A}/categories`, input),
    ),
  deleteCategory: (categoryId: string) => api.delete(`${A}/categories/${id(categoryId)}`),
  skills: () => data(api.get<AdminSkill[]>(`${A}/skills`)),
  saveSkill: (input: Partial<AdminSkill>, skillId?: string) =>
    data(
      skillId
        ? api.patch<AdminSkill>(`${A}/skills/${id(skillId)}`, input)
        : api.post<AdminSkill>(`${A}/skills`, input),
    ),
  deleteSkill: (skillId: string) => api.delete(`${A}/skills/${id(skillId)}`),
  contentList: <T>(kind: ContentKind, params: Query) =>
    data(api.get<Page<T>>(`${A}/${kind}`, { params })),
  content: <T>(kind: ContentKind, objectId: string) =>
    data(api.get<T>(`${A}/${kind}/${id(objectId)}`)),
  saveContent: <T>(kind: ContentKind, input: Record<string, unknown>, objectId?: string) =>
    data(
      objectId
        ? api.patch<T>(`${A}/${kind}/${id(objectId)}`, input)
        : api.post<T>(`${A}/${kind}`, input),
    ),
  deleteContent: (kind: ContentKind, objectId: string) =>
    api.delete(`${A}/${kind}/${id(objectId)}`),
  workflow: (kind: ContentKind, objectId: string, action: WorkflowAction) =>
    data(api.post<{ id: string; status: ContentStatus }>(`${A}/${kind}/${id(objectId)}/${action}`)),
  saveLessonContent: (lessonId: string, input: Partial<AdminLessonContent>, contentId?: string) =>
    data(
      contentId
        ? api.patch<AdminLessonContent>(
            `${A}/lessons/${id(lessonId)}/contents/${id(contentId)}`,
            input,
          )
        : api.post<AdminLessonContent>(`${A}/lessons/${id(lessonId)}/contents`, input),
    ),
  deleteLessonContent: (lessonId: string, contentId: string) =>
    api.delete(`${A}/lessons/${id(lessonId)}/contents/${id(contentId)}`),
  saveGameLevel: (gameId: string, input: Partial<AdminGameLevel>, levelId?: string) =>
    data(
      levelId
        ? api.patch<AdminGameLevel>(`${A}/games/${id(gameId)}/levels/${id(levelId)}`, input)
        : api.post<AdminGameLevel>(`${A}/games/${id(gameId)}/levels`, input),
    ),
  deleteGameLevel: (gameId: string, levelId: string) =>
    api.delete(`${A}/games/${id(gameId)}/levels/${id(levelId)}`),
  emotions: () => data(api.get<AdminEmotion[]>(`${A}/emotions`)),
  saveEmotion: (emotionId: string, input: Partial<AdminEmotion>) =>
    data(api.patch<AdminEmotion>(`${A}/emotions/${id(emotionId)}`, input)),
  emotionActivities: () => data(api.get<AdminEmotionActivity[]>(`${A}/emotion-activities`)),
  saveEmotionActivity: (input: AdminEmotionActivity, existing: boolean) =>
    data(
      existing
        ? api.patch<AdminEmotionActivity>(`${A}/emotion-activities/${id(input.lesson)}`, input)
        : api.post<AdminEmotionActivity>(`${A}/emotion-activities`, input),
    ),
  deleteEmotionActivity: (lessonId: string) =>
    api.delete(`${A}/emotion-activities/${id(lessonId)}`),
  media: (params: Query) => data(api.get<Page<AdminMedia>>(`${A}/media`, { params })),
  mediaDetail: (mediaId: string) => data(api.get<AdminMedia>(`${A}/media/${id(mediaId)}`)),
  uploadMedia: (form: FormData) =>
    data(api.post<AdminMedia & { reused: boolean }>(`${A}/media`, form)),
  deleteMedia: (mediaId: string) => api.delete(`${A}/media/${id(mediaId)}`),
  dataRequests: (params: Query) =>
    data(api.get<AdminDataRequest[]>(`${A}/data-requests`, { params })),
  processDataRequest: (requestId: string) =>
    data(
      api.post<{ processed: boolean; status: string }>(
        `${A}/data-requests/${id(requestId)}/process`,
      ),
    ),
  auditLogs: (params: Query) => data(api.get<Page<AuditRow>>(`${A}/audit-logs`, { params })),
  usage: () => data(api.get<UsageReport>(`${A}/reports/usage`)),
};

export const childApi = {
  me: () => data(api.get<ChildMe>('/child/me')),
  categories: () => data(api.get<Category[]>('/child/categories')),
  categoryItems: (code: string) =>
    data(api.get<CategoryItems>(`/child/categories/${encodeURIComponent(code)}/items`)),
  lesson: (id: string) => data(api.get<LessonDetail>(`/child/lessons/${encodeURIComponent(id)}`)),
  game: (id: string) => data(api.get<GameDetail>(`/child/games/${encodeURIComponent(id)}`)),
  startGameSession: (gameId: string, levelId: string) =>
    data(
      api.post<{ id: string; status: string }>('/child/game-sessions', {
        game_id: gameId,
        level_id: levelId,
      }),
    ),
  abandonGameSession: (sessionId: string) =>
    data(
      api.patch(`/child/game-sessions/${encodeURIComponent(sessionId)}`, { status: 'abandoned' }),
    ),
  emotions: () => data(api.get<EmotionsResponse>('/child/emotions')),
  achievements: () => data(api.get<Achievements>('/child/achievements')),
  assignments: () => data(api.get<Assignment[]>('/child/assignments')),
  home: () => data(api.get<ChildHome>('/child/home')),
};

export const recommendationApi = {
  list: (childId: string) =>
    data(api.get<RecommendationList>(`/children/${id(childId)}/recommendations`)),
  setStatus: (childId: string, recId: string, status: 'dismissed' | 'done') =>
    data(
      api.patch<{ id: string; status: string }>(
        `/children/${id(childId)}/recommendations/${id(recId)}`,
        { status },
      ),
    ),
  refresh: (childId: string) =>
    data(api.post<RecommendationList>(`/children/${id(childId)}/recommendations/refresh`)),
};
