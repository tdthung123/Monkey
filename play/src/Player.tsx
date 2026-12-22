import { Star, Volume2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { cn } from './cn';
import { PRAISE, TRY_AGAIN } from './content/lessons';
import { ActivityRunner } from './engine/ActivityRunner';
import { MuteButton } from './MuteButton';
import { useSound } from './sound';
import { t } from './strings';
import { roundButton } from './styles';
import type { Activity, Outcome } from './types';

/** Nothing to get right or wrong in these. */
const isQuestion = (a: Activity) => a.type !== 'explore' && a.type !== 'breathe';

const NEXT_DELAY_MS = 1400;
const MISS_MESSAGE_MS = 1600;

/** Runs the questions one after the other and counts the ones solved at the first try. */
export function Player({
  activities,
  onFinish,
  back,
}: {
  activities: Activity[];
  /** Where the close button leads. */
  back: string;
  onFinish: (firstTry: number, questions: number) => void;
}) {
  const { say, effect } = useSound();
  const [index, setIndex] = useState(0);
  const [praise, setPraise] = useState<string | null>(null);
  const [missMessage, setMissMessage] = useState(false);
  const firstTry = useRef(0);
  const nextTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const missTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const activity = activities[index];

  useEffect(() => {
    say(activities[index].say);
  }, [index, activities, say]);

  useEffect(
    () => () => {
      clearTimeout(nextTimer.current);
      clearTimeout(missTimer.current);
    },
    [],
  );

  const solved = (outcome: Outcome) => {
    if (isQuestion(activity) && outcome.tries === 1) firstTry.current++;
    clearTimeout(missTimer.current);
    setMissMessage(false);
    const next = () => {
      setPraise(null);
      if (index + 1 < activities.length) setIndex(index + 1);
      else onFinish(firstTry.current, activities.filter(isQuestion).length);
    };
    if (!isQuestion(activity)) {
      next();
      return;
    }
    const words = PRAISE[index % PRAISE.length];
    setPraise(words);
    effect('correct');
    say(words, 0.3);
    nextTimer.current = setTimeout(next, NEXT_DELAY_MS);
  };

  const miss = () => {
    effect('retry');
    // In the memory game turning two different cards is part of playing, not a mistake.
    if (activity.type === 'memory_flip') return;
    say(TRY_AGAIN, 0.25);
    setMissMessage(true);
    clearTimeout(missTimer.current);
    missTimer.current = setTimeout(() => setMissMessage(false), MISS_MESSAGE_MS);
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex w-full flex-col gap-4 short:flex-row-reverse short:items-center">
        <div className="flex w-full items-center gap-3 short:w-auto">
          <a href={back} className={roundButton} aria-label="Dừng chơi">
            <X className="size-8" aria-hidden />
          </a>
          <ol
            className="flex flex-1 flex-wrap justify-center gap-2 short:hidden"
            aria-label={t('runner.progress', { n: index + 1, total: activities.length })}
          >
            {activities.map((_, i) => (
              <li
                key={i}
                className={cn(
                  'size-4 rounded-full',
                  i < index || (i === index && praise)
                    ? 'bg-success'
                    : i === index
                      ? 'bg-brand'
                      : 'bg-ink/15',
                )}
              />
            ))}
          </ol>
          <MuteButton />
        </div>

        <div className="mx-auto flex w-full max-w-3xl items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => say(activity.say)}
            className="flex size-16 shrink-0 items-center justify-center rounded-full bg-sun text-ink shadow-sm active:scale-95"
            aria-label={t('runner.listenAgain')}
          >
            <Volume2 className="size-8" aria-hidden />
          </button>
          <h1 className="text-xl font-extrabold sm:text-3xl">{activity.prompt}</h1>
        </div>
      </div>

      <div className="relative flex w-full justify-center">
        <ActivityRunner
          key={index}
          activity={activity}
          onSolved={solved}
          onMiss={miss}
          onHit={() => effect('tap')}
        />
        {praise && (
          <div
            role="status"
            className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
          >
            <span className="flex animate-[celebrate_400ms_ease-out] items-center gap-3 rounded-child bg-mint px-8 py-5 text-3xl font-extrabold shadow-xl">
              <Star className="size-10 fill-sun text-warning" aria-hidden />
              {praise}
            </span>
          </div>
        )}
      </div>

      <p aria-live="polite" className="min-h-8 text-2xl font-extrabold text-warning">
        {missMessage ? TRY_AGAIN : ''}
      </p>
    </div>
  );
}
