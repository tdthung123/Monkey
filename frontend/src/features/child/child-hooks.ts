import { useQuery } from '@tanstack/react-query';
import { useEffect, useSyncExternalStore } from 'react';

import { useAuth } from '@/features/auth/auth-context';
import { attemptQueue } from '@/features/learning/attempt-queue';
import { childApi } from '@/services/api/endpoints';

export const childKeys = {
  all: ['child'] as const,
  me: ['child', 'me'] as const,
  categories: ['child', 'categories'] as const,
  items: (code: string) => ['child', 'items', code] as const,
  lesson: (id: string) => ['child', 'lesson', id] as const,
  game: (id: string) => ['child', 'game', id] as const,
  emotions: ['child', 'emotions'] as const,
  achievements: ['child', 'achievements'] as const,
  assignments: ['child', 'assignments'] as const,
  home: ['child', 'home'] as const,
};

/** The child id of the open child session; the child area is only rendered in that state. */
export function useChildId(): string {
  const { state } = useAuth();
  return state.status === 'child' ? state.child.id : '';
}

export function useChildMe() {
  // Always fresh: minutes_today decides the rest screen (S-49).
  return useQuery({ queryKey: childKeys.me, queryFn: childApi.me, staleTime: 0 });
}

function subscribeOnline(callback: () => void) {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}

/** Number of finished lessons/games stored on this device and not yet sent. */
export function usePendingAttempts(childId: string): number {
  return useSyncExternalStore(
    (cb) => attemptQueue.subscribe(cb),
    () => (childId ? attemptQueue.pending(childId) : 0),
    () => 0,
  );
}

/** Send stored results when the child area opens and whenever the network comes back. */
export function useFlushOnReconnect(childId: string) {
  useEffect(() => {
    if (!childId) return;
    const flush = () => {
      void attemptQueue.flush(childId);
    };
    flush();
    window.addEventListener('online', flush);
    return () => window.removeEventListener('online', flush);
  }, [childId]);
}

/** True when the parent's daily limit is reached (doc 11 S-49). */
export function isOverDailyLimit(me: {
  daily_minutes_limit: number | null;
  minutes_today: number;
}) {
  return me.daily_minutes_limit !== null && me.minutes_today >= me.daily_minutes_limit;
}
