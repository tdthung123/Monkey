import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';

import i18n from '@/i18n';
import { API, server } from '@/test/server';
import { errorBody, makeUser, tokens } from '@/test/utils';

import { api, refreshSession } from './client';
import { ApiError } from './errors';
import { session } from './session';

afterEach(() => {
  session.clearAccess();
  session.clearChild();
});

describe('api client', () => {
  it('sends the access token, the CSRF header and the UI language', async () => {
    session.setAccess('token-a');
    await i18n.changeLanguage('en');
    let seen: Headers | undefined;
    server.use(
      http.get(`${API}/me`, ({ request }) => {
        seen = request.headers;
        return HttpResponse.json(makeUser());
      }),
    );
    await api.get('/me');
    expect(seen?.get('authorization')).toBe('Bearer token-a');
    expect(seen?.get('x-requested-with')).toBe('XMLHttpRequest');
    expect(seen?.get('accept-language')).toBe('en');
  });

  it('refreshes once on 401 and retries with the new token', async () => {
    session.setAccess('expired');
    const refresh = vi.fn(() => HttpResponse.json(tokens(makeUser(), 'fresh')));
    server.use(
      http.post(`${API}/auth/refresh`, refresh),
      http.get(`${API}/me`, ({ request }) =>
        request.headers.get('authorization') === 'Bearer fresh'
          ? HttpResponse.json(makeUser())
          : HttpResponse.json(errorBody('not_authenticated', 'expired'), { status: 401 }),
      ),
    );
    const response = await api.get('/me');
    expect(response.data.email).toBe('parent@example.test');
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(session.getAccess()).toBe('fresh');
  });

  it('queues concurrent 401s behind a single refresh (the refresh token rotates)', async () => {
    session.setAccess('expired');
    const refresh = vi.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      return HttpResponse.json(tokens(makeUser(), 'fresh'));
    });
    server.use(
      http.post(`${API}/auth/refresh`, refresh),
      http.get(`${API}/children`, ({ request }) =>
        request.headers.get('authorization') === 'Bearer fresh'
          ? HttpResponse.json([])
          : HttpResponse.json(errorBody('not_authenticated', 'expired'), { status: 401 }),
      ),
    );
    await Promise.all([api.get('/children'), api.get('/children'), api.get('/children')]);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('signals session-expired when the refresh fails', async () => {
    session.setAccess('expired');
    const events: string[] = [];
    const off = session.on((event) => events.push(event));
    server.use(
      http.post(`${API}/auth/refresh`, () =>
        HttpResponse.json(errorBody('not_authenticated', 'x'), { status: 401 }),
      ),
      http.get(`${API}/me`, () =>
        HttpResponse.json(errorBody('not_authenticated', 'expired'), { status: 401 }),
      ),
    );
    await expect(api.get('/me')).rejects.toBeInstanceOf(ApiError);
    expect(events).toEqual(['session-expired']);
    expect(session.getAccess()).toBeNull();
    off();
  });

  it('signals child-mode-active when the backend refuses refresh during child mode', async () => {
    const events: string[] = [];
    const off = session.on((event) => events.push(event));
    server.use(
      http.post(`${API}/auth/refresh`, () =>
        HttpResponse.json(errorBody('conflict', 'x', { reason: 'child_mode_active' }), {
          status: 409,
        }),
      ),
      http.get(`${API}/me`, () =>
        HttpResponse.json(errorBody('not_authenticated', 'x'), { status: 401 }),
      ),
    );
    await expect(api.get('/me')).rejects.toBeInstanceOf(ApiError);
    expect(events).toEqual(['child-mode-active']);
    off();
  });

  it('uses the child token on /child/* and never refreshes it', async () => {
    session.setAccess('parent-token');
    session.setChild({
      token: 'child-token',
      expiresAt: Date.now() + 60_000,
      child: { id: 'c1', display_name: 'Bin', avatar_key: 'bear', effective_age_group: '4-5' },
    });
    const refresh = vi.fn(() => HttpResponse.json(tokens(makeUser())));
    let auth: string | null = null;
    const events: string[] = [];
    const off = session.on((event) => events.push(event));
    server.use(
      http.post(`${API}/auth/refresh`, refresh),
      http.get(`${API}/child/categories`, ({ request }) => {
        auth = request.headers.get('authorization');
        return HttpResponse.json(errorBody('not_authenticated', 'x'), { status: 401 });
      }),
    );
    await expect(api.get('/child/categories')).rejects.toBeInstanceOf(ApiError);
    expect(auth).toBe('Bearer child-token');
    expect(refresh).not.toHaveBeenCalled();
    expect(events).toEqual(['child-session-ended']);
    off();
  });

  it('refreshSession shares one request between callers', async () => {
    const refresh = vi.fn(() => HttpResponse.json(tokens(makeUser(), 'shared')));
    server.use(http.post(`${API}/auth/refresh`, refresh));
    const [a, b] = await Promise.all([refreshSession(), refreshSession()]);
    expect(a.access).toBe('shared');
    expect(b.access).toBe('shared');
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('ignores an expired stored child session', () => {
    session.setChild({
      token: 't',
      expiresAt: Date.now() - 1,
      child: { id: 'c1', display_name: 'Bin', avatar_key: 'bear', effective_age_group: null },
    });
    expect(session.getChild()).toBeNull();
  });
});
