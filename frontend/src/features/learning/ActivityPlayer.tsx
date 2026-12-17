import { Star, Volume2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/cn';

import { ActivityRunner } from './engine/ActivityRunner';
import { useSound } from './sound-context';
import type { Activity, AttemptItem, MediaMap, Outcome } from './types';

const NEXT_DELAY_MS = 1100;
const MISS_MESSAGE_MS = 1200;

/**
 * Runs a list of activities one after the other (S-44 lesson runner, S-45 game level):
 * reads the prompt aloud, shows progress dots, gives feedback, and collects one result
 * per activity in the format POST /child/attempts expects.
 */
export function ActivityPlayer({
  activities,
  media,
  onFinish,
  onProgress,
}: {
  activities: Activity[];
  media: MediaMap;
  onFinish: (items: AttemptItem[]) => void;
  /** Called after each solved activity with the results so far (for "leave early"). */
  onProgress?: (items: AttemptItem[]) => void;
}) {
  const { t } = useTranslation();
  const sound = useSound();
  const [index, setIndex] = useState(0);
  const [items, setItems] = useState<AttemptItem[]>([]);
  const [celebrating, setCelebrating] = useState(false);
  const [missMessage, setMissMessage] = useState(false);
  const startedAt = useRef(0);
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const activity = activities[index];

  const audioUrl = activity?.promptAudioId ? media[activity.promptAudioId]?.url : null;
  const speak = useCallback(() => {
    if (activity) sound.say(activity.promptText, audioUrl);
  }, [activity, audioUrl, sound]);

  useEffect(() => {
    startedAt.current = Date.now();
    speak();
    // Speak once per activity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  };

  const solved = (outcome: Outcome) => {
    const item: AttemptItem = {
      content_ref: activity.ref,
      answer: outcome.answer,
      tries: outcome.tries,
      hint_used: outcome.hintUsed,
      ms: Math.min(600_000, Math.max(0, Date.now() - startedAt.current)),
    };
    const next = [...items, item];
    setItems(next);
    onProgress?.(next);
    setCelebrating(true);
    setMissMessage(false);
    sound.effect('correct');
    later(() => {
      setCelebrating(false);
      if (index + 1 < activities.length) setIndex(index + 1);
      else onFinish(next);
    }, NEXT_DELAY_MS);
  };

  const miss = () => {
    sound.effect('retry');
    setMissMessage(true);
    later(() => setMissMessage(false), MISS_MESSAGE_MS);
  };

  if (!activity) return null;

  return (
    <div className="flex flex-col items-center gap-5">
      {/* Progress as dots, no numbers or long text (doc 11 S-44). */}
      <ol
        className="flex flex-wrap justify-center gap-2"
        aria-label={t('runner.progress', { n: index + 1, total: activities.length })}
      >
        {activities.map((a, i) => (
          <li
            key={a.ref}
            className={cn(
              'size-4 rounded-full',
              i < index || (i === index && celebrating)
                ? 'bg-success'
                : i === index
                  ? 'bg-brand'
                  : 'bg-ink/15',
            )}
          />
        ))}
      </ol>

      <div className="flex w-full max-w-3xl items-center justify-center gap-3">
        <button
          type="button"
          onClick={speak}
          className="flex size-16 shrink-0 items-center justify-center rounded-full bg-sun text-ink shadow-sm active:scale-95"
          aria-label={t('runner.listenAgain')}
        >
          <Volume2 className="size-8" aria-hidden />
        </button>
        {activity.promptText && (
          <p className="font-child text-2xl font-extrabold sm:text-3xl">{activity.promptText}</p>
        )}
      </div>

      <div className="relative flex w-full justify-center">
        <ActivityRunner
          key={activity.ref}
          type={activity.interactionType}
          config={activity.config}
          media={media}
          onSolved={solved}
          onMiss={miss}
          onHit={() => sound.effect('tap')}
        />
        {celebrating && (
          <div
            role="status"
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <span className="flex animate-[celebrate_400ms_ease-out] items-center gap-3 rounded-child bg-mint px-8 py-5 font-child text-3xl font-extrabold text-ink shadow-xl">
              <Star className="size-10 fill-sun text-warning" aria-hidden />
              {t('runner.wellDone')}
            </span>
          </div>
        )}
      </div>

      <p aria-live="polite" className="min-h-10 font-child text-2xl font-extrabold text-warning">
        {missMessage ? t('runner.tryAgain') : ''}
      </p>
    </div>
  );
}
