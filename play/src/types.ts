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
  | 'jigsaw'
  | 'balloons'
  | 'peekaboo'
  | 'catch'
  | 'trace'
  | 'feed'
  | 'dots'
  | 'paint'
  | 'maze'
  | 'simon'
  | 'vanish'
  | 'order'
  | 'breathe'
  | 'rhyme'
  | 'o_an_quan'
  | 'run'
  | 'stack'
  | 'rhythm'
  | 'fish'
  | 'cook'
  | 'dress';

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

/** balloons, peekaboo, catch: moving pictures, only some of them right. */
export interface ActionConfig {
  target: OptionContent;
  others: OptionContent[];
  /** How many right ones to get. */
  goal: number;
  /** 1 is slow; bigger is faster. */
  speed: number;
}
export interface TraceConfig {
  text: string;
}
export interface FeedConfig {
  food: string;
  count: number;
  /** How many are on the table. */
  available: number;
}
export interface DotsConfig {
  /** Corners in order, 0..100. */
  points: Array<[x: number, y: number]>;
  color: string;
}
export interface PaintConfig {
  /** SVG paths in a 100x100 box, drawn in order; `color` is the one to find. */
  regions: Array<{ id: string; d: string; color: string }>;
  palette: string[];
}
export interface MazeConfig {
  size: number;
  /** For each cell (row by row), the sides that are open: some of "u", "d", "l", "r". */
  open: string[];
  hero: string;
  goal: string;
}
export interface SimonConfig {
  image_ids: string[];
  length: number;
}
export interface VanishConfig {
  image_ids: string[];
  missing: string;
  options: string[];
}
export interface OrderConfig {
  image_id: string;
  /** 0..1, all different. */
  sizes: number[];
}
export interface BreatheConfig {
  rounds: number;
  breatheIn: string;
  breatheOut: string;
}

export interface RhymeConfig {
  image_id: string;
  /** Read one after the other. */
  lines: string[];
}
export interface OAnQuanConfig {
  /** Stones in every small square at the start. */
  stones: number;
  /** What a big stone is worth. */
  quan: number;
  /** The game ends after this many moves of each player at the latest. */
  turns: number;
}

export interface RunConfig {
  food: string;
  /** What to jump over. */
  stones: string[];
  trees: string[];
  goal: number;
  speed: number;
}
export interface StackConfig {
  goal: number;
  speed: number;
}
export interface RhythmConfig {
  tune: Array<[hz: number, beats: number]>;
  /** One for each row of notes. */
  drums: string[];
  /** Seconds. */
  beat: number;
  speed: number;
}
export interface FishKind {
  id: string;
  /** A name in COLORS. */
  color: string;
  label?: string;
}
export interface FishConfig {
  target: FishKind;
  others: FishKind[];
  goal: number;
  speed: number;
}
export interface CookConfig {
  dish: string;
  /** In this order. */
  recipe: string[];
  /** The recipe and a few things that do not belong. */
  shelf: string[];
}
export interface Wear {
  icon: string;
  place: 'head' | 'face' | 'neck' | 'body' | 'hand' | 'feet';
}
export interface DressConfig {
  weather: 'rain' | 'cold' | 'sun' | 'sea';
  sky: string;
  closet: Wear[];
  right: string[];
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
    | { type: 'balloons'; config: ActionConfig }
    | { type: 'peekaboo'; config: ActionConfig }
    | { type: 'catch'; config: ActionConfig }
    | { type: 'trace'; config: TraceConfig }
    | { type: 'feed'; config: FeedConfig }
    | { type: 'dots'; config: DotsConfig }
    | { type: 'paint'; config: PaintConfig }
    | { type: 'maze'; config: MazeConfig }
    | { type: 'simon'; config: SimonConfig }
    | { type: 'vanish'; config: VanishConfig }
    | { type: 'order'; config: OrderConfig }
    | { type: 'breathe'; config: BreatheConfig }
    | { type: 'rhyme'; config: RhymeConfig }
    | { type: 'o_an_quan'; config: OAnQuanConfig }
    | { type: 'run'; config: RunConfig }
    | { type: 'stack'; config: StackConfig }
    | { type: 'rhythm'; config: RhythmConfig }
    | { type: 'fish'; config: FishConfig }
    | { type: 'cook'; config: CookConfig }
    | { type: 'dress'; config: DressConfig }
  );

export type TopicId =
  | 'letters'
  | 'math'
  | 'shapes'
  | 'world'
  | 'thinking'
  | 'emotions'
  | 'fun'
  /** Mina's journey: found on the map, not among the topics. */
  | 'vietnam';

export interface Topic {
  id: TopicId;
  name: string;
  icon: string;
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
