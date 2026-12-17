import type { Activity, ActivityConfig, GameDetail, GameLevel, LessonDetail } from './types';

/** Lesson activities in the order the child plays them. */
export function lessonActivities(lesson: LessonDetail): Activity[] {
  return [...lesson.activities]
    .sort((a, b) => a.position - b.position)
    .map((a) => ({
      ref: a.id,
      interactionType: a.interaction_type,
      promptText: a.prompt_text,
      promptAudioId:
        a.prompt_audio_id ?? (a.config as { prompt_audio_id?: string }).prompt_audio_id ?? null,
      config: a.config,
    }));
}

/** Game level items; each one reuses the game's interaction runner. */
export function levelActivities(game: GameDetail, level: GameLevel): Activity[] {
  return level.config.items.map((item) => {
    const { id, prompt_text, prompt_audio_id, ...config } = item;
    return {
      ref: id,
      interactionType: game.interaction_type,
      promptText: prompt_text ?? game.instruction_text,
      promptAudioId:
        prompt_audio_id ?? (config as { prompt_audio_id?: string }).prompt_audio_id ?? null,
      config: config as unknown as ActivityConfig,
    };
  });
}

export function newAttemptId(): string {
  // randomUUID only exists in secure contexts (HTTPS/localhost), not on http://LAN-IP testing.
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  // RFC 4122 v4 fallback for older browsers.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
