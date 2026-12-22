import { Volume2, VolumeX } from 'lucide-react';

import { cn } from './cn';
import { useSound } from './sound';
import { roundButton } from './styles';

export function MuteButton() {
  const { muted, toggleMuted } = useSound();
  const Icon = muted ? VolumeX : Volume2;
  return (
    <button
      type="button"
      onClick={toggleMuted}
      aria-label={muted ? 'Bật tiếng' : 'Tắt tiếng'}
      className={cn(roundButton, muted && 'text-warning')}
    >
      <Icon className="size-7" aria-hidden />
    </button>
  );
}
