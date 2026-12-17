import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { session } from '@/services/api/session';
import { API, server } from '@/test/server';
import { errorBody, mockSession, renderApp } from '@/test/utils';

const CHILD_ID = '0193f0a0-0000-7000-8000-0000000000c1';
const CARD = {
  type: 'lesson',
  id: '0193f0a0-0000-7000-8000-0000000000l1',
  title: 'Đếm quả táo',
  description: '',
  skill: { code: 'math_counting', name: 'Đếm' },
  cover_image_id: null,
  min_age_months: 36,
  max_age_months: 84,
  difficulty: 1,
  completed: false,
};

function rec(overrides: Record<string, unknown> = {}) {
  return {
    id: '0193f0a0-0000-7000-8000-0000000000r1',
    rec_type: 'lesson',
    target: CARD,
    skill: { code: 'math_counting', name: 'Đếm', category_code: 'math' },
    reason_code: 'PRACTICE_MORE',
    explanation: 'Trong 30 ngày qua, bé đã luyện Đếm qua 4 lượt (20 câu).',
    data_sufficiency: 'medium',
    evidence: { n_attempts: 4, n_items: 20, window_days: 30 },
    status: 'active',
    created_at: '2026-12-15T08:00:00Z',
    ...overrides,
  };
}

function recList(aiEnabled: boolean, results = [rec()]) {
  return {
    generated_at: '2026-12-15T08:00:00Z',
    data_window_days: 30,
    ai_enabled: aiEnabled,
    limitations: 'Kết quả chỉ dựa trên hoạt động trong ứng dụng.',
    results,
    media: {},
  };
}

describe('child "Hôm nay học gì"', () => {
  it('opens the suggested lessons from the home screen', async () => {
    session.setChild({
      token: 'child-jwt',
      expiresAt: Date.now() + 3_600_000,
      child: { id: CHILD_ID, display_name: 'Bin', avatar_key: 'bear', effective_age_group: '4-5' },
    });
    server.use(
      http.get(`${API}/child/assignments`, () => HttpResponse.json([])),
      http.get(`${API}/child/home`, () =>
        HttpResponse.json({ today: [{ ...CARD, recommendation_id: 'r1' }], media: {} }),
      ),
    );
    renderApp('/be');
    await userEvent.setup().click(await screen.findByRole('link', { name: /Hôm nay học gì/ }));
    expect(await screen.findByRole('link', { name: /Đếm quả táo/ })).toHaveAttribute(
      'href',
      `/be/bai-hoc/${CARD.id}`,
    );
  });
});

describe('parent suggestions (S-26)', () => {
  it('shows the reason, the data behind it, and hides a suggestion', async () => {
    mockSession('parent');
    const patch = vi.fn();
    server.use(
      http.get(`${API}/children/${CHILD_ID}`, () =>
        HttpResponse.json({ id: CHILD_ID, display_name: 'Bin', avatar_key: 'bear' }),
      ),
      http.get(`${API}/children/${CHILD_ID}/recommendations`, () =>
        HttpResponse.json(recList(true)),
      ),
      http.patch(
        `${API}/children/${CHILD_ID}/recommendations/:recId`,
        async ({ request, params }) => {
          patch(params.recId, await request.json());
          return HttpResponse.json({ id: params.recId, status: 'dismissed' });
        },
      ),
      http.post(`${API}/children/${CHILD_ID}/recommendations/refresh`, () =>
        HttpResponse.json(
          errorBody('rate_limited', 'Bạn thao tác quá nhanh. Vui lòng thử lại sau 540 giây.'),
          { status: 429 },
        ),
      ),
    );
    renderApp(`/phu-huynh/tre/${CHILD_ID}/goi-y`);
    expect(await screen.findByRole('heading', { name: 'Gợi ý cho Bin' })).toBeInTheDocument();
    expect(await screen.findByText('Luyện thêm')).toBeInTheDocument();
    expect(screen.getByText('Dựa trên 4 lượt (20 câu) trong 30 ngày qua')).toBeInTheDocument();
    expect(screen.getByText('Dữ liệu: vừa đủ')).toBeInTheDocument();
    expect(screen.getByText(/Kết quả chỉ dựa trên/)).toBeInTheDocument();
    expect(screen.queryByText(/Phân tích AI đang tắt/)).toBeNull();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Ẩn' }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith(rec().id, { status: 'dismissed' }));
    expect(await screen.findByText('Đã ẩn gợi ý này.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Phân tích lại' }));
    expect(await screen.findByText(/thử lại sau 540 giây/)).toBeInTheDocument();
  });

  it('explains that suggestions follow the age group when AI is off', async () => {
    mockSession('parent');
    server.use(
      http.get(`${API}/children/${CHILD_ID}`, () =>
        HttpResponse.json({ id: CHILD_ID, display_name: 'Bin', avatar_key: 'bear' }),
      ),
      http.get(`${API}/children/${CHILD_ID}/recommendations`, () =>
        HttpResponse.json(
          recList(false, [
            rec({
              reason_code: 'AGE_PATH',
              data_sufficiency: 'low',
              evidence: { window_days: 30 },
            }),
          ]),
        ),
      ),
    );
    renderApp(`/phu-huynh/tre/${CHILD_ID}/goi-y`);
    expect(await screen.findByText(/Phân tích AI đang tắt/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Bật phân tích AI/ })).toHaveAttribute(
      'href',
      '/phu-huynh/quyen-rieng-tu',
    );
    expect(await screen.findByText('Theo độ tuổi')).toBeInTheDocument();
    expect(screen.queryByText(/Dữ liệu:/)).toBeNull();
  });
});

const TEMPLATES = {
  reasons: [{ code: 'KEEP_GOING', label: 'Đang tiến bộ – tiếp tục' }],
  variables: [{ name: 'target_title', label: 'Tên bài' }],
  results: [
    {
      id: 't1',
      reason_code: 'KEEP_GOING',
      audience: 'parent',
      locale: 'vi',
      template_text: 'Bé đang tiến bộ. Gợi ý: {target_title}.',
      version: 1,
      status: 'approved',
      approved_at: null,
      created_at: '2026-12-01T08:00:00Z',
      updated_at: '2026-12-01T08:00:00Z',
    },
    {
      id: 't2',
      reason_code: 'KEEP_GOING',
      audience: 'parent',
      locale: 'vi',
      template_text: 'Tiếp tục nhé: {target_title}.',
      version: 2,
      status: 'draft',
      approved_at: null,
      created_at: '2026-12-02T08:00:00Z',
      updated_at: '2026-12-02T08:00:00Z',
    },
  ],
};

describe('admin AI settings (S-91)', () => {
  it('lets a reviewer approve a draft, without settings tabs', async () => {
    mockSession('admin', { admin_groups: ['content_reviewer'] });
    const action = vi.fn();
    server.use(
      http.get(`${API}/admin-api/ai/templates`, () => HttpResponse.json(TEMPLATES)),
      http.post(`${API}/admin-api/ai/templates/:id/:action`, ({ params }) => {
        action(params.id, params.action);
        return HttpResponse.json({ ...TEMPLATES.results[1], status: 'approved' });
      }),
    );
    renderApp('/quan-tri/cau-hinh-ai');
    expect(await screen.findByText('Tiếp tục nhé: {target_title}.')).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Ngưỡng và từ cấm' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Tạo phiên bản mới/ })).toBeNull();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Duyệt và dùng' }));
    await waitFor(() => expect(action).toHaveBeenCalledWith('t2', 'approve'));
    expect(await screen.findByText(/Đã duyệt/)).toBeInTheDocument();
  });

  it('lets a super admin try a threshold before saving it', async () => {
    mockSession('admin', { admin_groups: ['super_admin'] });
    const preview = vi.fn();
    server.use(
      http.get(`${API}/admin-api/ai/templates`, () => HttpResponse.json(TEMPLATES)),
      http.get(`${API}/admin-api/ai/settings`, () =>
        HttpResponse.json({
          results: [
            {
              key: 'min_items',
              label: 'Số câu tối thiểu để nhận xét',
              value: 10,
              default: 10,
              version: 1,
              updated_at: null,
              updated_by: null,
            },
          ],
        }),
      ),
      http.post(`${API}/admin-api/ai/preview`, async ({ request }) => {
        preview(await request.json());
        return HttpResponse.json({
          passed: false,
          template: null,
          scenarios: [
            {
              key: 'little_data',
              title: 'Bé mới học 2 lượt',
              passed: false,
              problems: ['Thiếu lý do INSUFFICIENT_DATA.'],
              parent: [],
              child: [],
            },
          ],
        });
      }),
    );
    renderApp('/quan-tri/cau-hinh-ai');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('tab', { name: 'Ngưỡng và từ cấm' }));
    const field = await screen.findByLabelText('Số câu tối thiểu để nhận xét');
    await user.clear(field);
    await user.type(field, '2');
    await user.click(screen.getByRole('button', { name: 'Chạy thử' }));
    await waitFor(() => expect(preview).toHaveBeenCalledWith({ settings: { min_items: 2 } }));
    const alert = await screen.findByText('1 kịch bản không đạt:');
    expect(
      within(alert.closest('div')!).getByText(/Thiếu lý do INSUFFICIENT_DATA/),
    ).toBeInTheDocument();
  });
});
