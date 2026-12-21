import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { API, server } from '@/test/server';
import { errorBody, makeUser, mockSession, renderApp, tokens } from '@/test/utils';

const POLICIES = {
  terms: { version: '1.0', url: 'http://localhost:5173/dieu-khoan' },
  privacy_policy: { version: '1.0', url: 'http://localhost:5173/chinh-sach-quyen-rieng-tu' },
  consent_types: [],
  controller: {
    name: '',
    address: '',
    email: '',
    dpo_name: '',
    dpo_email: '',
    hosting_location: 'Việt Nam',
    processors: [],
  },
};

describe('route guards', () => {
  it('sends an anonymous visitor to the login page and back after signing in', async () => {
    mockSession(null);
    server.use(
      http.post(`${API}/auth/login`, () => HttpResponse.json(tokens(makeUser()))),
      http.get(`${API}/children`, () => HttpResponse.json([])),
    );
    const { router } = renderApp('/phu-huynh/cho-be-hoc');
    expect(await screen.findByRole('heading', { name: 'Đăng nhập' })).toBeInTheDocument();
    expect(router.state.location.search).toBe(
      `?next=${encodeURIComponent('/phu-huynh/cho-be-hoc')}`,
    );

    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Email'), 'parent@example.test');
    await user.type(screen.getByLabelText('Mật khẩu'), 'mat-khau-dai');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/phu-huynh/cho-be-hoc'));
  });

  it('ignores an external "next" after login (no open redirect)', async () => {
    mockSession(null);
    server.use(
      http.post(`${API}/auth/login`, () => HttpResponse.json(tokens(makeUser()))),
      http.get(`${API}/children`, () => HttpResponse.json([])),
    );
    const { router } = renderApp('/dang-nhap?next=//evil.example');
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Email'), 'parent@example.test');
    await user.type(screen.getByLabelText('Mật khẩu'), 'mat-khau-dai');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/phu-huynh'));
  });

  it('keeps each role in its own area', async () => {
    mockSession('teacher');
    server.use(
      http.get(`${API}/teacher/profile`, () =>
        HttpResponse.json({
          email: 't@example.test',
          full_name: 'Cô Mai',
          school_name: 'MN Hoa Sen',
          province: 'Hà Nội',
          verification_status: 'pending',
          verified_at: null,
          created_at: '2026-12-01T08:00:00Z',
        }),
      ),
    );
    const { router } = renderApp('/phu-huynh');
    // parent area -> teacher home -> not verified yet -> S-16
    expect(await screen.findByText('Tài khoản đang chờ xác minh')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/giao-vien/cho-xac-minh');
  });

  it('shows the admin dashboard from real counters', async () => {
    mockSession('admin');
    server.use(
      http.get(`${API}/admin-api/dashboard`, () =>
        HttpResponse.json({
          users: { parent: 12, teacher: 3, admin: 1 },
          children: 15,
          results_last_7_days: 40,
          teachers_pending_verification: 2,
          open_data_requests: 0,
          content: { lessons: 5, games: 1, home_activities: 4, in_review: 2 },
        }),
      ),
    );
    renderApp('/quan-tri');
    const card = (await screen.findByText('Giáo viên chờ xác minh')).parentElement!;
    expect(within(card).getByText('2')).toBeInTheDocument();
  });

  it('redirects a signed-in user away from the login page', async () => {
    mockSession('parent');
    server.use(http.get(`${API}/children`, () => HttpResponse.json([])));
    const { router } = renderApp('/dang-nhap');
    expect(await screen.findByText('Chưa có hồ sơ bé nào')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/phu-huynh');
  });
});

describe('login', () => {
  it('shows the backend message for wrong credentials', async () => {
    mockSession(null);
    server.use(
      http.post(`${API}/auth/login`, () =>
        HttpResponse.json(errorBody('not_authenticated', 'Email hoặc mật khẩu không đúng.'), {
          status: 401,
        }),
      ),
    );
    renderApp('/dang-nhap');
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Email'), 'parent@example.test');
    await user.type(screen.getByLabelText('Mật khẩu'), 'sai-mat-khau');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Email hoặc mật khẩu không đúng.');
  });

  it('validates the email before calling the API', async () => {
    mockSession(null);
    renderApp('/dang-nhap');
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Email'), 'not-an-email');
    await user.type(screen.getByLabelText('Mật khẩu'), 'x');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    expect(await screen.findByText('Email chưa đúng định dạng.')).toBeInTheDocument();
  });
});

describe('parent signup (S-11)', () => {
  it('does not pre-tick consent and sends the current policy versions', async () => {
    mockSession(null);
    const body = vi.fn();
    server.use(
      http.get(`${API}/legal/policies/current`, () => HttpResponse.json(POLICIES)),
      http.post(`${API}/auth/register/parent`, async ({ request }) => {
        body(await request.json());
        return HttpResponse.json(makeUser({ is_email_verified: false }), { status: 201 });
      }),
    );
    const { router } = renderApp('/dang-ky');
    const user = userEvent.setup();
    const terms = await screen.findByRole('checkbox', { name: /Điều khoản sử dụng/ });
    const privacy = screen.getByRole('checkbox', { name: /Chính sách quyền riêng tư/ });
    expect(terms).not.toBeChecked();
    expect(privacy).not.toBeChecked();

    await user.type(screen.getByLabelText('Họ và tên'), 'Nguyễn Thị Lan');
    await user.type(screen.getByLabelText('Email'), 'lan@example.test');
    await user.type(screen.getByLabelText('Mật khẩu'), 'mot-mat-khau-dai');
    await user.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));
    expect(await screen.findByText('Bạn cần đồng ý Điều khoản sử dụng.')).toBeInTheDocument();
    expect(body).not.toHaveBeenCalled();

    await user.click(terms);
    await user.click(privacy);
    await user.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/kiem-tra-email'));
    expect(body).toHaveBeenCalledWith({
      email: 'lan@example.test',
      password: 'mot-mat-khau-dai',
      full_name: 'Nguyễn Thị Lan',
      locale: 'vi',
      accept_terms: true,
      accept_privacy_policy: true,
      terms_version: '1.0',
      privacy_policy_version: '1.0',
    });
    expect(screen.getByText(/lan@example\.test/)).toBeInTheDocument();
  });

  it('puts backend validation errors on the fields', async () => {
    mockSession(null);
    server.use(
      http.get(`${API}/legal/policies/current`, () => HttpResponse.json(POLICIES)),
      http.post(`${API}/auth/register/parent`, () =>
        HttpResponse.json(
          errorBody('validation_error', 'Dữ liệu không hợp lệ.', {
            password: ['Mật khẩu này quá phổ biến.'],
          }),
          { status: 400 },
        ),
      ),
    );
    renderApp('/dang-ky');
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Họ và tên'), 'Lan');
    await user.type(screen.getByLabelText('Email'), 'lan@example.test');
    await user.type(screen.getByLabelText('Mật khẩu'), 'password1234567');
    await user.click(screen.getByRole('checkbox', { name: /Điều khoản/ }));
    await user.click(screen.getByRole('checkbox', { name: /Chính sách/ }));
    await user.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));
    expect(await screen.findByText('Mật khẩu này quá phổ biến.')).toBeInTheDocument();
    expect(screen.getByLabelText('Mật khẩu')).toHaveAttribute('aria-invalid', 'true');
  });
});

describe('email links', () => {
  it('verifies the email token once', async () => {
    mockSession(null);
    const calls = vi.fn();
    server.use(
      http.post(`${API}/auth/verify-email`, async ({ request }) => {
        calls(await request.json());
        return HttpResponse.json({ detail: 'ok' });
      }),
    );
    renderApp('/xac-minh-email?token=abc');
    expect(await screen.findByText('Email đã được xác minh. Cảm ơn bạn!')).toBeInTheDocument();
    expect(calls).toHaveBeenCalledTimes(1);
    expect(calls).toHaveBeenCalledWith({ token: 'abc' });
  });

  it('resets the password with uid and token from the link', async () => {
    mockSession(null);
    const calls = vi.fn();
    server.use(
      http.post(`${API}/auth/password/reset`, async ({ request }) => {
        calls(await request.json());
        return HttpResponse.json({ detail: 'ok' });
      }),
    );
    renderApp('/dat-lai-mat-khau?uid=MQ&token=tok');
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Mật khẩu mới'), 'mat-khau-moi-1');
    await user.type(screen.getByLabelText('Nhập lại mật khẩu mới'), 'mat-khau-moi-2');
    await user.click(screen.getByRole('button', { name: 'Lưu mật khẩu mới' }));
    expect(await screen.findByText('Hai mật khẩu chưa khớp.')).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Nhập lại mật khẩu mới'));
    await user.type(screen.getByLabelText('Nhập lại mật khẩu mới'), 'mat-khau-moi-1');
    await user.click(screen.getByRole('button', { name: 'Lưu mật khẩu mới' }));
    expect(await screen.findByText(/Đã đổi mật khẩu/)).toBeInTheDocument();
    expect(calls).toHaveBeenCalledWith({ uid: 'MQ', token: 'tok', new_password: 'mat-khau-moi-1' });
  });
});
