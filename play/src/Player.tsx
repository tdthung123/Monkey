import { Star, Volume2, VolumeX, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { cn } from './cn';
import { PRAISE, TRY_AGAIN } from './content/lessons';
import { ActivityRunner } from './engine/ActivityRunner';
import { Mina } from './Mina';
import { MuteButton } from './MuteButton';
import { Picture } from './Picture';
import { useSound } from './sound';
import { t } from './strings';
import { roundButton } from './styles';
import type { Activity, Outcome } from './types';

/** Nothing to get right or wrong in these. */
const isQuestion = (a: Activity) => !['explore', 'breathe', 'rhyme', 'o_an_quan'].includes(a.type);
/** Praised at the end like a question, but not counted: only quick fingers matter. */
const isCounted = (a: Activity) => isQuestion(a) && !['run', 'stack', 'rhythm'].includes(a.type);
/** Slipping up is part of playing these: a sound is enough. */
const PLAYFUL = ['memory_flip', 'run', 'stack'];
/** Mina is happy in a different way every time. */
const JOY = [
  'animate-[hop_500ms_ease-out_2]',
  'animate-[spin-hop_800ms_ease-in-out]',
  'animate-[wiggle_300ms_ease-in-out_3]',
];

const NEXT_DELAY_MS = 1400;
const MISS_MESSAGE_MS = 1600;
const HINT_MESSAGE_MS = 3200;

/** Runs the questions one after the other and counts the ones solved at the first try. */
export function Player({
  activities,
  onFinish,
  back,
  pace,
}: {
  /** For the moving games, see pace.ts. */
  pace: number;
  activities: Activity[];
  /** Where the close button leads. */
  back: string;
  onFinish: (firstTry: number, questions: number) => void;
}) {
  const { say, effect, muted, toggleMuted } = useSound();
  const [index, setIndex] = useState(0);
  const [praise, setPraise] = useState<string | null>(null);
  const [missMessage, setMissMessage] = useState<string | null>(null);
  const firstTry = useRef(0);
  const nextTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const missTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const activity = activities[index];

  /** Only the voice says what to look for. */
  const needsVoice = muted && (activity.say !== activity.prompt || activity.type === 'explore');
  const listen = () => {
    if (muted) toggleMuted();
    say(activity.say);
  };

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
    if (isCounted(activity) && outcome.tries === 1) firstTry.current++;
    clearTimeout(missTimer.current);
    setMissMessage(null);
    const next = () => {
      setPraise(null);
      if (index + 1 < activities.length) setIndex(index + 1);
      else onFinish(firstTry.current, activities.filter(isCounted).length);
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

  const miss = (hint = TRY_AGAIN) => {
    effect('retry');
    if (PLAYFUL.includes(activity.type)) return;
    say(hint, 0.25);
    setMissMessage(hint);
    clearTimeout(missTimer.current);
    missTimer.current = setTimeout(
      () => setMissMessage(null),
      hint === TRY_AGAIN ? MISS_MESSAGE_MS : HINT_MESSAGE_MS,
    );
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex w-full flex-col gap-4 short:flex-row-reverse short:items-center">
        <div className="flex w-full items-center gap-3 short:w-auto">
          <a href={back} className={roundButton} aria-label="Dừng chơi">
            <X className="size-8" aria-hidden />
          </a>
          <ol
            className={cn(
              'mx-auto flex min-w-0 items-center justify-center gap-0.5 rounded-3xl bg-white/90 px-2 sm:gap-2 sm:px-4 py-1.5 shadow-md shadow-black/10 short:hidden',
              activities.length < 2 && 'invisible',
            )}
            aria-label={t('runner.progress', { n: index + 1, total: activities.length })}
          >
            {activities.map((_, i) => (
              <li key={i} className="flex h-7 w-6 min-w-0 items-center justify-center">
                {i < index || (i === index && praise) ? (
                  <Star className="w-full fill-sun text-warning" aria-hidden />
                ) : i === index ? (
                  <Picture id="monkey-face" className="w-full scale-115" />
                ) : (
                  <span className="size-3.5 rounded-full bg-ink/20" />
                )}
              </li>
            ))}
          </ol>
          <MuteButton />
        </div>

        <div className="mx-auto flex w-full max-w-3xl items-center justify-center gap-3">
          <button
            type="button"
            onClick={listen}
            className="flex size-16 shrink-0 items-center justify-center rounded-full bg-sun text-ink chunky edge-amber-600"
            aria-label={t(muted ? 'runner.soundOn' : 'runner.listenAgain')}
          >
            {muted ? (
              <VolumeX className="size-8" aria-hidden />
            ) : (
              <Volume2 className="size-8" aria-hidden />
            )}
          </button>
          <h1 className="rounded-3xl bg-white px-5 py-2.5 text-xl font-extrabold shadow-md shadow-black/10 sm:text-3xl">
            {/* Without the voice a grown-up can read the question out. */}
            {muted ? activity.say : activity.prompt}
          </h1>
        </div>
        {needsVoice && (
          <button
            type="button"
            onClick={listen}
            className="chunky edge-green-900 mx-auto flex min-h-14 shrink-0 animate-[breathe_2s_ease-in-out_infinite] items-center gap-2 rounded-full bg-go px-5 text-xl font-extrabold text-white"
          >
            <Volume2 className="size-7" aria-hidden />
            {t('runner.soundOn')}
          </button>
        )}
      </div>

      <div className="relative flex w-full justify-center">
        <ActivityRunner
          key={index}
          activity={activity}
          pace={pace}
          onSolved={solved}
          onMiss={miss}
          onHit={() => effect('tap')}
        />
        {praise && (
          <div
            role="status"
            className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
          >
            <span className="flex animate-[celebrate_400ms_ease-out] items-center gap-3 rounded-child border-6 border-sun bg-white px-8 py-4 font-black text-4xl shadow-2xl">
              <span className={cn('block w-20', JOY[index % JOY.length])}>
                <Mina className="w-full" />
              </span>
              {praise}
            </span>
          </div>
        )}
      </div>

      <p
        aria-live="polite"
        className={cn(
          'flex min-h-11 items-center gap-2 rounded-full px-5 py-1 text-2xl font-extrabold text-warning',
          missMessage && 'bg-sun-50 shadow-md',
        )}
      >
        {missMessage && (
          <>
            <Picture id="monkey-face" className="size-9 animate-[wiggle_300ms_ease-in-out_2]" />
            {missMessage}
          </>
        )}
      </p>
    </div>
  );
}
