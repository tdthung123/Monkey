import { Home, Lock, Play, RotateCcw, Star } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';

import { AboutLink, AboutPage } from './AboutPage';
import { AdultPage } from './AdultPage';
import { nextLesson, suggestions } from './content/ages';
import { DUO_GAMES } from './content/duo';
import { InstallCard } from './InstallHelp';
import { playMusic } from './music';
import { Problem } from './Problem';
import { isNew, WelcomePage } from './WelcomePage';
import { cn } from './cn';
import { ASK_TOPIC } from './content/daily';
import { MINA_SAYS, stopOf, STOPS } from './content/journey';
import { FINISHED, LESSONS, TOPICS } from './content/lessons';
import { todayFor, type Place } from './content/today';
import { STICKERS } from './content/vocab';
import { Mina } from './Mina';
import { JourneyPage } from './Journey';
import { MuteButton } from './MuteButton';
import { Confetti } from './Confetti';
import { GardenPage } from './GardenPage';
import { levelFor, paceFor, wasHard } from './pace';
import { GiftPage } from './GiftPage';
import { HousePage } from './HousePage';
import { Picture } from './Picture';
import { Player } from './Player';
import { paths, useRoute } from './route';
import { Rays } from './Rays';
import { Hills, Scene } from './Scene';
import { effect, useSound } from './sound';
import { giftButton, goButton, roundButton, sign, sunButton } from './styles';
import { Title } from './Title';
import { DailyBanner, DailyPage } from './DailyPage';
import { DuoPage } from './DuoPage';
import { children, currentChild, faceOf, useChildren } from './profiles';
import { countPlayTime, restNow, useRest } from './rest';
import { RestScreen } from './RestScreen';
import { seasonOf } from './season';
import { wasAsked, WhoPage } from './WhoPage';
import {
  finishLevel,
  current,
  gardenWaits,
  giftsWaiting,
  goldenBananas,
  levelKey,
  localDay,
  questState,
  roundsPlayed,
  useProgress,
  type Progress,
} from './store';
import type { Lesson } from './types';
import { world, type WorldId } from './worlds';

const lessonPath = (l: Lesson) => (l.levels > 1 ? paths.levels(l.id) : paths.play(l.id, 1));
/** Where the lesson was chosen: its topic, or a stop of the journey. */
const listOf = (l: Lesson) =>
  l.topic === 'vietnam' ? paths.stop(stopOf(l.id)?.id ?? '') : paths.topic(l.topic);
const levelsDone = (l: Lesson, p: Progress) =>
  Array.from({ length: l.levels }, (_, i) => p.done[levelKey(l.id, i + 1)]).filter(Boolean).length;

function DoneStar() {
  return (
    <span className="absolute -right-2 -top-2 z-10 flex size-12 rotate-12 items-center justify-center rounded-full border-4 border-white bg-sun shadow-md">
      <Star className="size-6 fill-white text-warning" aria-hidden />
      <span className="sr-only">Đã xong</span>
    </span>
  );
}

const JOYS = [
  'animate-[hop_500ms_ease-out]',
  'animate-[spin-hop_800ms_ease-in-out]',
  'animate-[wiggle_300ms_ease-in-out_3]',
];

/** Mina says something, a different thing every time. */
function TalkingMina() {
  const { say } = useSound();
  const [taps, setTaps] = useState(0);
  const season = seasonOf(new Date());
  const sayings = season ? [season.hello, ...MINA_SAYS] : MINA_SAYS;
  return (
    <button
      type="button"
      aria-label="Mina"
      onClick={() => {
        say(sayings[taps % sayings.length]);
        setTaps(taps + 1);
      }}
      className="w-28 shrink-0 sm:w-44 short:w-28"
    >
      <span key={taps} className={cn('block', taps > 0 && JOYS[taps % JOYS.length])}>
        <Mina className="w-full drop-shadow-lg" />
      </span>
    </button>
  );
}

/** On a holiday: its name, and something falling from the sky. */
function SeasonSign() {
  const season = seasonOf(new Date());
  if (!season) return null;
  return (
    <>
      <p
        data-season={season.id}
        className={cn(sign, 'mx-auto -mb-6 flex items-center gap-2 text-xl')}
      >
        <Picture id={season.prop} className="size-8" />
        {season.name}
      </p>
      {/* Outside of the page, whose entrance would move it. */}
      {createPortal(
        <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
          {Array.from({ length: 12 }, (_, i) => (
            <Picture
              key={i}
              id={season.falling[i % season.falling.length]}
              className="absolute -top-12 animate-[confetti_linear_infinite] opacity-80 motion-reduce:hidden"
              style={{
                left: `${(i * 37 + 5) % 100}%`,
                width: 18 + ((i * 7) % 18),
                animationDuration: `${14 + ((i * 5) % 11)}s`,
                animationDelay: `${-i * 2.1}s`,
              }}
            />
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}

/** One of today's three. */
function TodayCard({
  href,
  icon,
  name,
  done,
  tint,
}: {
  href: string;
  icon: string;
  name: string;
  done: boolean;
  tint: (typeof TINTS)[number];
}) {
  return (
    <a
      href={href}
      data-today={href}
      className="chunky relative flex flex-col items-center gap-2 rounded-child border-4 border-white p-2 text-center font-black text-lg leading-tight sm:p-4 sm:text-3xl"
      style={{ ...edge(tint.edge), background: `linear-gradient(${tint.from}, ${tint.to})` }}
    >
      <Picture id={icon} className="size-20 drop-shadow-md sm:size-32" />
      {name}
      {done && <DoneStar />}
    </a>
  );
}

const placeCard = (place: Place) => {
  if (place === 'garden') return { href: paths.garden, icon: 'sunflower', name: 'Vườn của bé' };
  if (place === 'drawing')
    return { href: paths.toy('drawing'), icon: 'artist-palette', name: 'Góc vẽ' };
  if (place === 'journey') return { href: paths.journey, icon: 'non-la', name: 'Mina du lịch' };
  const game = DUO_GAMES.find((g) => g.id === place.duo)!;
  return { href: paths.duoGame(game.id), icon: game.icon, name: `${game.name} cùng bố mẹ` };
};

/** The way to everything else. */
function Door({
  href,
  icon,
  name,
  note,
  waiting,
  className = 'bg-white edge-sky-300',
}: {
  href: string;
  icon: string;
  name: string;
  note?: string;
  /** Something to do there. */
  waiting?: boolean;
  className?: string;
}) {
  return (
    <a
      href={href}
      className={cn(
        'chunky relative flex flex-col items-center gap-1 rounded-child p-2 text-center font-extrabold leading-tight sm:text-2xl',
        className,
      )}
    >
      <Picture id={icon} className="size-14 sm:size-20" />
      {name}
      {note && <span className="text-sm text-ink-soft sm:text-lg">{note}</span>}
      {waiting && (
        <span className="absolute -right-1 -top-1 size-6 rounded-full border-4 border-white bg-pink-600">
          <span className="sr-only">Có việc cho bé</span>
        </span>
      )}
    </a>
  );
}

function HomePage() {
  const progress = useProgress();
  const child = currentChild(useChildren());
  const inTurn = suggestions(child.age, (l) => levelsDone(l, progress));
  const day = localDay();
  const levelsOf = (l: Lesson) =>
    Array.from({ length: l.levels }, (_, i) => progress.done[levelKey(l.id, i + 1)]);
  const today = todayFor(day, child.age, (l) => levelsOf(l).every((r) => r && r.last !== day));
  const lessons = [today.lesson, today.game];
  // Everything is finished: start over, another one every day.
  const next =
    inTurn.find((l) => !lessons.includes(l)) ?? LESSONS[progress.days.length % LESSONS.length];
  const collected = STICKERS.filter((s) => progress.stickers[s]).length;
  return (
    <div className="flex flex-col gap-6">
      <SeasonSign />
      <div className="flex items-end gap-1 pt-6 sm:justify-center sm:gap-4">
        <TalkingMina />
        <a
          href={lessonPath(next)}
          className="relative mb-6 flex min-w-0 flex-1 flex-col items-center gap-2 rounded-child bg-white p-4 text-center shadow-xl shadow-black/10 sm:max-w-md"
        >
          <span
            aria-hidden
            className="absolute -left-2 bottom-8 size-6 rotate-45 rounded-sm bg-white"
          />
          <span className="flex items-center gap-3 text-left">
            <Picture id={next.icon} className="size-14 shrink-0 sm:size-18" />
            <span className="min-w-0 font-black text-2xl leading-tight sm:text-3xl">
              {child.name && (
                <span className="block break-words text-lg text-brand-dark sm:text-2xl">
                  {child.name} ơi!
                </span>
              )}
              {next.title}
            </span>
          </span>
          <span
            className={cn(
              goButton,
              'w-full animate-[breathe_2s_ease-in-out_infinite] min-h-16! gap-2! whitespace-nowrap px-2! text-lg! sm:text-2xl!',
            )}
          >
            <Play className="size-6 shrink-0 fill-white sm:size-8" aria-hidden />
            {roundsPlayed(progress) > 0 ? 'Chơi tiếp nào!' : 'Bắt đầu nào!'}
          </span>
        </a>
      </div>
      {giftsWaiting(progress) > 0 && (
        <a href={paths.gift} className={cn(giftButton, 'px-3! py-1 sm:text-3xl!')}>
          <Picture
            id="wrapped-gift"
            className="size-16 animate-[wiggle_600ms_ease-in-out_infinite]"
          />
          Có quà cho bé!
        </a>
      )}
      <DailyBanner />
      <section>
        <h2 className={cn(sign, 'mb-3 w-fit text-2xl')}>Hôm nay mình chơi</h2>
        <div className="grid grid-cols-3 gap-3 sm:gap-5">
          {lessons.map((l, i) => (
            <TodayCard
              key={l.id}
              href={lessonPath(l)}
              icon={l.icon}
              name={l.title}
              done={levelsOf(l).some((r) => r?.last === day)}
              tint={TINTS[i]}
            />
          ))}
          <TodayCard {...placeCard(today.place)} done={false} tint={TINTS[2]} />
        </div>
      </section>
      <nav aria-label="Tất cả các nơi">
        <h2 className={cn(sign, 'mb-3 w-fit text-2xl')}>Đi đâu nữa nào?</h2>
        <div className="grid grid-cols-3 gap-3 sm:gap-5">
          <Door
            href={paths.lessons}
            icon="books"
            name="Bài học"
            className="col-span-2 justify-center bg-sun edge-amber-600"
          />
          <Door href={paths.topic('fun')} icon="ferris-wheel" name="Khu vui chơi" />
          <Door href={paths.duo} icon="people-hugging" name="Chơi cùng bố mẹ" />
          <Door
            href={paths.journey}
            icon="non-la"
            name="Du lịch Việt Nam"
            note={`${goldenBananas(progress)}/${STOPS.length} chặng`}
          />
          <Door
            href={paths.garden}
            icon="sunflower"
            name="Vườn của bé"
            waiting={gardenWaits(progress)}
          />
          <Door
            href={paths.house}
            icon="house-with-garden"
            name="Nhà của Mina"
            note={`${progress.bananas} quả chuối`}
          />
          <Door href={paths.toy('drawing')} icon="artist-palette" name="Góc vẽ" />
          <Door
            href={paths.stickers}
            icon="glowing-star"
            name="Hình dán"
            note={`${collected}/${STICKERS.length}`}
          />
        </div>
      </nav>
      <InstallCard />
      <AboutLink />
    </div>
  );
}

/** Everything to learn, by topic. */
function LessonsPage() {
  const progress = useProgress();
  const { say } = useSound();
  useEffect(() => {
    say(ASK_TOPIC);
  }, [say]);
  return (
    <>
      <Title back={paths.home}>Bài học</Title>
      <nav className="grid grid-cols-2 gap-4 md:grid-cols-3" aria-label="Chủ đề">
        {TOPICS.filter((topic) => topic.id !== 'fun').map((topic, i) => {
          const lessons = LESSONS.filter((l) => l.topic === topic.id);
          const done = lessons.filter((l) => levelsDone(l, progress) === l.levels).length;
          const { sky, hero } = world(topic.id);
          return (
            <a
              key={topic.id}
              href={paths.topic(topic.id)}
              className="chunky flex flex-col overflow-hidden rounded-child border-4 border-white bg-white text-center"
              style={edge(world(topic.id).hills[2])}
            >
              <span
                className="relative block h-32 overflow-hidden sm:h-40"
                style={{ background: `linear-gradient(${sky[0]}, ${sky[1]})` }}
              >
                <Hills id={topic.id} className="absolute bottom-0 h-1/2 w-full" />
                <Picture
                  id={hero}
                  className="absolute bottom-1 left-[8%] h-4/5 origin-bottom animate-[sway_4s_ease-in-out_infinite]"
                />
                <span
                  className="absolute right-[8%] top-[12%] animate-[float_5s_ease-in-out_infinite]"
                  style={{ animationDelay: `${-i}s` }}
                >
                  <Picture id={topic.icon} className="size-14 drop-shadow-md sm:size-18" />
                </span>
              </span>
              <span className="flex flex-1 flex-col items-center gap-1 px-3 pb-3 pt-2">
                <span className="font-black text-2xl leading-tight sm:text-3xl">{topic.name}</span>
                <span className="flex w-full items-center gap-2 text-lg font-extrabold">
                  <Star className="size-6 shrink-0 fill-sun text-warning" aria-hidden />
                  <span aria-hidden className="h-3 flex-1 overflow-hidden rounded-full bg-ink/10">
                    <span
                      className="block h-full rounded-full bg-success"
                      style={{ width: `${(done / lessons.length) * 100}%` }}
                    />
                  </span>
                  {done}/{lessons.length}
                  <span className="sr-only">bài đã xong</span>
                </span>
              </span>
            </a>
          );
        })}
      </nav>
    </>
  );
}

/** Cheerful backgrounds for the lesson pictures, one after the other. */
const TINTS = [
  { from: '#8fdcff', to: '#3aa5ef', edge: '#1a6fb3' },
  { from: '#ffe27a', to: '#ffb52e', edge: '#c47a08' },
  { from: '#ffb3d2', to: '#fb6fa6', edge: '#b93470' },
  { from: '#a6ecae', to: '#4cc36a', edge: '#24833f' },
  { from: '#d6c2ff', to: '#9a74f0', edge: '#6240b5' },
];
const edge = (color: string) => ({ '--edge': color }) as CSSProperties;

function TopicPage({ id }: { id: string }) {
  const progress = useProgress();
  const topic = TOPICS.find((x) => x.id === id);
  if (!topic) return <HomePage />;
  return (
    <>
      <Title back={id === 'fun' ? paths.home : paths.lessons}>{topic.name}</Title>
      {(['lesson', 'game'] as const).map((kind) =>
        LESSONS.some((l) => l.topic === id && l.kind === kind) ? (
          <section key={kind} className="mb-8">
            <h2 className={cn(sign, 'mb-4 flex w-fit items-center gap-2 text-2xl')}>
              <Picture id={kind === 'lesson' ? 'open-book' : 'puzzle-piece'} className="size-9" />
              {kind === 'lesson' ? 'Bài học' : 'Trò chơi'}
            </h2>
            <div className="grid grid-cols-2 gap-x-4 gap-y-5 md:grid-cols-3 lg:grid-cols-4">
              {LESSONS.filter((l) => l.topic === id && l.kind === kind).map((l, i) => {
                const tint = TINTS[i % TINTS.length];
                return (
                  <a
                    key={l.id}
                    href={lessonPath(l)}
                    className="chunky relative flex flex-col rounded-child border-4 border-white bg-white text-center"
                    style={edge(tint.edge)}
                  >
                    <span
                      className="flex h-28 items-center justify-center rounded-t-3xl sm:h-32"
                      style={{ background: `radial-gradient(${tint.from}, ${tint.to})` }}
                    >
                      <Picture id={l.icon} className="size-22 drop-shadow-md" />
                    </span>
                    <span className="flex flex-1 flex-col items-center justify-center gap-1 px-2 py-3">
                      <span className="font-black text-xl leading-tight sm:text-2xl">
                        {l.title}
                      </span>
                      {l.levels > 1 && (
                        <span className="flex gap-1" aria-hidden>
                          {Array.from({ length: l.levels }, (_, n) => (
                            <Star
                              key={n}
                              className={cn(
                                'size-7',
                                progress.done[levelKey(l.id, n + 1)]
                                  ? 'fill-sun text-warning'
                                  : 'fill-ink/5 text-ink/25',
                              )}
                            />
                          ))}
                        </span>
                      )}
                    </span>
                    {levelsDone(l, progress) === l.levels && <DoneStar />}
                  </a>
                );
              })}
            </div>
          </section>
        ) : null,
      )}
    </>
  );
}

function LevelsPage({ lesson }: { lesson: Lesson }) {
  const progress = useProgress();
  const offered = levelFor(lesson, progress);
  return (
    <>
      <Title back={listOf(lesson)}>{lesson.title}</Title>
      <div className="flex flex-col items-center gap-8 short:flex-row short:justify-center">
        <span className="relative isolate flex size-48 items-center justify-center short:size-36">
          <Rays />
          <span className="animate-[float_5s_ease-in-out_infinite]">
            <Picture id={lesson.icon} className="size-36 drop-shadow-xl short:size-28" />
          </span>
        </span>
        <div className="flex flex-wrap items-start justify-center gap-4 pb-10 sm:gap-10">
          {Array.from({ length: lesson.levels }, (_, i) => i + 1).map((level) => {
            const done = Boolean(progress.done[levelKey(lesson.id, level)]);
            const tint = TINTS[(level + 1) % TINTS.length];
            return (
              <a
                key={level}
                href={paths.play(lesson.id, level)}
                aria-label={`Màn ${level}`}
                className={cn(
                  'chunky relative flex size-26 items-center justify-center rounded-full border-6 border-white font-black text-6xl text-ink sm:size-36 sm:text-7xl',
                  level % 2 === 0 && 'mt-10',
                  level === offered && 'outline-6 outline-sun outline-offset-4',
                )}
                style={{
                  ...edge(tint.edge),
                  background: `radial-gradient(circle at 35% 25%, ${tint.from}, ${tint.to})`,
                }}
              >
                {level}
                {done && <DoneStar />}
                {level === offered && (
                  <Picture
                    id="backhand-index-pointing-up"
                    className="absolute -bottom-9 left-1/2 size-14 -translate-x-1/2 animate-[float_1.500s_ease-in-out_infinite]"
                  />
                )}
              </a>
            );
          })}
        </div>
      </div>
    </>
  );
}

/** Two of these fit side by side on a phone. */
const smallButton =
  'max-sm:flex-1 max-sm:gap-2! max-sm:whitespace-nowrap max-sm:px-3! max-sm:text-xl!';

function PlayPage({ lesson, level }: { lesson: Lesson; level: number }) {
  const { say, stop, effect } = useSound();
  const { age } = currentChild(useChildren());
  const newRound = (n: number) => ({
    n,
    activities: lesson.build(level),
    pace: paceFor(age, current().done[levelKey(lesson.id, level)]),
  });
  const [round, setRound] = useState(() => newRound(0));
  const [reward, setReward] = useState<{ sticker: string; bananas: number } | null>(null);
  const progress = useProgress();
  const back = lesson.levels > 1 ? paths.levels(lesson.id) : listOf(lesson);

  useEffect(() => stop, [stop]);

  const finish = (firstTry: number, questions: number) => {
    setReward(finishLevel(lesson.id, level, firstTry, questions));
    effect('cheer');
    say(FINISHED, 0.5);
  };
  const again = () => {
    setReward(null);
    setRound((r) => newRound(r.n + 1));
  };

  if (reward) {
    // Hard this time: once more is the better idea than the next level.
    const hard = wasHard(progress.done[levelKey(lesson.id, level)]);
    const next = nextLesson(lesson, age, (l) => levelsDone(l, progress));
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-5 rounded-child border-4 border-white bg-white/95 p-6 text-center shadow-xl">
        <Confetti />
        <h1 className="font-black text-4xl text-brand-dark sm:text-5xl">Bé giỏi lắm!</h1>
        <div className="relative isolate flex size-44 animate-[celebrate_400ms_ease-out] items-center justify-center">
          <Rays />
          <Picture id={reward.sticker} className="size-36 drop-shadow-lg" />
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
        {questState(progress) === 'done' && (
          <a href={paths.daily} className={cn(giftButton, 'edge-violet-900 w-full bg-violet-600!')}>
            <Picture id="wrapped-gift" className="size-12" />
            Mở hộp bất ngờ
          </a>
        )}
        {giftsWaiting(progress) > 0 && (
          <a href={paths.gift} className={cn(giftButton, 'w-full')}>
            <Picture
              id="wrapped-gift"
              className="size-14 animate-[wiggle_600ms_ease-in-out_infinite]"
            />
            Mở quà
          </a>
        )}
        <div className="flex flex-wrap justify-center gap-3 self-stretch sm:gap-4">
          <button
            type="button"
            onClick={again}
            className={cn(hard ? goButton : sunButton, smallButton)}
          >
            <RotateCcw className="size-8" aria-hidden />
            Chơi lại
          </button>
          {level < lesson.levels ? (
            <a href={paths.play(lesson.id, level + 1)} className={hard ? sunButton : goButton}>
              <Play className="size-8 fill-white" aria-hidden />
              Màn {level + 1}
            </a>
          ) : lesson.topic === 'vietnam' ? (
            <a href={listOf(lesson)} className={goButton}>
              <Picture id="world-map" className="size-9" />
              Đi tiếp
            </a>
          ) : (
            <>
              <a href={paths.home} className={cn(next ? sunButton : goButton, smallButton)}>
                <Home className="size-8" aria-hidden />
                Về nhà
              </a>
              {next && (
                <a
                  href={paths.play(next.id, levelFor(next, progress))}
                  className={cn(hard ? sunButton : goButton, 'w-full whitespace-nowrap px-4!')}
                >
                  <Play className="size-8 shrink-0 fill-white" aria-hidden />
                  Bài tiếp theo
                  <Picture id={next.icon} className="size-12 shrink-0 rounded-xl bg-white p-1" />
                  <span className="sr-only">: {next.title}</span>
                </a>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <Player
      key={round.n}
      activities={round.activities}
      onFinish={finish}
      back={back}
      pace={round.pace}
    />
  );
}

function StickersPage() {
  const { stickers } = useProgress();
  return (
    <>
      <Title back={paths.home}>Hình dán của bé</Title>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
        {STICKERS.map((s, i) => (
          <li
            key={s}
            className={cn(
              'relative flex aspect-square items-center justify-center rounded-child',
              stickers[s]
                ? 'border-4 border-white bg-white shadow-lg shadow-black/15'
                : 'border-4 border-dashed border-white/70 bg-white/35',
            )}
          >
            {stickers[s] ? (
              <Picture id={s} className={cn('size-3/4', i % 2 ? 'rotate-6' : '-rotate-6')} />
            ) : (
              // Its shadow, to make the child curious.
              <Picture id={`shadow:${s}`} className="size-3/5 opacity-30" />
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
  const child = currentChild(useChildren());
  const progress = useProgress();
  const [page, id, levelText] = route;
  const lesson = LESSONS.find((l) => l.id === id);
  if (page === 'topic') return <TopicPage id={id} />;
  if (page === 'lessons') return <LessonsPage />;
  if (page === 'stickers') return <StickersPage />;
  if (page === 'journey')
    return <JourneyPage key={`${id}/${levelText}`} id={id} part={levelText} />;
  if (page === 'house') return <HousePage toy={id} />;
  if (page === 'gift') return <GiftPage />;
  if (page === 'adult') return <AdultPage toBackup={id === 'restore'} />;
  if (page === 'garden') return <GardenPage />;
  if (page === 'about') return <AboutPage />;
  if (page === 'who') return <WhoPage />;
  if (page === 'daily') return <DailyPage />;
  if (page === 'duo') return <DuoPage key={id} id={id} />;
  if (page === 'levels' && lesson) return <LevelsPage lesson={lesson} />;
  if (page === 'play' && lesson) {
    const level = Math.min(lesson.levels, Math.max(1, Math.trunc(Number(levelText)) || 1));
    return <PlayPage key={`${id}/${level}`} lesson={lesson} level={level} />;
  }
  return isNew(child, progress) ? <WelcomePage child={child} /> : <HomePage />;
}

function worldOf(page: string, id: string, lesson?: Lesson): WorldId {
  if (page === 'topic') return TOPICS.find((x) => x.id === id)?.id ?? 'home';
  if (page === 'levels' || page === 'play') return lesson?.topic ?? 'home';
  if (page === 'journey') return 'vietnam';
  if (page === 'stickers') return 'sea';
  if (page === 'gift' || page === 'daily') return 'night';
  if (page === 'duo') return 'thinking';
  return 'home';
}

/** Who is playing; leads to the list of children. */
function WhoButton() {
  const child = currentChild(useChildren());
  return (
    <a
      href={paths.who}
      aria-label={child.name ? `Đang chơi: ${child.name}` : 'Ai đang chơi'}
      className={cn(roundButton, 'overflow-hidden border-4 border-sun')}
    >
      <Picture id={faceOf(child)} className="size-11" />
    </a>
  );
}

export function App() {
  const route = useRoute();
  const path = route.join('/');

  const lesson = LESSONS.find((l) => l.id === route[1]);
  const child = useChildren().current;

  const main = useRef<HTMLElement>(null);
  const first = useRef(true);
  useEffect(() => {
    window.scrollTo(0, 0);
    if (first.current) {
      first.current = false;
      return;
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    main.current?.animate([{ opacity: 0, transform: 'translateY(14px)' }, {}], {
      duration: 260,
      easing: 'ease-out',
    });
  }, [path]);
  useEffect(countPlayTime, []);
  useEffect(() => playMusic(() => restNow().until > 0), []);
  // A soft sound under every step from page to page.
  useEffect(() => {
    const tap = (e: MouseEvent) => {
      if ((e.target as Element).closest?.('a[href^="#"]')) effect('tap');
    };
    window.addEventListener('click', tap);
    return () => window.removeEventListener('click', tap);
  }, []);
  // Several children: ask once who it is today.
  useEffect(() => {
    if (children().list.length < 2 || path) return;
    if (!wasAsked()) window.location.hash = paths.who;
  }, [path]);

  const resting = useRest().until > 0 && route[0] !== 'adult';

  return (
    <>
      <div
        inert={resting}
        className={cn(
          'mx-auto min-h-dvh max-w-5xl px-4 pt-3 font-child',
          route[0] === 'play' ? 'pb-6 short:pb-2' : 'pb-16',
        )}
      >
        {route[0] !== 'adult' && <Scene id={worldOf(route[0], route[1], lesson)} />}
        {/* Playing: the whole screen is for the game, Player has its own close button. */}
        <header
          className={cn(
            route[0] === 'play' ? 'hidden' : 'flex',
            (['journey', 'duo'].includes(route[0]) || route[1] === 'drawing') && 'short:hidden',
            'mb-3 items-center gap-3',
          )}
        >
          <a href={paths.home} className="flex flex-1 items-center gap-3" aria-label="Về nhà">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-full border-4 border-white bg-sun shadow-md">
              <Picture id="monkey-face" className="size-10" />
            </span>
            <span className={cn(sign, 'whitespace-nowrap px-4! text-2xl max-sm:hidden')}>
              Bé vui học
            </span>
          </a>
          <WhoButton />
          <MuteButton />
          <a
            href={paths.adult}
            aria-label="Góc người lớn"
            className="flex size-11 items-center justify-center rounded-full bg-white text-ink-soft shadow-sm"
          >
            <Lock className="size-5" aria-hidden />
          </a>
        </header>
        <main ref={main}>
          <Problem path={path}>
            <Page key={child} route={route} />
          </Problem>
        </main>
      </div>
      {resting && <RestScreen key={child} />}
    </>
  );
}
