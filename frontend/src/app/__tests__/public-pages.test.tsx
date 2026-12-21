import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { API, server } from '@/test/server';
import { errorBody, mockSession, renderApp } from '@/test/utils';

function publicData({ categoriesFail = false } = {}) {
  let categoryCalls = 0;
  server.use(
    http.get(`${API}/public/categories`, () => {
      categoryCalls += 1;
      if (categoriesFail && categoryCalls === 1) {
        return HttpResponse.json(errorBody('server_error', 'Lỗi máy chủ.'), { status: 500 });
      }
      return HttpResponse.json([
        {
          code: 'letters',
          name: 'Chữ cái',
          description: 'Làm quen bảng chữ cái.',
          icon_key: 'letters',
          color_token: 'sky',
        },
      ]);
    }),
    http.get(`${API}/public/stats`, () =>
      HttpResponse.json({ categories: 6, lessons: 0, games: 0, home_activities: 0 }),
    ),
    http.get(`${API}/public/curriculum`, () =>
      HttpResponse.json([
        {
          code: 'gdmn-2021',
          title: 'Chương trình Giáo dục mầm non',
          document_number: '01/VBHN-BGDĐT',
          issuer: 'Bộ Giáo dục và Đào tạo',
          issued_on: '2021-04-13',
          status: 'in_force',
          url: 'https://example.test/vbhn',
          accessed_on: '2026-12-01',
          notes: '',
          items: [],
        },
      ]),
    ),
  );
}

describe('public pages', () => {
  it('home shows the learning areas and the official source from the API', async () => {
    mockSession(null);
    publicData();
    renderApp('/');
    expect(await screen.findByText('Chữ cái')).toBeInTheDocument();
    expect(await screen.findByText(/01\/VBHN-BGDĐT/)).toBeInTheDocument();
    // Zero counters are not advertised.
    expect(screen.queryByText('Bài học')).not.toBeInTheDocument();
  });

  it('home shows an error with "Thử lại" and recovers', async () => {
    mockSession(null);
    publicData({ categoriesFail: true });
    renderApp('/');
    const retry = await screen.findByRole('button', { name: 'Thử lại' });
    expect(screen.getByText('Lỗi máy chủ.')).toBeInTheDocument();
    await userEvent.setup().click(retry);
    expect(await screen.findByText('Chữ cái')).toBeInTheDocument();
  });

  it('privacy page shows the version in force and the legal-review notice', async () => {
    mockSession(null);
    server.use(
      http.get(`${API}/legal/policies/current`, () =>
        HttpResponse.json({
          terms: { version: '1.0', url: '' },
          privacy_policy: { version: '1.2', url: '' },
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
        }),
      ),
    );
    renderApp('/chinh-sach-quyen-rieng-tu');
    expect(await screen.findByText('Phiên bản 1.2')).toBeInTheDocument();
    expect(screen.getByText(/chuyên gia pháp lý rà soát/)).toBeInTheDocument();
    // Until the operator fills in DATA_CONTROLLER_*, the page says so instead of inventing.
    expect(
      screen.getByText(/sẽ được công bố trước khi AI Kids chính thức ra mắt/),
    ).toBeInTheDocument();
    expect(screen.getByText('Việt Nam')).toBeInTheDocument();
  });

  it('privacy page shows the configured data controller and processors', async () => {
    mockSession(null);
    server.use(
      http.get(`${API}/legal/policies/current`, () =>
        HttpResponse.json({
          terms: { version: '1.0', url: '' },
          privacy_policy: { version: '1.0', url: '' },
          consent_types: [],
          controller: {
            name: 'Nhóm AI Kids',
            address: '',
            email: 'lienhe@aikids.vn',
            dpo_name: 'Nguyễn Văn B',
            dpo_email: 'baovedulieu@aikids.vn',
            hosting_location: 'Việt Nam',
            processors: ['Máy chủ: Nhà cung cấp A (Việt Nam)'],
          },
        }),
      ),
    );
    renderApp('/chinh-sach-quyen-rieng-tu');
    expect(await screen.findByText('Nhóm AI Kids')).toBeInTheDocument();
    expect(screen.getByText('Nguyễn Văn B · baovedulieu@aikids.vn')).toBeInTheDocument();
    expect(screen.getByText('Máy chủ: Nhà cung cấp A (Việt Nam)')).toBeInTheDocument();
    expect(screen.queryByText(/sẽ được công bố/)).not.toBeInTheDocument();
  });

  it('switches the interface language', async () => {
    mockSession(null);
    publicData();
    renderApp('/hoi-dap');
    expect(await screen.findByRole('heading', { name: 'Hỏi đáp' })).toBeInTheDocument();
    await userEvent
      .setup()
      .click(screen.getAllByRole('button', { name: 'Chuyển sang English' })[0]);
    expect(
      await screen.findByRole('heading', { name: 'Frequently asked questions' }),
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');
  });

  it('FAQ shows the support mailbox', async () => {
    mockSession(null);
    renderApp('/hoi-dap');
    const link = await screen.findByRole('link', { name: /tranhung230904@gmail\.com/ });
    expect(link).toHaveAttribute('href', 'mailto:tranhung230904@gmail.com');
  });

  it('unknown URLs get the 404 page', async () => {
    mockSession(null);
    renderApp('/khong-co-trang-nay');
    expect(await screen.findByText('Không tìm thấy trang')).toBeInTheDocument();
  });
});
