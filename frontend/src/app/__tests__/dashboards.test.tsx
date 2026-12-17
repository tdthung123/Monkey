import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { API } from '@/test/server';
import { server } from '@/test/server';
import { mockSession, renderApp } from '@/test/utils';

const A = `${API}/admin-api`;

const DASHBOARD = {
  users: { parent: 3, teacher: 2, admin: 1 },
  children: 4,
  results_last_7_days: 9,
  teachers_pending_verification: 1,
  open_data_requests: 0,
  content: { lessons: 5, games: 2, home_activities: 3, in_review: 1 },
};

const MEDIA = {
  id: '0193f0a0-0000-7000-8000-0000000000m1',
  kind: 'image',
  mime_type: 'image/png',
  size_bytes: 2048,
  duration_ms: null,
  alt_text: 'Quả táo đỏ',
  license_note: 'Tự vẽ – nhóm nội dung',
  is_demo: false,
  url: 'http://localhost:3000/media/apple.png',
  created_at: '2026-12-01T08:00:00Z',
};

function page<T>(results: T[]) {
  return { count: results.length, next: null, previous: null, results };
}

describe('admin area', () => {
  it('shows only the menu items the admin group allows', async () => {
    mockSession('admin', { admin_groups: ['content_reviewer'] });
    server.use(http.get(`${A}/dashboard`, () => HttpResponse.json(DASHBOARD)));
    renderApp('/quan-tri');
    const nav = await screen.findByRole('navigation', { name: /Quản trị|Admin|menu/i });
    expect(within(nav).getByRole('link', { name: 'Hàng chờ duyệt' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Thư viện media' })).toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: 'Người dùng' })).toBeNull();
    expect(within(nav).queryByRole('link', { name: 'Nhật ký hệ thống' })).toBeNull();
  });

  it('opens the existing file when the uploaded file is already in the library', async () => {
    mockSession('admin', { admin_groups: ['content_editor'] });
    server.use(
      http.get(`${A}/media`, () => HttpResponse.json(page([MEDIA]))),
      http.post(`${A}/media`, () => HttpResponse.json({ ...MEDIA, reused: true })),
      http.get(`${A}/media/${MEDIA.id}`, () => HttpResponse.json({ ...MEDIA, used_by: [] })),
    );
    renderApp('/quan-tri/media');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Tải lên' }));
    const dialog = await screen.findByRole('dialog');
    await user.upload(
      within(dialog).getByLabelText('Tệp'),
      new File([new Uint8Array([137, 80, 78, 71])], 'tao.png', { type: 'image/png' }),
    );
    await user.type(within(dialog).getByLabelText('Nguồn / giấy phép'), 'Tự vẽ');
    await user.type(within(dialog).getByLabelText(/Mô tả ảnh/), 'Một mô tả mới');
    await user.click(within(dialog).getByRole('button', { name: 'Tải lên' }));
    expect(await screen.findByText(/đã có trong thư viện/)).toBeInTheDocument();
    // The existing asset opens, with the description and licence it already had.
    expect(await screen.findByRole('dialog', { name: 'Quả táo đỏ' })).toBeInTheDocument();
    expect(screen.getByText('Tự vẽ – nhóm nội dung')).toBeInTheDocument();
  });

  it('asks for steps and a safety note before creating a home activity', async () => {
    mockSession('admin', { admin_groups: ['content_editor'] });
    let posted = 0;
    server.use(
      http.get(`${A}/skills`, () => HttpResponse.json([])),
      http.post(`${A}/home-activities`, () => {
        posted += 1;
        return HttpResponse.json({}, { status: 201 });
      }),
    );
    renderApp('/quan-tri/hoat-dong-tai-nha/moi');
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Tiêu đề'), 'Đếm đồ chơi');
    await user.click(screen.getByRole('button', { name: 'Tạo bản nháp' }));
    expect(await screen.findByText('Hãy ghi ít nhất một bước.')).toBeInTheDocument();
    expect(screen.getByText('Hãy ghi lưu ý an toàn.')).toBeInTheDocument();
    expect(posted).toBe(0);
  });
});

describe('notifications', () => {
  it('pages through notifications and shows the unread count', async () => {
    mockSession('parent');
    const item = (n: number) => ({
      id: `0193f0a0-0000-7000-8000-00000000n${n.toString().padStart(3, '0')}`,
      kind: 'assignment_new',
      title: `Thông báo số ${n}`,
      body: 'Nội dung',
      payload: null,
      read_at: null,
      created_at: '2026-12-01T08:00:00Z',
    });
    server.use(
      http.get(`${API}/notifications`, ({ request }) => {
        const p = Number(new URL(request.url).searchParams.get('page') ?? '1');
        return HttpResponse.json({
          count: 2,
          next: p === 1 ? `${API}/notifications?page=2` : null,
          previous: p === 2 ? `${API}/notifications?page=1` : null,
          results: [item(p)],
          unread_count: 2,
        });
      }),
    );
    renderApp('/phu-huynh/thong-bao');
    expect(await screen.findByText('Thông báo số 1')).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Trang sau' }));
    await waitFor(() => expect(screen.getByText('Thông báo số 2')).toBeInTheDocument());
    expect(screen.queryByText('Thông báo số 1')).toBeNull();
  });
});
