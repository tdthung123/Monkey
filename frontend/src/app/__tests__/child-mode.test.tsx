import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { session } from '@/services/api/session';
import { API, server } from '@/test/server';
import { errorBody, makeUser, mockSession, renderApp, tokens } from '@/test/utils';

const CHILD = {
  id: '0193f0a0-0000-7000-8000-0000000000c1',
  display_name: 'Bin',
  birth_month: '2022-05-01',
  age_group: null,
  age_group_overridden: false,
  effective_age_group: '4-5',
  avatar_key: 'bear',
  daily_minutes_limit: 20,
  allow_adjacent_age: false,
  status: 'active',
  goals: [],
  created_at: '2026-12-01T08:00:00Z',
  updated_at: '2026-12-01T08:00:00Z',
  deleted_at: null,
};

const CATEGORIES = [
  { code: 'letters', name: 'Chữ cái', description: '', icon_key: 'letters', color_token: 'sky' },
  { code: 'math', name: 'Toán học cơ bản', description: '', icon_key: 'math', color_token: 'mint' },
];

async function enterPin(digits: string) {
  const user = userEvent.setup();
  for (const digit of digits) await user.click(screen.getByRole('button', { name: digit }));
  await user.click(screen.getByRole('button', { name: 'OK' }));
}

describe('child mode', () => {
  it('opens child mode from S-33 and drops the parent token', async () => {
    mockSession('parent');
    server.use(
      http.get(`${API}/children`, () => HttpResponse.json([CHILD])),
      http.post(`${API}/child-sessions`, () =>
        HttpResponse.json(
          { child_token: 'child-jwt', expires_in: 14400, child: CHILD },
          { status: 201 },
        ),
      ),
      http.get(`${API}/child/categories`, ({ request }) =>
        request.headers.get('authorization') === 'Bearer child-jwt'
          ? HttpResponse.json(CATEGORIES)
          : HttpResponse.json(errorBody('not_authenticated', 'x'), { status: 401 }),
      ),
    );
    const { router } = renderApp('/phu-huynh/cho-be-hoc');
    await userEvent.setup().click(await screen.findByRole('button', { name: /Bin/ }));
    expect(await screen.findByText('Chào Bin!')).toBeInTheDocument();
    expect(await screen.findByText('Toán học cơ bản')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/be');
    expect(session.getAccess()).toBeNull();
    expect(session.getChild()?.token).toBe('child-jwt');
  });

  it('explains why child mode cannot open (no PIN yet)', async () => {
    mockSession('parent');
    server.use(
      http.get(`${API}/children`, () => HttpResponse.json([CHILD])),
      http.post(`${API}/child-sessions`, () =>
        HttpResponse.json(errorBody('conflict', 'Hãy đặt mã PIN.', { reason: 'pin_required' }), {
          status: 409,
        }),
      ),
    );
    renderApp('/phu-huynh/cho-be-hoc');
    await userEvent.setup().click(await screen.findByRole('button', { name: /Bin/ }));
    expect(
      await screen.findByText('Bạn cần đặt mã PIN phụ huynh trước khi mở chế độ trẻ.'),
    ).toBeInTheDocument();
  });

  it('stays in child mode after a reload without asking for parent tokens', async () => {
    const refresh = vi.fn(() => HttpResponse.json(tokens(makeUser())));
    session.setChild({
      token: 'child-jwt',
      expiresAt: Date.now() + 3_600_000,
      child: { id: CHILD.id, display_name: 'Bin', avatar_key: 'bear', effective_age_group: '4-5' },
    });
    server.use(
      http.post(`${API}/auth/refresh`, refresh),
      http.get(`${API}/child/categories`, () => HttpResponse.json(CATEGORIES)),
    );
    const { router } = renderApp('/phu-huynh');
    expect(await screen.findByText('Chào Bin!')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/be');
    expect(refresh).not.toHaveBeenCalled();
  });

  it('shows the PIN gate when the backend says child mode is open in this browser', async () => {
    server.use(
      http.post(`${API}/auth/refresh`, () =>
        HttpResponse.json(errorBody('conflict', 'x', { reason: 'child_mode_active' }), {
          status: 409,
        }),
      ),
    );
    const { router } = renderApp('/phu-huynh');
    expect(await screen.findByText('Dành cho người lớn')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/be');
  });

  it('exits with the parent PIN and shows wrong-PIN messages', async () => {
    session.setChild({
      token: 'child-jwt',
      expiresAt: Date.now() + 3_600_000,
      child: { id: CHILD.id, display_name: 'Bin', avatar_key: 'bear', effective_age_group: '4-5' },
    });
    server.use(
      http.get(`${API}/child/categories`, () => HttpResponse.json(CATEGORIES)),
      http.get(`${API}/children`, () => HttpResponse.json([CHILD])),
      http.post(`${API}/auth/parent-gate`, async ({ request }) => {
        const { pin } = (await request.json()) as { pin: string };
        return pin === '2580'
          ? HttpResponse.json(tokens(makeUser(), 'parent-again'))
          : HttpResponse.json(
              errorBody('validation_error', 'Dữ liệu không hợp lệ.', {
                pin: ['Mã PIN không đúng.'],
              }),
              { status: 400 },
            );
      }),
    );
    const { router } = renderApp('/be');
    await userEvent
      .setup()
      .click(await screen.findByRole('button', { name: 'Thoát (dành cho người lớn)' }));

    await enterPin('1111');
    expect(await screen.findByText('Mã PIN không đúng.')).toBeInTheDocument();

    await enterPin('2580');
    await waitFor(() => expect(router.state.location.pathname).toBe('/phu-huynh'));
    expect(session.getChild()).toBeNull();
    expect(session.getAccess()).toBe('parent-again');
  });
});
