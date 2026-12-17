import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ActivityRunner } from '../engine/ActivityRunner';
import type { ActivityConfig, InteractionType, MediaMap } from '../types';

const img = (alt: string) => ({
  kind: 'image' as const,
  url: `/media/${alt}.png`,
  mime_type: 'image/png',
  alt_text: alt,
  duration_ms: null,
});
const MEDIA: MediaMap = {
  apple: img('quả táo'),
  ball: img('quả bóng'),
  cat: img('con mèo'),
  a: img('hình A'),
  b: img('hình B'),
  pic: img('bức tranh'),
};

function run(type: InteractionType, config: unknown) {
  const handlers = { onSolved: vi.fn(), onMiss: vi.fn(), onHit: vi.fn() };
  render(
    <ActivityRunner type={type} config={config as ActivityConfig} media={MEDIA} {...handlers} />,
  );
  return handlers;
}

beforeEach(() => {
  // shuffle() keeps the original order: answers are predictable in tests.
  vi.spyOn(Math, 'random').mockReturnValue(0.999);
});
afterEach(() => vi.restoreAllMocks());

describe('runners (tap path; drag uses the same handlers)', () => {
  it('choose_correct: a wrong tap is a gentle miss, then the right one solves', async () => {
    const user = userEvent.setup();
    const h = run('choose_correct', {
      options: [
        { id: 'o1', image_id: 'apple' },
        { id: 'o2', image_id: 'ball' },
      ],
      correct: ['o2'],
    });
    await user.click(screen.getByRole('button', { name: 'quả táo' }));
    expect(h.onMiss).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'quả táo' })).toHaveAttribute('data-state', 'miss');
    await user.click(screen.getByRole('button', { name: 'quả bóng' }));
    expect(h.onSolved).toHaveBeenCalledWith({ answer: ['o2'], tries: 2, hintUsed: false });
  });

  it('choose_correct: shows a hint after two misses and reports it', async () => {
    const user = userEvent.setup();
    const h = run('listen_choose', {
      prompt_audio_id: 'x',
      options: [
        { id: 'o1', text: 'A' },
        { id: 'o2', text: 'B' },
        { id: 'o3', text: 'C' },
      ],
      correct: ['o3'],
    });
    await user.click(screen.getByRole('button', { name: 'A' }));
    await user.click(screen.getByRole('button', { name: 'B' }));
    expect(screen.getByRole('button', { name: 'C' })).toHaveAttribute('data-state', 'hint');
    await user.click(screen.getByRole('button', { name: 'C' }));
    expect(h.onSolved).toHaveBeenCalledWith({ answer: ['o3'], tries: 3, hintUsed: true });
  });

  it('choose_correct with several answers uses the check button', async () => {
    const user = userEvent.setup();
    const h = run('choose_correct', {
      options: [
        { id: 'o1', text: 'A' },
        { id: 'o2', text: 'B' },
        { id: 'o3', text: 'C' },
      ],
      correct: ['o1', 'o3'],
    });
    await user.click(screen.getByRole('button', { name: 'A' }));
    await user.click(screen.getByRole('button', { name: 'Xong rồi' }));
    expect(h.onMiss).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'C' }));
    await user.click(screen.getByRole('button', { name: 'Xong rồi' }));
    expect(h.onSolved).toHaveBeenCalledWith({ answer: ['o1', 'o3'], tries: 2, hintUsed: false });
  });

  it('counting: mark pictures, then pick the number', async () => {
    const user = userEvent.setup();
    const h = run('counting', { object_image_id: 'apple', count: 3, options: [2, 3, 4] });
    const pictures = within(screen.getByRole('list', { name: 'Đếm các hình này' }));
    await user.click(pictures.getAllByRole('button')[0]);
    expect(pictures.getByRole('button', { name: '1' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '4' }));
    expect(h.onMiss).toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: '3' }));
    expect(h.onSolved).toHaveBeenCalledWith({ answer: [3], tries: 2, hintUsed: false });
  });

  it('drag_match: tap a card, then its partner', async () => {
    const user = userEvent.setup();
    const h = run('drag_match', {
      pairs: [
        { id: 'p1', left: { text: 'A' }, right: { image_id: 'apple' } },
        { id: 'p2', left: { text: 'B' }, right: { image_id: 'ball' } },
      ],
    });
    await user.click(screen.getByRole('button', { name: 'A' }));
    await user.click(screen.getByRole('button', { name: 'quả bóng' }));
    expect(h.onMiss).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'quả táo' }));
    expect(h.onHit).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'B' }));
    await user.click(screen.getByRole('button', { name: 'quả bóng' }));
    expect(h.onSolved).toHaveBeenCalledWith({
      answer: { p1: 'p1', p2: 'p2' },
      tries: 2,
      hintUsed: false,
    });
  });

  it('sorting: tap an item, then its group', async () => {
    const user = userEvent.setup();
    const h = run('sorting', {
      groups: [
        { id: 'fruit', label: 'Quả' },
        { id: 'toy', label: 'Đồ chơi' },
      ],
      items: [
        { id: 'i1', image_id: 'apple', group: 'fruit' },
        { id: 'i2', image_id: 'ball', group: 'toy' },
      ],
    });
    await user.click(screen.getByRole('button', { name: 'quả táo' }));
    await user.click(screen.getByRole('button', { name: /Đồ chơi/ }));
    expect(h.onMiss).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: /^Quả/ }));
    await user.click(screen.getByRole('button', { name: 'quả bóng' }));
    await user.click(screen.getByRole('button', { name: /Đồ chơi/ }));
    expect(h.onSolved).toHaveBeenCalledWith({
      answer: { i1: 'fruit', i2: 'toy' },
      tries: 2,
      hintUsed: false,
    });
  });

  it('memory_flip: a wrong pair turns back, matching pairs stay', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const h = run('memory_flip', {
      pairs: [
        { id: 'm1', image_id: 'apple' },
        { id: 'm2', image_id: 'ball' },
      ],
    });
    // Order kept: m1#a, m1#b, m2#a, m2#b.
    await user.click(screen.getByRole('button', { name: 'Thẻ số 1' }));
    await user.click(screen.getByRole('button', { name: 'Thẻ số 3' }));
    expect(h.onMiss).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByRole('button', { name: 'Thẻ số 1' })).toHaveAttribute('data-face', 'down');
    await user.click(screen.getByRole('button', { name: 'Thẻ số 1' }));
    await user.click(screen.getByRole('button', { name: 'Thẻ số 2' }));
    expect(h.onHit).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Thẻ số 3' }));
    await user.click(screen.getByRole('button', { name: 'Thẻ số 4' }));
    expect(h.onSolved).toHaveBeenCalledWith({ answer: ['m1', 'm2'], tries: 2, hintUsed: false });
    vi.useRealTimers();
  });

  it('spot_difference: taps are checked against the marked circles', () => {
    const h = run('spot_difference', {
      image_a_id: 'a',
      image_b_id: 'b',
      differences: [
        { id: 'd1', x: 0.2, y: 0.2, r: 0.1 },
        { id: 'd2', x: 0.8, y: 0.8, r: 0.1 },
      ],
    });
    const picture = screen.getByRole('button', { name: /Hình thứ hai/ });
    vi.spyOn(picture, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 200,
      height: 100,
    } as DOMRect);
    fireEvent.click(picture, { clientX: 100, clientY: 50 });
    expect(h.onMiss).toHaveBeenCalledTimes(1);
    fireEvent.click(picture, { clientX: 40, clientY: 20 });
    expect(h.onHit).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Đã tìm được 1/2')).toBeInTheDocument();
    fireEvent.click(picture, { clientX: 160, clientY: 80 });
    expect(h.onSolved).toHaveBeenCalledWith({ answer: ['d1', 'd2'], tries: 2, hintUsed: false });
  });

  it('jigsaw: tap a piece, then its place', async () => {
    const user = userEvent.setup();
    const h = run('jigsaw', { image_id: 'pic', rows: 1, cols: 2 });
    await user.click(screen.getByRole('button', { name: 'Mảnh số 1' }));
    await user.click(screen.getByRole('button', { name: 'Ô số 2' }));
    expect(h.onMiss).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Ô số 1' }));
    await user.click(screen.getByRole('button', { name: 'Mảnh số 2' }));
    await user.click(screen.getByRole('button', { name: 'Ô số 2' }));
    expect(h.onSolved).toHaveBeenCalledWith({
      answer: { completed: true },
      tries: 2,
      hintUsed: false,
    });
  });
});
