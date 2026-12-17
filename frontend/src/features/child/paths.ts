import type { AttemptResult } from '@/features/learning/types';

export function contentPath(card: { type: 'lesson' | 'game'; id: string }, query = '') {
  return `${card.type === 'lesson' ? '/be/bai-hoc' : '/be/tro-choi'}/${card.id}${query}`;
}

/** Where "Chơi tiếp" goes: the next lesson, or the next level of a game. */
export function nextPath(next: NonNullable<AttemptResult['next']>): string {
  if (next.type === 'lesson') return `/be/bai-hoc/${next.id}`;
  return `/be/tro-choi/${next.id}${next.level_id ? `?man=${next.level_id}` : ''}`;
}
