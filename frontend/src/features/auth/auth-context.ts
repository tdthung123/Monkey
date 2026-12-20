import { createContext, useContext } from 'react';

import type { ChildSummary } from '@/services/api/session';
import type { Role, User } from '@/services/api/types';

export type AuthState =
  | { status: 'loading' }
  | { status: 'anonymous' }
  | { status: 'authenticated'; user: User }
  | { status: 'child'; child: ChildSummary }
  /** Child mode is open for this browser's login session but this tab has no child token:
   * only the parent PIN gate can continue. */
  | { status: 'child-locked' };

export interface AuthContextValue {
  state: AuthState;
  /** A user, or `{ mfaToken }` when an admin must enter a 2FA code next (loginMfa). */
  login: (email: string, password: string) => Promise<User | { mfaToken: string }>;
  loginMfa: (mfaToken: string, code: string) => Promise<User>;
  logout: () => Promise<void>;
  setUser: (user: User) => void;
  enterChildMode: (childId: string) => Promise<void>;
  exitChildMode: (pin: string) => Promise<User>;
  /** Forgotten PIN: drop the child session here and sign in again with the password. */
  abandonChildMode: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}

export function useCurrentUser(): User {
  const { state } = useAuth();
  if (state.status !== 'authenticated') throw new Error('No signed-in user');
  return state.user;
}

export const HOME_BY_ROLE: Record<Role, string> = {
  parent: '/phu-huynh',
  teacher: '/giao-vien',
  admin: '/quan-tri',
};

export const CHILD_HOME = '/be';

/** Only same-site relative paths are accepted as a post-login redirect (no open redirect). */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) {
    return null;
  }
  return next;
}
