import {
  Brain,
  CaseSensitive,
  Earth,
  Hash,
  Shapes,
  Smile,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';

const CATEGORY_ICON: Record<string, LucideIcon> = {
  letters: CaseSensitive,
  math: Hash,
  shapes: Shapes,
  world: Earth,
  thinking: Brain,
  emotions: Smile,
};

export function CategoryIcon({ iconKey, className }: { iconKey: string; className?: string }) {
  const Icon = CATEGORY_ICON[iconKey] ?? Sparkles;
  return <Icon className={className} aria-hidden />;
}

/** Avatar keys allowed by the backend (children.models.AVATARS); illustrations come with the
 * child-mode content in Sprint 5, an emoji stands in for the picture until then. */
const AVATAR_EMOJI: Record<string, string> = {
  bear: '🐻',
  bunny: '🐰',
  cat: '🐱',
  dog: '🐶',
  elephant: '🐘',
  fox: '🦊',
  lion: '🦁',
  owl: '🦉',
  panda: '🐼',
  penguin: '🐧',
  tiger: '🐯',
  turtle: '🐢',
};

export function Avatar({ avatarKey, className }: { avatarKey: string; className?: string }) {
  return (
    <span aria-hidden className={className}>
      {AVATAR_EMOJI[avatarKey] ?? '🙂'}
    </span>
  );
}

/** Sticker keys given by the backend (progress.services.STICKERS). */
const STICKER_EMOJI: Record<string, string> = {
  star_blue: '⭐',
  star_pink: '🌟',
  sun_smile: '🌞',
  rainbow: '🌈',
  balloon: '🎈',
  flower: '🌸',
  rocket: '🚀',
  whale: '🐳',
  butterfly: '🦋',
  kite: '🪁',
  cloud_happy: '☁️',
  apple: '🍎',
};

export function Sticker({ stickerKey, className }: { stickerKey: string; className?: string }) {
  return (
    <span aria-hidden className={className}>
      {STICKER_EMOJI[stickerKey] ?? '⭐'}
    </span>
  );
}

/** The 5 emotion codes (emotions.models.EmotionCode); used when no picture is uploaded. */
const EMOTION_EMOJI: Record<string, string> = {
  happy: '😊',
  sad: '😢',
  angry: '😠',
  scared: '😨',
  surprised: '😮',
};

export function EmotionFace({ code, className }: { code: string; className?: string }) {
  return (
    <span aria-hidden className={className}>
      {EMOTION_EMOJI[code] ?? '🙂'}
    </span>
  );
}
