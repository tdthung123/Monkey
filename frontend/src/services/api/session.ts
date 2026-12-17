/**
 * Where tokens live (doc 09 §9.4):
 * - the parent/teacher/admin access token: in memory only (lost on reload, rebuilt from the
 *   HttpOnly refresh cookie);
 * - the child token (scope=child, only valid on /child/*): kept in localStorage so a reload
 *   in child mode stays in child mode instead of landing in the parent area. The backend
 *   also refuses /auth/refresh while child mode is open, so the PIN gate is the only way out.
 */
import type { AgeGroup } from './types';

export interface ChildSummary {
  id: string;
  display_name: string;
  avatar_key: string;
  effective_age_group: AgeGroup | null;
}

export interface StoredChildSession {
  token: string;
  expiresAt: number;
  child: ChildSummary;
}

const CHILD_KEY = 'aikids.childSession';

let accessToken: string | null = null;

export type AuthEvent = 'session-expired' | 'child-session-ended' | 'child-mode-active';
const listeners = new Set<(event: AuthEvent) => void>();

export const session = {
  getAccess: () => accessToken,
  setAccess(token: string) {
    accessToken = token;
  },
  clearAccess() {
    accessToken = null;
  },

  getChild(): StoredChildSession | null {
    try {
      const raw = localStorage.getItem(CHILD_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as StoredChildSession;
      if (typeof parsed?.token !== 'string' || typeof parsed.expiresAt !== 'number') return null;
      if (parsed.expiresAt <= Date.now()) return null;
      return parsed;
    } catch {
      return null;
    }
  },
  setChild(value: StoredChildSession) {
    localStorage.setItem(CHILD_KEY, JSON.stringify(value));
  },
  clearChild() {
    localStorage.removeItem(CHILD_KEY);
  },

  on(listener: (event: AuthEvent) => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  emit(event: AuthEvent) {
    listeners.forEach((listener) => listener(event));
  },
};
