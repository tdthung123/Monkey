import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { API, server } from '@/test/server';
import { errorBody, makeUser, mockSession, renderApp, tokens } from '@/test/utils';

const admin = (mfa: { enabled: boolean; required: boolean }) =>
  makeUser({ role: 'admin', email: 'admin@example.test', admin_groups: ['super_admin'], mfa });

describe('admin two-factor authentication (FR-AUTH-13)', () => {
  it('asks for the code after the password and signs in with it', async () => {
    mockSession(null);
    let sentCode = '';
    server.use(
      http.post(`${API}/auth/login`, () =>
        HttpResponse.json({ mfa_required: true, mfa_token: 'challenge-1' }),
      ),
      http.post(`${API}/auth/login/mfa`, async ({ request }) => {
        const body = (await request.json()) as { mfa_token: string; code: string };
        sentCode = body.code;
        if (body.code !== '123456') {
          return HttpResponse.json(
            errorBody('validation_error', 'Dữ liệu không hợp lệ.', {
              code: ['Mã không đúng hoặc đã hết hạn.'],
            }),
            { status: 400 },
          );
        }
        return HttpResponse.json(tokens(admin({ enabled: true, required: true })));
      }),
      http.get(`${API}/admin-api/dashboard`, () =>
        HttpResponse.json({ users: {}, children: {}, content: {}, activity: {} }),
      ),
    );
    const { router } = renderApp('/dang-nhap');
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Email'), 'admin@example.test');
    await user.type(screen.getByLabelText('Mật khẩu'), 'mat-khau-dai');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    expect(await screen.findByRole('heading', { name: 'Xác thực 2 lớp' })).toBeInTheDocument();
    await user.type(screen.getByLabelText('Mã xác thực'), '000000');
    await user.click(screen.getByRole('button', { name: 'Xác nhận' }));
    expect(await screen.findByText('Mã không đúng hoặc đã hết hạn.')).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Mã xác thực'));
    await user.type(screen.getByLabelText('Mã xác thực'), '123456');
    await user.click(screen.getByRole('button', { name: 'Xác nhận' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/quan-tri'));
    expect(sentCode).toBe('123456');
  });

  it('keeps an admin without 2FA on the setup page and shows recovery codes', async () => {
    mockSession('admin', {
      admin_groups: ['super_admin'],
      mfa: { enabled: false, required: true },
    });
    server.use(
      http.get(`${API}/me/mfa`, () =>
        HttpResponse.json({ enabled: false, required: true, recovery_codes_left: 0 }),
      ),
      http.post(`${API}/me/mfa/setup`, () =>
        HttpResponse.json({
          secret: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP',
          otpauth_uri: 'otpauth://totp/AI%20Kids:admin?secret=JBSWY3DPEHPK3PXP',
          qr_data_uri: 'data:image/svg+xml,%3Csvg%3E%3C/svg%3E',
        }),
      ),
      http.post(`${API}/me/mfa/confirm`, () =>
        HttpResponse.json({ recovery_codes: ['ABCDE-FGHJK', 'LMNPQ-RSTUV'] }),
      ),
    );
    const { router } = renderApp('/quan-tri/nguoi-dung');
    await waitFor(() => expect(router.state.location.pathname).toBe('/quan-tri/bao-mat'));
    expect(await screen.findByText(/bắt buộc bật xác thực 2 lớp/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Người dùng' })).not.toBeInTheDocument();

    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Mật khẩu tài khoản'), 'mat-khau-dai');
    await user.click(screen.getByRole('button', { name: 'Bắt đầu' }));
    expect(
      await screen.findByRole('img', { name: 'Mã QR để thêm AI Kids vào ứng dụng xác thực' }),
    ).toBeInTheDocument();
    expect(screen.getByText('JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Mã xác thực'), '123456');
    await user.click(screen.getByRole('button', { name: 'Bật xác thực 2 lớp' }));
    expect(await screen.findByText('ABCDE-FGHJK')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tôi đã lưu mã' }));
    // The rest of the admin area opens once 2FA is on.
    expect(await screen.findByRole('link', { name: 'Bảng điều khiển' })).toBeInTheDocument();
  });
});
