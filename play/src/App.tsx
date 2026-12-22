import { Home, Lock, Play, RotateCcw, Star } from 'lucide-react';
import { useEffect, useState } from 'react';

import { AdultPage } from './AdultPage';
import { cn } from './cn';
import { FINISHED, LESSONS, TOPICS } from './content/lessons';
import { STICKERS } from './content/vocab';
import { MuteButton } from './MuteButton';
import { Confetti } from './Confetti';
import { GiftPage } from './GiftPage';
import { HousePage } from './HousePage';
import { Picture } from './Picture';
import { Player } from './Player';
import { paths, useRoute } from './route';
import { useSound } from './sound';
import { Title } from './Title';
import { finishLevel, giftsWaiting, levelKey, useProgress, type Progress } from './store';
import type { Lesson } from './types';

const lessonPath = (l: Lesson) => (l.levels > 1 ? paths.levels(l.id) : paths.play(l.id, 1));
const levelsDone = (l: Lesson, p: Progress) =>
  Array.from({ length: l.levels }, (_, i) => p.done[levelKey(l.id, i + 1)]).filter(Boolean).length;

/** First lesson not finished yet, taking the topics in turn so that days are varied. */
function suggest(progress: Progress): Lesson {
  const byTopic = TOPICS.map((topic) => LESSONS.filter((l) => l.topic === topic.id));
  const longest = Math.max(...byTopic.map((list) => list.length));
  const inTurn = Array.from({ length: longest }, (_, i) =>
    byTopic.flatMap((list) => list[i] ?? []),
  ).flat();
  return (
    inTurn.find((l) => levelsDone(l, progress) < l.levels) ??
    inTurn[progress.days.length % inTurn.length]
  );
}

function DoneStar() {
  return (
    <span className="absolute right-2 top-2 flex size-10 items-center justify-center rounded-full bg-sun">
      <Star className="size-6 fill-white text-warning" aria-hidden />
      <span className="sr-only">Đã xong</span>
    </span>
  );
}

function HomePage() {
  const progress = useProgress();
  const next = suggest(progress);
  const collected = STICKERS.filter((s) => progress.stickers[s]).length;
  return (
    <div className="flex flex-col gap-4">
      <a
        href={lessonPath(next)}
        className="flex items-center gap-4 rounded-child bg-brand p-4 text-white shadow-sm active:scale-[.98] sm:p-6"
      >
        <span className="flex size-24 shrink-0 items-center justify-center rounded-child bg-white">
          <Picture id={next.icon} className="size-18" />
        </span>
        <span className="flex-1">
          <span className="block text-lg font-bold">Chơi tiếp nào!</span>
          <span className="block text-2xl font-extrabold sm:text-3xl">{next.title}</span>
        </span>
        <Play className="size-12 shrink-0 fill-white" aria-hidden />
      </a>
      {giftsWaiting(progress) > 0 && (
        <a
          href={paths.gift}
          className="flex items-center justify-center gap-4 rounded-child bg-rose p-3 text-2xl font-extrabold shadow-sm active:scale-[.98]"
        >
          <Picture
            id="wrapped-gift"
            className="size-16 animate-[wiggle_600ms_ease-in-out_infinite]"
          />
          Có quà cho bé!
        </a>
      )}
      <nav className="grid grid-cols-2 gap-4 md:grid-cols-3" aria-label="Chủ đề">
        {TOPICS.map((topic) => {
          const lessons = LESSONS.filter((l) => l.topic === topic.id);
          const done = lessons.filter((l) => levelsDone(l, progress) === l.levels).length;
          return (
            <a
              key={topic.id}
              href={paths.topic(topic.id)}
              className={cn(
                'flex min-h-44 flex-col items-center justify-center gap-2 rounded-child p-4 text-center shadow-sm active:scale-95',
                topic.color,
              )}
            >
              <Picture id={topic.icon} className="size-20" />
              <span className="text-2xl font-extrabold">{topic.name}</span>
              <span className="flex items-center gap-1 text-lg font-bold">
                <Star className="size-5 fill-white text-warning" aria-hidden />
                {done}/{lessons.length}
                <span className="sr-only">bài đã xong</span>
              </span>
            </a>
          );
        })}
      </nav>
      <div className="grid grid-cols-2 gap-4">
        <a
          href={paths.house}
          className="flex min-h-36 flex-col items-center justify-center gap-2 rounded-child bg-white p-4 text-center text-xl font-extrabold shadow-sm active:scale-95 sm:text-2xl"
        >
          <Picture id="house-with-garden" className="size-16" />
          Nhà của khỉ con
          <span className="flex items-center gap-1 text-lg font-bold">
            <Picture id="banana" className="size-6" />
            {progress.bananas}
          </span>
        </a>
        <a
          href={paths.stickers}
          className="flex min-h-36 flex-col items-center justify-center gap-2 rounded-child bg-white p-4 text-center text-xl font-extrabold shadow-sm active:scale-95 sm:text-2xl"
        >
          <Picture id="glowing-star" className="size-16" />
          Hình dán của bé
          <span className="text-lg font-bold">
            {collected}/{STICKERS.length}
          </span>
        </a>
      </div>
    </div>
  );
}

function TopicPage({ id }: { id: string }) {
  const progress = useProgress();
  const topic = TOPICS.find((x) => x.id === id);
  if (!topic) return <HomePage />;
  return (
    <>
      <Title back={paths.home}>{topic.name}</Title>
      {(['lesson', 'game'] as const).map((kind) =>
        LESSONS.some((l) => l.topic === id && l.kind === kind) ? (
          <section key={kind} className="mb-8">
            <h2 className="mb-3 text-2xl font-extrabold">
              {kind === 'lesson' ? 'Bài học' : 'Trò chơi'}
            </h2>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
              {LESSONS.filter((l) => l.topic === id && l.kind === kind).map((l) => (
                <a
                  key={l.id}
                  href={lessonPath(l)}
                  className="relative flex min-h-44 flex-col items-center justify-center gap-3 rounded-child bg-white p-4 text-center shadow-sm active:scale-95"
                >
                  <Picture id={l.icon} className="size-20" />
                  <span className="text-xl font-extrabold sm:text-2xl">{l.title}</span>
                  {l.levels > 1 && (
                    <span className="flex gap-2" aria-hidden>
                      {Array.from({ length: l.levels }, (_, i) => (
                        <Star
                          key={i}
                          className={cn(
                            'size-6',
                            progress.done[levelKey(l.id, i + 1)]
                              ? 'fill-sun text-warning'
                              : 'fill-mist text-ink/30',
                          )}
                        />
                      ))}
                    </span>
                  )}
                  {levelsDone(l, progress) === l.levels && <DoneStar />}
                </a>
              ))}
            </div>
          </section>
        ) : null,
      )}
    </>
  );
}

function LevelsPage({ lesson }: { lesson: Lesson }) {
  const progress = useProgress();
  return (
    <>
      <Title back={paths.topic(lesson.topic)}>{lesson.title}</Title>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {Array.from({ length: lesson.levels }, (_, i) => i + 1).map((level) => {
          const done = Boolean(progress.done[levelKey(lesson.id, level)]);
          return (
            <a
              key={level}
              href={paths.play(lesson.id, level)}
              aria-label={`Màn ${level}`}
              className={cn(
                'relative flex min-h-40 items-center justify-center rounded-child text-7xl font-extrabold shadow-sm active:scale-95',
                done ? 'bg-mint' : 'bg-white',
              )}
            >
              {level}
              {done && <DoneStar />}
            </a>
          );
        })}
      </div>
    </>
  );
}

function PlayPage({ lesson, level }: { lesson: Lesson; level: number }) {
  const { say, stop, effect } = useSound();
  const [round, setRound] = useState(() => ({ n: 0, activities: lesson.build(level) }));
  const [reward, setReward] = useState<{ sticker: string; bananas: number } | null>(null);
  const progress = useProgress();
  const back = lesson.levels > 1 ? paths.levels(lesson.id) : paths.topic(lesson.topic);

  useEffect(() => stop, [stop]);

  const finish = (firstTry: number, questions: number) => {
    setReward(finishLevel(lesson.id, level, firstTry, questions));
    effect('cheer');
    say(FINISHED, 0.5);
  };
  const again = () => {
    setReward(null);
    setRound((r) => ({ n: r.n + 1, activities: lesson.build(level) }));
  };

  if (reward) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-6 rounded-child bg-white p-6 text-center shadow-sm">
        <Confetti />
        <h1 className="text-4xl font-extrabold">Bé giỏi lắm!</h1>
        <div className="flex size-40 animate-[celebrate_400ms_ease-out] items-center justify-center rounded-full bg-sun">
          <Picture id={reward.sticker} className="size-28" />
        </div>
        <p className="text-2xl font-bold">Bé được tặng một hình dán</p>
        <p
          className="flex gap-1 rounded-full bg-sun-50 px-4 py-2"
          role="img"
          aria-label={`${reward.bananas} quả chuối`}
        >
          {Array.from({ length: reward.bananas }, (_, i) => (
            <Picture key={i} id="banana" className="size-12" />
          ))}
        </p>
        {giftsWaiting(progress) > 0 && (
          <a
            href={paths.gift}
            className="flex min-h-20 w-full items-center justify-center gap-3 rounded-child bg-rose px-6 text-2xl font-extrabold active:scale-95"
          >
            <Picture
              id="wrapped-gift"
              className="size-14 animate-[wiggle_600ms_ease-in-out_infinite]"
            />
            Mở quà
          </a>
        )}
        <div className="flex flex-wrap justify-center gap-4">
          <button
            type="button"
            onClick={again}
            className="flex min-h-16 items-center gap-3 rounded-child bg-mint px-6 text-2xl font-extrabold active:scale-95"
          >
            <RotateCcw className="size-8" aria-hidden />
            Chơi lại
          </button>
          {level < lesson.levels ? (
            <a
              href={paths.play(lesson.id, level + 1)}
              className="flex min-h-16 items-center gap-3 rounded-child bg-brand px-6 text-2xl font-extrabold text-white active:scale-95"
            >
              <Play className="size-8 fill-white" aria-hidden />
              Màn {level + 1}
            </a>
          ) : (
            <a
              href={paths.home}
              className="flex min-h-16 items-center gap-3 rounded-child bg-brand px-6 text-2xl font-extrabold text-white active:scale-95"
            >
              <Home className="size-8" aria-hidden />
              Về nhà
            </a>
          )}
        </div>
      </div>
    );
  }

  return <Player key={round.n} activities={round.activities} onFinish={finish} back={back} />;
}

function StickersPage() {
  const { stickers } = useProgress();
  return (
    <>
      <Title back={paths.home}>Hình dán của bé</Title>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
        {STICKERS.map((s) => (
          <li
            key={s}
            className={cn(
              'relative flex aspect-square items-center justify-center rounded-child',
              stickers[s] ? 'bg-white shadow-sm' : 'bg-ink/5',
            )}
          >
            {stickers[s] ? (
              <Picture id={s} className="size-3/5" />
            ) : (
              <span className="text-4xl font-extrabold text-ink/25">?</span>
            )}
            {stickers[s] > 1 && (
              <span className="absolute bottom-1 right-1 rounded-full bg-sun px-2 text-lg font-extrabold">
                {stickers[s]}
              </span>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

function Page({ route }: { route: string[] }) {
  const [page, id, levelText] = route;
  const lesson = LESSONS.find((l) => l.id === id);
  if (page === 'topic') return <TopicPage id={id} />;
  if (page === 'stickers') return <StickersPage />;
  if (page === 'house') return <HousePage toy={id} />;
  if (page === 'gift') return <GiftPage />;
  if (page === 'adult') return <AdultPage />;
  if (page === 'levels' && lesson) return <LevelsPage lesson={lesson} />;
  if (page === 'play' && lesson) {
    const level = Math.min(lesson.levels, Math.max(1, Math.trunc(Number(levelText)) || 1));
    return <PlayPage key={`${id}/${level}`} lesson={lesson} level={level} />;
  }
  return <HomePage />;
}

export function App() {
  const route = useRoute();
  const path = route.join('/');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [path]);

  return (
    <div className="mx-auto min-h-dvh max-w-5xl px-4 pb-10 pt-3 font-child">
      {/* Playing: the whole screen is for the game, Player has its own close button. */}
      <header className={cn(route[0] === 'play' ? 'hidden' : 'flex', 'mb-3 items-center gap-3')}>
        <a href={paths.home} className="flex flex-1 items-center gap-3" aria-label="Về nhà">
          <span className="flex size-14 items-center justify-center rounded-full bg-sun">
            <Picture id="monkey-face" className="size-10" />
          </span>
          <span className="text-2xl font-extrabold">Bé vui học</span>
        </a>
        <MuteButton />
        <a
          href={paths.adult}
          aria-label="Góc người lớn"
          className="flex size-11 items-center justify-center rounded-full bg-white text-ink-soft shadow-sm"
        >
          <Lock className="size-5" aria-hidden />
        </a>
      </header>
      <main>
        <Page route={route} />
      </main>
    </div>
  );
}
