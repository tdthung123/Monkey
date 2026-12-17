import { useCurrentUser } from '@/features/auth/auth-context';
import type { ContentKind } from '@/services/api/endpoints';
import type { AdminGroup, ContentStatus } from '@/services/api/types';

/** Mirrors the backend rule (apps/admin_api/permissions.py): Super Admin may do everything. */
export function useAdminAccess() {
  const user = useCurrentUser();
  const groups = new Set<AdminGroup>(user.admin_groups ?? []);
  const can = (...allowed: AdminGroup[]) =>
    groups.has('super_admin') || allowed.some((g) => groups.has(g));
  return { userId: user.id, groups, can, isSuper: groups.has('super_admin') };
}

export const STATUS_TONE: Record<ContentStatus, 'neutral' | 'info' | 'success' | 'warning'> = {
  draft: 'neutral',
  in_review: 'warning',
  published: 'success',
  archived: 'neutral',
};

export const ageText = (min: number, max: number) =>
  `${Math.floor(min / 12)}–${Math.ceil(max / 12)}`;

/** Parses JSON typed by an editor; returns the value or the parser's message. */
export function parseJson(text: string): { value?: unknown; error?: string } {
  try {
    return { value: JSON.parse(text) };
  } catch (error) {
    return { error: (error as Error).message };
  }
}

/** Server validation errors come as {field: [messages]} or nested; flatten for display. */
export function flattenDetails(details: unknown, prefix = ''): string[] {
  if (details == null) return [];
  if (typeof details === 'string') return [prefix ? `${prefix}: ${details}` : details];
  if (Array.isArray(details)) return details.flatMap((d) => flattenDetails(d, prefix));
  if (typeof details === 'object') {
    return Object.entries(details as Record<string, unknown>).flatMap(([k, v]) =>
      flattenDetails(v, prefix ? `${prefix}.${k}` : k),
    );
  }
  return [String(details)];
}

export const CONTENT_PATHS: Record<ContentKind, string> = {
  lessons: '/quan-tri/bai-hoc',
  games: '/quan-tri/tro-choi',
  'home-activities': '/quan-tri/hoat-dong-tai-nha',
};

/** URL slug from a Vietnamese title: "Đếm hình tròn" → "dem-hinh-tron". */
export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}
