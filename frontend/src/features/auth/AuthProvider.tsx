import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { useToast } from '@/design-system';
import { setLanguage } from '@/i18n';
import { refreshSession } from '@/services/api/client';
import { authApi, parentApi } from '@/services/api/endpoints';
import { toApiError } from '@/services/api/errors';
import { session } from '@/services/api/session';
import type { TokenResponse, User } from '@/services/api/types';

import { AuthContext, type AuthContextValue, type AuthState } from './auth-context';

function initialState(): AuthState {
  const child = session.getChild();
  return child ? { status: 'child', child: child.child } : { status: 'loading' };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { t } = useTranslation();
  const [state, setState] = useState<AuthState>(initialState);
  const statusRef = useRef(state.status);
  useEffect(() => {
    statusRef.current = state.status;
  }, [state.status]);

  const signedIn = useCallback((tokens: TokenResponse) => {
    session.setAccess(tokens.access);
    setLanguage(tokens.user.locale);
    setState({ status: 'authenticated', user: tokens.user });
    return tokens.user;
  }, []);

  // Rebuild the session from the refresh cookie on page load (the access token is memory-only).
  useEffect(() => {
    if (session.getChild()) return;
    session.clearChild();
    let active = true;
    refreshSession()
      .then((tokens) => {
        if (active) signedIn(tokens);
      })
      .catch((error: unknown) => {
        if (!active) return;
        const apiError = toApiError(error);
        setState(
          apiError.reason === 'child_mode_active'
            ? { status: 'child-locked' }
            : { status: 'anonymous' },
        );
      });
    return () => {
      active = false;
    };
  }, [signedIn]);

  useEffect(
    () =>
      session.on((event) => {
        if (event === 'session-expired') {
          queryClient.clear();
          if (statusRef.current === 'authenticated') {
            toast({ tone: 'info', message: t('auth.sessionExpired') });
          }
          setState({ status: 'anonymous' });
        } else {
          // Child token expired / rejected, or refresh refused because child mode is open.
          session.clearChild();
          queryClient.clear();
          setState({ status: 'child-locked' });
        }
      }),
    [queryClient, toast, t],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      state,
      async login(email, password) {
        const result = await authApi.login(email, password);
        if ('mfa_required' in result) return { mfaToken: result.mfa_token };
        queryClient.clear();
        return signedIn(result);
      },
      async loginMfa(mfaToken, code) {
        const tokens = await authApi.loginMfa(mfaToken, code);
        queryClient.clear();
        return signedIn(tokens);
      },
      async logout() {
        try {
          await authApi.logout();
        } catch {
          // Already signed out server-side; still clear the local session.
        }
        session.clearAccess();
        session.clearChild();
        queryClient.clear();
        setState({ status: 'anonymous' });
      },
      setUser(user: User) {
        setState({ status: 'authenticated', user });
      },
      async enterChildMode(childId) {
        const result = await parentApi.openChildMode(childId);
        const child = {
          id: result.child.id,
          display_name: result.child.display_name,
          avatar_key: result.child.avatar_key,
          effective_age_group: result.child.effective_age_group,
        };
        session.setChild({
          token: result.child_token,
          expiresAt: Date.now() + result.expires_in * 1000,
          child,
        });
        // The parent token must not be usable while the child holds the device.
        session.clearAccess();
        queryClient.clear();
        setState({ status: 'child', child });
      },
      async exitChildMode(pin) {
        const tokens = await authApi.parentGate(pin);
        session.clearChild();
        queryClient.clear();
        return signedIn(tokens);
      },
      abandonChildMode() {
        session.clearChild();
        session.clearAccess();
        queryClient.clear();
        setState({ status: 'anonymous' });
      },
    }),
    [state, queryClient, signedIn],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
