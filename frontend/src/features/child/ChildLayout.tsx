import { CloudOff, Lock, Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet } from 'react-router';

import { useAuth } from '@/features/auth/auth-context';
import { SoundProvider } from '@/features/learning/SoundProvider';
import { useSound } from '@/features/learning/sound-context';
import { Avatar } from '@/lib/visuals';

import { ParentGate } from './ParentGate';
import { useFlushOnReconnect, useOnline, usePendingAttempts } from './child-hooks';

/** Child area (doc 11 §11.5): fullscreen, no adult navigation; the exit is PIN-locked. */
export function ChildLayout() {
  const { state } = useAuth();
  const [gateOpen, setGateOpen] = useState(false);

  if (state.status === 'child-locked') {
    return (
      <div className="flex min-h-dvh items-center bg-cream">
        <ParentGate />
      </div>
    );
  }
  if (state.status !== 'child') return null;

  if (gateOpen) {
    return (
      <div className="flex min-h-dvh items-center bg-cream">
        <ParentGate onCancel={() => setGateOpen(false)} />
      </div>
    );
  }

  return (
    <SoundProvider>
      <ChildFrame
        childId={state.child.id}
        avatarKey={state.child.avatar_key}
        name={state.child.display_name}
        onExit={() => setGateOpen(true)}
      />
    </SoundProvider>
  );
}

function ChildFrame({
  childId,
  avatarKey,
  name,
  onExit,
}: {
  childId: string;
  avatarKey: string;
  name: string;
  onExit: () => void;
}) {
  const { t } = useTranslation();
  const sound = useSound();
  const online = useOnline();
  const pending = usePendingAttempts(childId);
  useFlushOnReconnect(childId);

  return (
    <div className="flex min-h-dvh touch-manipulation flex-col bg-cream font-child">
      <header className="flex items-center justify-between gap-3 px-4 pb-2 pt-[max(1rem,env(safe-area-inset-top))] sm:px-8">
        <div className="flex items-center gap-3">
          <span className="flex size-16 items-center justify-center rounded-full bg-sun text-4xl">
            <Avatar avatarKey={avatarKey} />
          </span>
          <span className="text-child font-extrabold">{name}</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={sound.toggleMuted}
            aria-pressed={sound.muted}
            className="flex size-16 items-center justify-center rounded-full bg-white text-ink shadow-sm active:scale-95"
            aria-label={sound.muted ? t('child.soundOn') : t('child.soundOff')}
          >
            {sound.muted ? (
              <VolumeX className="size-8" aria-hidden />
            ) : (
              <Volume2 className="size-8" aria-hidden />
            )}
          </button>
          {/* Small on purpose (doc 11 S-41): the exit is for adults and asks for the PIN. */}
          <button
            type="button"
            onClick={onExit}
            className="flex size-11 items-center justify-center rounded-full bg-white/80 text-ink-soft shadow-sm hover:text-ink"
            aria-label={t('child.exit')}
          >
            <Lock className="size-5" aria-hidden />
          </button>
        </div>
      </header>
      {(!online || pending > 0) && (
        // S-51: calm notice; results are kept on this device and sent later.
        <div
          role="status"
          className="mx-4 mb-2 flex items-center gap-3 rounded-child bg-sky-50 px-5 py-3 text-xl font-bold sm:mx-8"
        >
          <CloudOff className="size-7 shrink-0" aria-hidden />
          <span>{!online ? t('child.offline') : t('child.waitingToSend', { count: pending })}</span>
        </div>
      )}
      <main id="main" className="flex-1 px-4 pb-8 sm:px-8">
        <Outlet />
      </main>
    </div>
  );
}
