// Shapes of the child-area content API (backend apps/learning/presenters.py) and of the
// 8 interaction configs (backend apps/learning/interactions.py).

export type InteractionType =
  | 'choose_correct'
  | 'listen_choose'
  | 'drag_match'
  | 'counting'
  | 'sorting'
  | 'memory_flip'
  | 'spot_difference'
  | 'jigsaw';

export interface MediaAsset {
  kind: 'image' | 'audio';
  url: string;
  mime_type: string;
  alt_text: string;
  duration_ms: number | null;
}
export type MediaMap = Record<string, MediaAsset>;

export interface CardContent {
  image_id?: string;
  text?: string;
  audio_id?: string;
}
export interface OptionContent extends CardContent {
  id: string;
}

export interface ChooseConfig {
  question_image_id?: string;
  prompt_audio_id?: string;
  options: OptionContent[];
  correct: string[];
}
export interface DragMatchConfig {
  pairs: Array<{ id: string; left: CardContent; right: CardContent }>;
}
export interface CountingConfig {
  object_image_id: string;
  count: number;
  options: number[];
}
export interface SortingConfig {
  groups: Array<{ id: string; label?: string; image_id?: string }>;
  items: Array<{ id: string; image_id?: string; text?: string; group: string }>;
}
export interface MemoryFlipConfig {
  pairs: Array<{ id: string; image_id: string }>;
}
export interface SpotDifferenceConfig {
  image_a_id: string;
  image_b_id: string;
  differences: Array<{ id: string; x: number; y: number; r: number }>;
}
export interface JigsawConfig {
  image_id: string;
  rows: number;
  cols: number;
}

export type ActivityConfig =
  | ChooseConfig
  | DragMatchConfig
  | CountingConfig
  | SortingConfig
  | MemoryFlipConfig
  | SpotDifferenceConfig
  | JigsawConfig;

/** One question to run: a lesson activity or a game-level item. */
export interface Activity {
  /** `content_ref` sent back with the answer (activity id, or game item id). */
  ref: string;
  interactionType: InteractionType;
  promptText: string;
  promptAudioId: string | null;
  config: ActivityConfig;
}

export interface ContentCard {
  type: 'lesson' | 'game';
  id: string;
  title: string;
  description: string;
  skill: { code: string; name: string };
  cover_image_id: string | null;
  min_age_months: number;
  max_age_months: number;
  completed?: boolean;
  difficulty?: number;
  game_type?: string;
}

export interface LessonDetail extends ContentCard {
  instruction_text: string;
  instruction_audio_id: string | null;
  activities: Array<{
    id: string;
    position: number;
    interaction_type: InteractionType;
    skill_code: string;
    prompt_text: string;
    prompt_audio_id: string | null;
    config: ActivityConfig;
  }>;
  media: MediaMap;
}

export interface GameLevel {
  id: string;
  level_number: number;
  difficulty: number;
  items_count: number;
  completed?: boolean;
  config: {
    items: Array<
      Record<string, unknown> & { id: string; prompt_text?: string; prompt_audio_id?: string }
    >;
  };
}

export interface GameDetail extends ContentCard {
  interaction_type: InteractionType;
  instruction_text: string;
  instruction_audio_id: string | null;
  levels: GameLevel[];
  media: MediaMap;
}

export interface CategoryItems {
  category: {
    code: string;
    name: string;
    description: string;
    icon_key: string;
    color_token: string;
  };
  lessons: ContentCard[];
  games: ContentCard[];
  media: MediaMap;
}

export interface ChildMe {
  id: string;
  display_name: string;
  avatar_key: string;
  age_group: string | null;
  daily_minutes_limit: number | null;
  minutes_today: number;
}

export interface Assignment {
  id: string;
  type: 'lesson' | 'game';
  target_id: string;
  title: string;
  due_date: string | null;
}

export interface Achievements {
  total_stickers: number;
  stickers: Array<{ key: string; count: number }>;
  recent: Array<{ key: string; earned_at: string }>;
  days_learned: number;
}

export interface EmotionsResponse {
  notice: string;
  emotions: Array<{
    code: string;
    name: string;
    description: string;
    image_id: string | null;
    audio_id: string | null;
    activities: Array<ContentCard & { activity_kind: string; positive_behavior_tip: string }>;
  }>;
  media: MediaMap;
}

/** What a runner reports when the child has solved the activity. */
export interface Outcome {
  answer: unknown;
  tries: number;
  hintUsed: boolean;
}

/** One graded item as sent to POST /child/attempts. */
export interface AttemptItem {
  content_ref: string;
  answer: unknown;
  tries: number;
  hint_used: boolean;
  ms: number;
}

export interface AttemptPayload {
  client_attempt_id: string;
  lesson_id?: string;
  game_id?: string;
  game_session_id?: string;
  assignment_id?: string;
  status: 'completed' | 'abandoned';
  started_at: string;
  completed_at: string;
  items: AttemptItem[];
}

export interface AttemptResult {
  result_id: number;
  status: string;
  participation_only: boolean;
  total_items: number;
  correct_items: number | null;
  sticker: { key: string } | null;
  next: { type: 'lesson' | 'game'; id: string; level_id?: string; level?: number } | null;
}
