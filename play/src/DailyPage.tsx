import { useEffect } from 'react';

import { Confetti } from './Confetti';
import { factOf, QUEST_DONE, questOf } from './content/daily';
import { Picture } from './Picture';
import { Rays } from './Rays';
import { paths } from './route';
import { useSound } from './sound';
import { cn } from './cn';
import { localDay, openSurprise, questState, SURPRISE_BANANAS, useProgress } from './store';
import { giftButton, goButton } from './styles';
import { Title } from './Title';

/** On the home page: today's small task, or its box when it is done. */
export function DailyBanner() {
  const state = questState(useProgress());
  const quest = questOf(localDay());
  return (
    <a
      href={paths.daily}
      data-quest={state}
      className={cn(giftButton, 'edge-violet-900 bg-violet-600! px-3! py-1 sm:text-3xl!')}
    >
      <Picture
        id={state === 'opened' ? factOf(localDay())[0] : 'wrapped-gift'}
        className={cn(
          'size-16 shrink-0',
          state === 'done' && 'animate-[wiggle_600ms_ease-in-out_infinite]',
        )}
      />
      <span className="flex-1 leading-tight">
        {state === 'done' ? 'Mở hộp bất ngờ!' : 'Bất ngờ mỗi ngày'}
      </span>
      {state === 'todo' && (
        <Picture id={quest.icon} className="size-14 shrink-0 rounded-full bg-white p-2" />
      )}
    </a>
  );
}

const placeOf = (topic: ReturnType<typeof questOf>['topic']) =>
  topic === 'draw'
    ? paths.toy('drawing')
    : topic === 'vietnam'
      ? paths.journey
      : paths.topic(topic);

export function DailyPage() {
  const { say, effect } = useSound();
  const state = questState(useProgress());
  const day = localDay();
  const quest = questOf(day);
  const [icon, fact] = factOf(day);
  const words = state === 'todo' ? quest.text : state === 'done' ? QUEST_DONE : fact;

  useEffect(() => {
    say(words, state === 'opened' ? 0.5 : 0);
  }, [say, words, state]);

  return (
    <>
      <Title back={paths.home}>Bất ngờ mỗi ngày</Title>
      <div className="mx-auto flex max-w-xl flex-col items-center gap-5 overflow-hidden rounded-child border-4 border-white bg-white/95 p-6 text-center shadow-xl">
        {state === 'done' ? (
          <button
            type="button"
            onClick={() => {
              openSurprise();
              effect('cheer');
            }}
            aria-label="Mở hộp bất ngờ"
            className="relative isolate p-6 active:scale-90"
          >
            <Rays />
            <Picture
              id="wrapped-gift"
              className="size-52 animate-[wiggle_600ms_ease-in-out_infinite]"
            />
          </button>
        ) : (
          <div className="relative isolate flex size-48 items-center justify-center">
            {state === 'opened' && <Confetti />}
            <Rays />
            <Picture id={state === 'todo' ? quest.icon : icon} className="size-36 drop-shadow-lg" />
          </div>
        )}
        <p className="font-black text-2xl sm:text-3xl">{words}</p>
        {state === 'todo' && (
          <a href={placeOf(quest.topic)} className={goButton}>
            Đi thôi!
          </a>
        )}
        {state === 'opened' && (
          <>
            <p className="flex items-center gap-2 rounded-full bg-sun-50 px-5 py-2 font-black text-2xl">
              +{SURPRISE_BANANAS} <Picture id="banana" className="size-9" />
            </p>
            <p className="text-lg font-bold text-ink-soft">Ngày mai có hộp bất ngờ mới.</p>
          </>
        )}
      </div>
    </>
  );
}
