import type { InteractionType } from '@/features/learning/types';

/** Replace with a media id from the library ("Insert media" button in the editor). */
export const MEDIA_PLACEHOLDER = 'CHON-MEDIA';

const M = MEDIA_PLACEHOLDER;

/**
 * Starting configs per interaction type, shaped like the backend JSON Schemas
 * (apps/learning/interactions.py). Text-only templates are valid as they are; the others
 * need media ids in place of the placeholder.
 */
export const CONFIG_TEMPLATES: Record<InteractionType, Record<string, unknown>> = {
  choose_correct: {
    options: [
      { id: 'a', text: 'Đáp án đúng' },
      { id: 'b', text: 'Đáp án khác' },
    ],
    correct: ['a'],
  },
  listen_choose: {
    prompt_audio_id: M,
    options: [
      { id: 'a', image_id: M },
      { id: 'b', image_id: M },
    ],
    correct: ['a'],
  },
  drag_match: {
    pairs: [
      { id: 'p1', left: { text: 'A' }, right: { text: 'a' } },
      { id: 'p2', left: { text: 'B' }, right: { text: 'b' } },
    ],
  },
  counting: { object_image_id: M, count: 3, options: [2, 3, 4] },
  sorting: {
    groups: [
      { id: 'g1', label: 'Nhóm 1' },
      { id: 'g2', label: 'Nhóm 2' },
    ],
    items: [
      { id: 'i1', text: 'Thứ thuộc nhóm 1', group: 'g1' },
      { id: 'i2', text: 'Thứ thuộc nhóm 2', group: 'g2' },
    ],
  },
  memory_flip: {
    pairs: [
      { id: 'm1', image_id: M },
      { id: 'm2', image_id: M },
    ],
  },
  spot_difference: {
    image_a_id: M,
    image_b_id: M,
    differences: [{ id: 'd1', x: 0.5, y: 0.5, r: 0.08 }],
  },
  jigsaw: { image_id: M, rows: 2, cols: 2 },
};

export const INTERACTION_TYPES = Object.keys(CONFIG_TEMPLATES) as InteractionType[];

/** Game type → the runner it uses (mirrors GAME_INTERACTION in apps/games/models.py). */
export const GAME_INTERACTION: Record<string, InteractionType> = {
  jigsaw: 'jigsaw',
  find_correct: 'choose_correct',
  counting: 'counting',
  color_recognition: 'choose_correct',
  shape_recognition: 'choose_correct',
  letter_picture_match: 'drag_match',
  spot_difference: 'spot_difference',
  memory: 'memory_flip',
  sorting: 'sorting',
  emotion_recognition: 'choose_correct',
};

export const GAME_TYPES = Object.keys(GAME_INTERACTION);

/** A level config with `count` items of the game's interaction type. */
export function levelTemplate(gameType: string, count: number): Record<string, unknown> {
  const body = CONFIG_TEMPLATES[GAME_INTERACTION[gameType] ?? 'choose_correct'];
  return {
    items: Array.from({ length: count }, (_, i) => ({
      id: `q${i + 1}`,
      prompt_text: 'Câu hỏi cho bé',
      ...structuredClone(body),
    })),
  };
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;

/** Media ids referenced anywhere in a config (for the preview). */
export function mediaIdsIn(value: unknown): string[] {
  return [...new Set(JSON.stringify(value ?? null).match(UUID) ?? [])];
}
