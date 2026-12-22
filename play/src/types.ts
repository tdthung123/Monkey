// The interaction configs match the ones of the full AI Kids platform
// (backend/apps/learning/interactions.py). `image_id` is an art id here, see art.ts.

export type InteractionType =
  | 'explore'
  | 'choose_correct'
  | 'drag_match'
  | 'counting'
  | 'sorting'
  | 'memory_flip'
  | 'spot_difference'
  | 'jigsaw';

export interface CardContent {
  image_id?: string;
  text?: string;
}
export interface OptionContent extends CardContent {
  id: string;
}

export interface ExploreConfig {
  cards: Array<OptionContent & { caption?: string; say: string }>;
}
export interface ChooseConfig {
  question_image_id?: string;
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

interface ActivityBase {
  /** Shown on screen. Never gives the answer away. */
  prompt: string;
  /** Read aloud. Every sentence here has a recorded clip in public/audio. */
  say: string;
}
export type Activity = ActivityBase &
  (
    | { type: 'explore'; config: ExploreConfig }
    | { type: 'choose_correct'; config: ChooseConfig }
    | { type: 'drag_match'; config: DragMatchConfig }
    | { type: 'counting'; config: CountingConfig }
    | { type: 'sorting'; config: SortingConfig }
    | { type: 'memory_flip'; config: MemoryFlipConfig }
    | { type: 'spot_difference'; config: SpotDifferenceConfig }
    | { type: 'jigsaw'; config: JigsawConfig }
  );

export type TopicId = 'letters' | 'math' | 'shapes' | 'world' | 'thinking' | 'emotions';

export interface Topic {
  id: TopicId;
  name: string;
  icon: string;
  color: string;
}

export interface Lesson {
  id: string;
  topic: TopicId;
  title: string;
  icon: string;
  kind: 'lesson' | 'game';
  levels: number;
  /** Builds a fresh set of questions, so playing again is not the same. */
  build: (level: number) => Activity[];
}

/** What a runner reports when the child has solved the activity. */
export interface Outcome {
  answer: unknown;
  tries: number;
  hintUsed: boolean;
}
