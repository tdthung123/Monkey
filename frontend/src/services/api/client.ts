import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';

import i18n from '@/i18n';
import { config } from '@/lib/config';

import { toApiError } from './errors';
import { session } from './session';
import type { TokenResponse } from './types';

declare module 'axios' {
  interface AxiosRequestConfig {
    /** Do not try /auth/refresh when this request gets a 401 (login, refresh, PIN gate...). */
    skipAuthRefresh?: boolean;
    _retried?: boolean;
  }
}

export const api = axios.create({
  baseURL: config.apiBaseUrl,
  // Sends the HttpOnly refresh cookie to /api/v1/auth/* (it is scoped to that path).
  withCredentials: true,
  timeout: 20_000,
  headers: {
    Accept: 'application/json',
    // Required by the backend on cookie-authenticated endpoints (CSRF defence).
    'X-Requested-With': 'XMLHttpRequest',
  },
});

const isChildUrl = (url?: string) => !!url && /^\/?child\//.test(url);

api.interceptors.request.use((cfg: InternalAxiosRequestConfig) => {
  const token = isChildUrl(cfg.url) ? session.getChild()?.token : session.getAccess();
  if (token) cfg.headers.set('Authorization', `Bearer ${token}`);
  else cfg.headers.delete('Authorization');
  cfg.headers.set('Accept-Language', i18n.resolvedLanguage ?? 'vi');
  return cfg;
});

let refreshing: Promise<TokenResponse> | null = null;

/**
 * Exchange the refresh cookie for a new access token. Single flight: concurrent callers
 * (several 401s at once, React StrictMode double effects) share one request, because the
 * backend rotates the refresh token on every call.
 */
export function refreshSession(): Promise<TokenResponse> {
  if (!refreshing) {
    refreshing = api
      .post<TokenResponse>('/auth/refresh', null, { skipAuthRefresh: true })
      .then((response) => {
        session.setAccess(response.data.access);
        return response.data;
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

api.interceptors.response.use(undefined, async (error: AxiosError) => {
  const cfg = error.config;
  if (error.response?.status === 401 && cfg && !cfg.skipAuthRefresh && !cfg._retried) {
    if (isChildUrl(cfg.url)) {
      // Child token expired or child mode was closed elsewhere: back to the PIN gate.
      session.emit('child-session-ended');
      throw toApiError(error);
    }
    cfg._retried = true;
    try {
      await refreshSession();
    } catch (refreshError) {
      const apiError = toApiError(refreshError);
      session.clearAccess();
      session.emit(
        apiError.reason === 'child_mode_active' ? 'child-mode-active' : 'session-expired',
      );
      throw toApiError(error);
    }
    return api(cfg);
  }
  throw toApiError(error);
});
