import { Lock } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet } from 'react-router';

import { useAuth } from '@/features/auth/auth-context';
import { Avatar } from '@/lib/visuals';

import { ParentGate } from './ParentGate';

/** Child area (doc 11 §11.5): fullscreen, no adult navigation; the exit is PIN-locked. */
export function ChildLayout() {
  const { t } = useTranslation();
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
    <div className="flex min-h-dvh flex-col bg-cream font-child">
      <header className="flex items-center justify-between gap-3 px-4 pb-2 pt-[max(1rem,env(safe-area-inset-top))] sm:px-8">
        <div className="flex items-center gap-3">
          <span className="flex size-16 items-center justify-center rounded-full bg-sun text-4xl">
            <Avatar avatarKey={state.child.avatar_key} />
          </span>
          <span className="text-child font-extrabold">{state.child.display_name}</span>
        </div>
        {/* Small on purpose (doc 11 S-41): the exit is for adults and asks for the PIN. */}
        <button
          type="button"
          onClick={() => setGateOpen(true)}
          className="flex size-11 items-center justify-center rounded-full bg-white/80 text-ink-soft shadow-sm hover:text-ink"
          aria-label={t('child.exit')}
        >
          <Lock className="size-5" aria-hidden />
        </button>
      </header>
      <main id="main" className="flex-1 px-4 pb-8 sm:px-8">
        <Outlet />
      </main>
    </div>
  );
}
