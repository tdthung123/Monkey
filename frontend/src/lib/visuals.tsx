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
