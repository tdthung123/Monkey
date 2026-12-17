import { useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { Spinner } from '@/design-system';
import { ActivityPlayer } from '@/features/learning/ActivityPlayer';
import { newAttemptId } from '@/features/learning/activities';
import { attemptQueue } from '@/features/learning/attempt-queue';
import { useSound } from '@/features/learning/sound-context';
import type {
  Activity,
  AttemptItem,
  AttemptPayload,
  AttemptResult,
  MediaMap,
} from '@/features/learning/types';
import { Sticker } from '@/lib/visuals';

import { HomeButton } from './ChildUi';
import { childKeys, useChildId } from './child-hooks';
import { nextPath } from './paths';

type Target = Pick<AttemptPayload, 'lesson_id' | 'game_id' | 'game_session_id' | 'assignment_id'>;

type Phase =
  | { kind: 'playing' }
  | { kind: 'sending' }
  | { kind: 'done'; result: AttemptResult }
  | { kind: 'saved' };

/**
 * Plays a list of activities and sends the result (S-44/S-45), then shows S-47.
 * The result is stored on the device first, so it is never lost offline (S-51).
 * Leaving early sends an "abandoned" attempt when at least one item was answered.
 */
export function PlayRun({
  activities,
  media,
  target,
  exitTo,
  onExit,
  onAbandonEmpty,
}: {
  activities: Activity[];
  media: MediaMap;
  target: Target;
  /** Where the stop button goes; or `onExit` to stay on the same page (game levels). */
  exitTo?: string;
  onExit?: () => void;
  /** Called when the child leaves before answering anything (game: close the session). */
  onAbandonEmpty?: () => void;
}) {
  const { t } = useTranslation();
  const childId = useChildId();
  const sound = useSound();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [phase, setPhase] = useState<Phase>({ kind: 'playing' });
  const startedAt = useRef(new Date().toISOString());
  const attemptId = useRef(newAttemptId());
  const progress = useRef<AttemptItem[]>([]);

  useEffect(() => () => sound.stop(), [sound]);

  const payload = (status: AttemptPayload['status'], items: AttemptItem[]): AttemptPayload => ({
    client_attempt_id: attemptId.current,
    ...target,
    status,
    started_at: startedAt.current,
    completed_at: new Date().toISOString(),
    items,
  });

  const finish = async (items: AttemptItem[]) => {
    setPhase({ kind: 'sending' });
    const result = await attemptQueue.submit(childId, payload('completed', items));
    void queryClient.invalidateQueries({ queryKey: childKeys.all });
    if (result) {
      sound.effect('cheer');
      setPhase({ kind: 'done', result });
    } else {
      setPhase({ kind: 'saved' });
    }
  };

  const leave = () => {
    sound.stop();
    if (progress.current.length > 0) {
      attemptQueue.enqueue(childId, payload('abandoned', progress.current));
      void attemptQueue.flush(childId);
    } else {
      onAbandonEmpty?.();
    }
    if (onExit) onExit();
    else void navigate(exitTo ?? '/be');
  };

  if (phase.kind === 'sending') {
    return (
      <div className="flex justify-center py-16" role="status">
        <Spinner className="size-12" />
        <span className="sr-only">{t('child.saving')}</span>
      </div>
    );
  }

  if (phase.kind === 'saved') {
    // S-51: no network; the result waits on this device and is sent later.
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-6 rounded-child bg-sky-50 p-8 text-center">
        <span aria-hidden className="text-8xl">
          📶
        </span>
        <h1 className="text-3xl font-extrabold">{t('child.savedTitle')}</h1>
        <p className="text-child">{t('child.savedBody')}</p>
        <HomeButton />
      </div>
    );
  }

  if (phase.kind === 'done') {
    const { result } = phase;
    // S-47: praise effort; no score, no comparison.
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-6 rounded-child bg-mint-50 p-8 text-center">
        {result.sticker ? (
          <>
            <Sticker
              stickerKey={result.sticker.key}
              className="animate-[celebrate_400ms_ease-out] text-9xl"
            />
            <h1 className="text-3xl font-extrabold">{t('child.stickerEarned')}</h1>
          </>
        ) : (
          <>
            <span aria-hidden className="text-8xl">
              🎉
            </span>
            <h1 className="text-3xl font-extrabold">{t('child.allDone')}</h1>
          </>
        )}
        <div className="flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
          {result.next && (
            <Link
              to={nextPath(result.next)}
              className="flex min-h-16 items-center justify-center rounded-child bg-brand px-8 text-child font-extrabold text-white shadow-sm active:scale-95"
            >
              {t('child.playNext')}
            </Link>
          )}
          <HomeButton />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={leave}
        className="flex size-16 items-center justify-center rounded-full bg-white text-ink shadow-sm active:scale-95"
        aria-label={t('child.stop')}
      >
        <X className="size-8" aria-hidden />
      </button>
      <ActivityPlayer
        activities={activities}
        media={media}
        onFinish={(items) => void finish(items)}
        onProgress={(items) => {
          progress.current = items;
        }}
      />
    </div>
  );
}
