import { QueryClient } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { AppProviders } from '@/app/AppProviders';
import { routes } from '@/app/routes';
import type { Role, TokenResponse, User } from '@/services/api/types';

import { API, server } from './server';

export function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: '0193f0a0-0000-7000-8000-000000000001',
    email: 'parent@example.test',
    role: 'parent',
    full_name: 'Nguyễn Thị Lan',
    phone: null,
    locale: 'vi',
    is_email_verified: true,
    has_parent_pin: true,
    deletion_scheduled_at: null,
    admin_groups: [],
    mfa: null,
    created_at: '2026-12-01T08:00:00Z',
    ...overrides,
  };
}

export function tokens(user: User, access = 'access-1'): TokenResponse {
  return { access, access_expires_in: 900, user };
}

export function errorBody(code: string, message: string, details: Record<string, unknown> = {}) {
  return { error: { code, message, details, request_id: 'req-test-1' } };
}

/** Make /auth/refresh restore a signed-in session for `role` (or none). */
export function mockSession(role: Role | null, overrides: Partial<User> = {}) {
  server.use(
    http.post(`${API}/auth/refresh`, () =>
      role
        ? HttpResponse.json(tokens(makeUser({ role, ...overrides })))
        : HttpResponse.json(errorBody('not_authenticated', 'Phiên đăng nhập đã hết hạn.'), {
            status: 401,
          }),
    ),
  );
}

export function renderApp(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const view = render(
    <AppProviders queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return { ...view, router };
}
