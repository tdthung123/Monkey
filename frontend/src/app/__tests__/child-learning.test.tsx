import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { attemptQueue } from '@/features/learning/attempt-queue';
import type { AttemptPayload } from '@/features/learning/types';
import { session } from '@/services/api/session';
import { API, server } from '@/test/server';
import { errorBody, renderApp } from '@/test/utils';

const CHILD_ID = '0193f0a0-0000-7000-8000-0000000000c1';
const LESSON_ID = '0193f0a0-0000-7000-8000-00000000a001';
const GAME_ID = '0193f0a0-0000-7000-8000-00000000b001';
const SLOW = { timeout: 3000 };

const img = (alt: string) => ({
  kind: 'image',
  url: `/media/${alt}.png`,
  mime_type: 'image/png',
  alt_text: alt,
  duration_ms: null,
});

const ME = {
  id: CHILD_ID,
  display_name: 'Bin',
  avatar_key: 'bear',
  age_group: '4-5',
  daily_minutes_limit: 20,
  minutes_today: 3,
};

const CARD = {
  skill: { code: 'shapes', name: 'Hình' },
  cover_image_id: null,
  min_age_months: 36,
  max_age_months: 72,
  description: '',
};

const LESSON = {
  ...CARD,
  type: 'lesson',
  id: LESSON_ID,
  title: 'Hình tròn',
  instruction_text: 'Bé chọn hình tròn nhé.',
  instruction_audio_id: null,
  activities: [
    {
      id: 'act-1',
      position: 1,
      interaction_type: 'choose_correct',
      skill_code: 'shapes',
      prompt_text: 'Hình tròn ở đâu?',
      prompt_audio_id: null,
      config: {
        options: [
          { id: 'o1', image_id: 'm-circle' },
          { id: 'o2', image_id: 'm-square' },
        ],
        correct: ['o1'],
      },
    },
  ],
  media: { 'm-circle': img('hình tròn'), 'm-square': img('hình vuông') },
};

const GAME = {
  ...CARD,
  type: 'game',
  id: GAME_ID,
  title: 'Tìm hình',
  game_type: 'shape_recognition',
  interaction_type: 'choose_correct',
  instruction_text: 'Chạm vào hình đúng.',
  instruction_audio_id: null,
  levels: [
    {
      id: 'lv-1',
      level_number: 1,
      difficulty: 1,
      items_count: 1,
      completed: true,
      config: {
        items: [
          {
            id: 'it-1',
            prompt_text: 'Hình vuông ở đâu?',
            options: [
              { id: 'o1', image_id: 'm-circle' },
              { id: 'o2', image_id: 'm-square' },
            ],
            correct: ['o2'],
          },
        ],
      },
    },
    {
      id: 'lv-2',
      level_number: 2,
      difficulty: 2,
      items_count: 1,
      completed: false,
      config: { items: [] },
    },
  ],
  media: LESSON.media,
};

function childArea(overrides: Partial<typeof ME> = {}) {
  session.setChild({
    token: 'child-jwt',
    expiresAt: Date.now() + 3_600_000,
    child: { id: CHILD_ID, display_name: 'Bin', avatar_key: 'bear', effective_age_group: '4-5' },
  });
  server.use(
    http.get(`${API}/child/me`, () => HttpResponse.json({ ...ME, ...overrides })),
    http.get(`${API}/child/assignments`, () => HttpResponse.json([])),
    http.get(`${API}/child/lessons/${LESSON_ID}`, () => HttpResponse.json(LESSON)),
    http.get(`${API}/child/games/${GAME_ID}`, () => HttpResponse.json(GAME)),
  );
}

let online = true;
beforeEach(() => {
  online = true;
  vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online);
});
afterEach(() => vi.restoreAllMocks());

describe('child area: playing and saving results', () => {
  it('plays a lesson and shows the sticker (S-44 → S-47)', async () => {
    childArea();
    const sent: AttemptPayload[] = [];
    server.use(
      http.post(`${API}/child/attempts`, async ({ request }) => {
        sent.push((await request.json()) as AttemptPayload);
        return HttpResponse.json(
          {
            result_id: 1,
            status: 'completed',
            participation_only: false,
            total_items: 1,
            correct_items: 1,
            sticker: { key: 'rocket' },
            next: { type: 'game', id: GAME_ID, level_id: 'lv-2', level: 2 },
          },
          { status: 201 },
        );
      }),
    );
    const user = userEvent.setup();
    renderApp(`/be/bai-hoc/${LESSON_ID}?giao=asg-1`);
    await user.click(await screen.findByRole('button', { name: 'Bắt đầu' }));
    expect(screen.getByText('Hình tròn ở đâu?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'hình vuông' }));
    expect(await screen.findByText('Thử lại nhé!')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'hình tròn' }));
    expect(await screen.findByText('Bé được một hình dán!', {}, SLOW)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Chơi tiếp' })).toHaveAttribute(
      'href',
      `/be/tro-choi/${GAME_ID}?man=lv-2`,
    );
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      lesson_id: LESSON_ID,
      assignment_id: 'asg-1',
      status: 'completed',
      items: [{ content_ref: 'act-1', answer: ['o1'], tries: 2, hint_used: false }],
    });
    expect(sent[0].client_attempt_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(attemptQueue.pending(CHILD_ID)).toBe(0);
  });

  it('keeps the result on the device when offline and sends it when back online (S-51)', async () => {
    childArea();
    let networkUp = false;
    const sent: AttemptPayload[] = [];
    server.use(
      http.post(`${API}/child/attempts`, async ({ request }) => {
        if (!networkUp) return HttpResponse.error();
        sent.push((await request.json()) as AttemptPayload);
        return HttpResponse.json(
          {
            result_id: 2,
            status: 'completed',
            participation_only: false,
            total_items: 1,
            correct_items: 1,
            sticker: null,
            next: null,
          },
          { status: 201 },
        );
      }),
    );
    const user = userEvent.setup();
    renderApp(`/be/bai-hoc/${LESSON_ID}`);
    await user.click(await screen.findByRole('button', { name: 'Bắt đầu' }));
    online = false;
    window.dispatchEvent(new Event('offline'));
    await user.click(screen.getByRole('button', { name: 'hình tròn' }));
    expect(
      await screen.findByRole('heading', { name: 'Đang chờ mạng…' }, SLOW),
    ).toBeInTheDocument();
    expect(attemptQueue.pending(CHILD_ID)).toBe(1);
    expect(screen.getByText(/Bé vẫn chơi được/)).toBeInTheDocument();

    networkUp = true;
    online = true;
    window.dispatchEvent(new Event('online'));
    await waitFor(() => expect(attemptQueue.pending(CHILD_ID)).toBe(0));
    expect(sent).toHaveLength(1);
    expect(sent[0].items[0]).toMatchObject({ content_ref: 'act-1', answer: ['o1'], tries: 1 });
  });

  it('drops a queued result the server will never accept', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    server.use(
      http.post(`${API}/child/attempts`, () =>
        HttpResponse.json(errorBody('validation_error', 'Quá cũ.'), { status: 400 }),
      ),
    );
    attemptQueue.enqueue(CHILD_ID, {
      client_attempt_id: '0193f0a0-0000-4000-8000-000000000001',
      lesson_id: LESSON_ID,
      status: 'completed',
      started_at: '2026-10-01T08:00:00Z',
      completed_at: '2026-10-01T08:01:00Z',
      items: [],
    });
    await attemptQueue.flush(CHILD_ID);
    expect(attemptQueue.pending(CHILD_ID)).toBe(0);
    expect(warn).toHaveBeenCalled();
  });

  it('shows the rest screen when the daily limit is reached (S-49)', async () => {
    childArea({ daily_minutes_limit: 15, minutes_today: 15 });
    renderApp(`/be/bai-hoc/${LESSON_ID}`);
    expect(await screen.findByText('Mình nghỉ một chút nhé!')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Bắt đầu' })).not.toBeInTheDocument();
  });

  it('sends an abandoned attempt when the child stops after answering', async () => {
    childArea();
    const twoQuestions = {
      ...LESSON,
      activities: [LESSON.activities[0], { ...LESSON.activities[0], id: 'act-2', position: 2 }],
    };
    const sent: AttemptPayload[] = [];
    server.use(
      http.get(`${API}/child/lessons/${LESSON_ID}`, () => HttpResponse.json(twoQuestions)),
      http.post(`${API}/child/attempts`, async ({ request }) => {
        sent.push((await request.json()) as AttemptPayload);
        return HttpResponse.json({}, { status: 201 });
      }),
    );
    const user = userEvent.setup();
    const { router } = renderApp(`/be/bai-hoc/${LESSON_ID}`);
    await user.click(await screen.findByRole('button', { name: 'Bắt đầu' }));
    await user.click(screen.getByRole('button', { name: 'hình tròn' }));
    await screen.findByRole('list', { name: 'Câu 2 trên 2' }, SLOW);
    await user.click(screen.getByRole('button', { name: 'Dừng lại' }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ status: 'abandoned', items: [{ content_ref: 'act-1' }] });
    expect(router.state.location.pathname).toBe('/be');
  });

  it('plays a game level: level picker, session, per-item prompt (S-45)', async () => {
    childArea();
    const sent: AttemptPayload[] = [];
    server.use(
      http.post(`${API}/child/game-sessions`, () =>
        HttpResponse.json({ id: 'gs-1', status: 'started' }, { status: 201 }),
      ),
      http.post(`${API}/child/attempts`, async ({ request }) => {
        sent.push((await request.json()) as AttemptPayload);
        return HttpResponse.json(
          {
            result_id: 3,
            status: 'completed',
            participation_only: false,
            total_items: 1,
            correct_items: 1,
            sticker: null,
            next: null,
          },
          { status: 201 },
        );
      }),
    );
    const user = userEvent.setup();
    renderApp(`/be/tro-choi/${GAME_ID}`);
    const levels = await screen.findByRole('list', { name: 'Chọn màn chơi' });
    expect(levels).toHaveTextContent('Đã xong');
    await user.click(screen.getByRole('button', { name: /Màn 1/ }));
    await user.click(screen.getByRole('button', { name: 'Bắt đầu' }));
    expect(await screen.findByText('Hình vuông ở đâu?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'hình vuông' }));
    expect(await screen.findByText('Bé làm xong rồi, giỏi quá!', {}, SLOW)).toBeInTheDocument();
    expect(sent[0]).toMatchObject({
      game_id: GAME_ID,
      game_session_id: 'gs-1',
      items: [{ content_ref: 'it-1', answer: ['o2'] }],
    });
  });
});
