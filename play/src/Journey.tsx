import { ArrowLeft, ArrowRight, BookOpen, Lock, Star } from 'lucide-react';
import { useEffect, useState } from 'react';

import { cn } from './cn';
import { Confetti } from './Confetti';
import {
  ENDING,
  FOUND,
  HUNT,
  INTRO,
  MORE_ROUNDS,
  NEXT_STOP,
  NOT_HERE,
  STOPS,
  type Actor,
  type Stop,
  type StoryPage,
} from './content/journey';
import { LESSONS } from './content/lessons';
import { Monkey } from './Monkey';
import { Picture } from './Picture';
import { Rays } from './Rays';
import { paths } from './route';
import { useSound } from './sound';
import {
  finishStop,
  goldenBananas,
  levelKey,
  roundsPlayed,
  seeIntro,
  stopState,
  useProgress,
} from './store';
import { goButton, panel, sign, sunButton } from './styles';
import { Title } from './Title';

/** The stop Mina is at: the first one not finished, or the last one. */
const whereIs = (journey: string[]) =>
  STOPS.find((s) => !journey.includes(s.id)) ?? STOPS[STOPS.length - 1];

function BananaCount() {
  const got = goldenBananas(useProgress());
  return (
    <span
      className={cn(sign, 'flex w-fit items-center gap-2 px-4! text-2xl')}
      role="img"
      aria-label={`Đã tìm được ${got} trên ${STOPS.length} quả chuối vàng`}
    >
      <Picture id="golden-banana" className="size-9" />
      {got}/{STOPS.length}
    </span>
  );
}

/** The way in from the home page. */
export function JourneyBanner() {
  const progress = useProgress();
  const stop = whereIs(progress.journey);
  const got = goldenBananas(progress);
  return (
    <a
      href={paths.journey}
      className="chunky edge-amber-600 relative block overflow-hidden rounded-child border-4 border-white bg-white"
    >
      <Picture
        id={`scene:${stop.id}`}
        className="h-44 w-full object-cover! object-[50%_60%] sm:h-56"
      />
      <Monkey
        hat="non-la"
        className="absolute! bottom-16 left-[6%] w-20 drop-shadow-lg sm:bottom-20 sm:w-28"
      />
      <span className="flex items-center gap-3 px-4 py-2 text-left">
        <span className="flex-1 text-2xl font-black leading-tight sm:text-3xl">
          Mina du lịch Việt Nam
        </span>
        <span className="flex items-center gap-1 text-xl font-extrabold">
          <Picture id="golden-banana" className="size-9" />
          {got}/{STOPS.length}
        </span>
      </span>
    </a>
  );
}

// --- the map -----------------------------------------------------------------------------

/** Longitude and latitude to the 100x170 box of the map; a little stretched, to fit the pins. */
const at = ([lon, lat]: number[]) =>
  `${((lon - 101.3) * 7.87).toFixed(1)} ${((23.7 - lat) * 10.9).toFixed(1)}`;
// prettier-ignore
const LAND = [
  [102.1, 22.4], [102.8, 22.6], [103.5, 22.7], [104.1, 22.8], [104.8, 23.0], [105.3, 23.35],
  [105.9, 22.95], [106.6, 22.9], [106.7, 22.2], [107.4, 21.65], [108.0, 21.5], [107.4, 21.1],
  [106.9, 20.75], [106.6, 20.3], [105.95, 19.95], [105.8, 19.2], [105.7, 18.75], [106.3, 18.2],
  [106.5, 17.7], [107.1, 17.0], [107.7, 16.5], [108.25, 16.1], [108.9, 15.3], [109.1, 14.3],
  [109.25, 13.5], [109.4, 12.8], [109.25, 12.0], [109.0, 11.4], [108.2, 10.9], [107.2, 10.4],
  [106.8, 10.3], [106.6, 9.6], [106.2, 9.35], [105.5, 9.1], [105.2, 8.7], [104.75, 8.6],
  [104.85, 9.3], [105.0, 9.9], [104.5, 10.4], [105.1, 10.9], [105.8, 10.95], [106.2, 11.1],
  [105.9, 11.6], [106.5, 11.75], [107.4, 12.3], [107.6, 12.8], [107.5, 13.7], [107.5, 14.7],
  [107.6, 15.4], [107.2, 16.1], [106.6, 16.7], [106.0, 17.3], [105.7, 17.7], [105.2, 18.4],
  [104.5, 18.8], [103.9, 19.3], [104.6, 19.6], [104.9, 20.0], [104.5, 20.4], [103.9, 20.8],
  [103.1, 20.9], [102.7, 21.6],
];
// prettier-ignore
const ISLANDS: Array<{ name?: string; spots: number[][] }> = [
  { name: 'Hoàng Sa', spots: [[111.6, 16.5], [112.3, 16.8], [112.0, 16.1], [112.7, 16.3]] },
  { name: 'Trường Sa', spots: [[111.9, 8.7], [113.0, 9.6], [112.6, 10.3], [113.6, 8.9], [113.4, 10.6]] },
  { spots: [[104.0, 10.25], [106.6, 8.7]] },
];

function MapPage() {
  const progress = useProgress();
  const { say } = useSound();
  const here = whereIs(progress.journey);
  const rounds = roundsPlayed(progress);
  const nextState = stopState(progress, STOPS.indexOf(here));

  useEffect(() => {
    if (nextState !== 'done') say(nextState === 'soon' ? MORE_ROUNDS : NEXT_STOP);
    // Only on arrival, not again when the child taps around.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <Title back={paths.home}>Bản đồ của Mina</Title>
      <div className="mx-auto flex max-w-lg flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <BananaCount />
          <a
            href={paths.story('intro')}
            className="chunky edge-sky-700 flex min-h-14 items-center gap-2 rounded-full bg-white whitespace-nowrap px-4 text-base font-black text-brand sm:text-lg"
          >
            <BookOpen className="size-6" aria-hidden />
            Chuyện của Mina
          </a>
        </div>
        {nextState === 'soon' && (
          <a href={paths.home} className={cn(sunButton, 'text-xl! leading-tight')}>
            <Lock className="size-7 shrink-0" aria-hidden />
            Chơi thêm {here.rounds - rounds} màn để đến {here.name}
          </a>
        )}
        <div
          role="group"
          aria-label="Bản đồ Việt Nam"
          className="relative aspect-[100/170] w-full overflow-hidden rounded-child border-6 border-white bg-linear-to-b from-[#7fd3f5] to-[#3fa9e0] shadow-xl shadow-black/15"
        >
          <svg viewBox="0 0 100 170" className="absolute inset-0 size-full" aria-hidden>
            <g fill="none" stroke="#fff" strokeOpacity=".5" strokeLinecap="round">
              <path d="M70 60q3-2 6 0t6 0M80 120q3-2 6 0t6 0M8 140q3-2 6 0t6 0M62 158q3-2 6 0t6 0M78 24q3-2 6 0t6 0" />
            </g>
            <path
              d={`M${LAND.map(at).join('L')}Z`}
              fill="#8fd46a"
              stroke="#fff6d8"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            {ISLANDS.map(({ name, spots }, i) => (
              <g key={i} fill="#8fd46a" stroke="#fff6d8" strokeWidth=".6">
                {spots.map((spot) => {
                  const [x, y] = at(spot).split(' ');
                  return <circle key={x + y} cx={x} cy={y} r="1.3" />;
                })}
                {name && (
                  <text
                    x={Number(at(spots[0]).split(' ')[0]) + 3}
                    y={Number(at(spots[0]).split(' ')[1]) - 6}
                    fontSize="4"
                    fontWeight="800"
                    fill="#0b3d63"
                    stroke="none"
                    textAnchor="middle"
                  >
                    {name}
                  </text>
                )}
              </g>
            ))}
            <polyline
              points={STOPS.map((s) => s.at.join(',')).join(' ')}
              fill="none"
              stroke="#e8662e"
              strokeWidth="1.5"
              strokeDasharray="0.1 3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          {STOPS.map((stop, i) => {
            const state = stopState(progress, i);
            const open = state === 'done' || state === 'open';
            const pin = (
              <>
                <span
                  className={cn(
                    'relative flex size-13 items-center justify-center rounded-full border-4 sm:size-20',
                    state === 'done' ? 'border-sun' : 'border-white',
                    open ? 'chunky edge-amber-700' : 'bg-slate-200 text-ink-soft',
                    state === 'open' && 'animate-[breathe_1.6s_ease-in-out_infinite]',
                  )}
                >
                  {open ? (
                    <Picture
                      id={`scene:${stop.id}:square`}
                      className="size-full rounded-full object-cover!"
                    />
                  ) : (
                    <Lock className="size-6" aria-hidden />
                  )}
                  {state === 'done' && (
                    <Picture
                      id="golden-banana"
                      className="absolute -right-3 -top-3 size-9 drop-shadow"
                    />
                  )}
                </span>
                <span className="relative z-10 mt-0.5 whitespace-nowrap rounded-full bg-white px-2 text-sm font-black shadow sm:text-lg">
                  {stop.name}
                </span>
                {stop === here && (
                  <Monkey
                    hat={progress.hat}
                    face={progress.face}
                    className="absolute! -left-9 top-0 w-10 drop-shadow-md sm:-left-13 sm:w-14"
                  />
                )}
              </>
            );
            const box =
              'absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center';
            const style = { left: `${stop.at[0]}%`, top: `${(stop.at[1] / 170) * 100}%` };
            return open ? (
              <a key={stop.id} href={paths.stop(stop.id)} className={box} style={style}>
                {pin}
              </a>
            ) : (
              <button
                key={stop.id}
                type="button"
                onClick={() => say(state === 'soon' ? MORE_ROUNDS : NEXT_STOP)}
                className={box}
                style={style}
              >
                {pin}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}

// --- stories -----------------------------------------------------------------------------

/** A picture of the story. Mina and grandmother are drawn, the rest are pictures. */
function Figure({ who }: { who: string }) {
  if (who === 'ba') return <Monkey hat="khan-dong" face="glasses" className="w-full" />;
  if (who.startsWith('mina')) return <Monkey hat={who.split(':')[1]} className="w-full" />;
  return <Picture id={who} className="w-full" />;
}

/** Everything on a page hops when touched. */
function StoryActor({ actor: [who, x, y, size] }: { actor: Actor }) {
  const { note } = useSound();
  const [hops, setHops] = useState(0);
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-hidden
      onClick={() => {
        setHops(hops + 1);
        note(330 + x * 4);
      }}
      className="absolute -translate-x-1/2 -translate-y-1/2"
      style={{ left: `${x}%`, top: `${y}%`, width: `${size}%` }}
    >
      <span
        key={hops}
        className={cn('block drop-shadow-md', hops > 0 && 'animate-[hop_500ms_ease-out]')}
      >
        <Figure who={who} />
      </span>
    </button>
  );
}

const frame =
  'relative aspect-8/5 w-full overflow-hidden rounded-child border-6 border-white bg-white shadow-xl shadow-black/15 short:w-[58%] short:shrink-0';
const spread =
  'mx-auto flex w-full max-w-3xl flex-col items-center gap-4 short:max-w-none short:flex-row';

function Story({ pages, onEnd }: { pages: StoryPage[]; onEnd: () => void }) {
  const { say, stop } = useSound();
  const [index, setIndex] = useState(0);
  const page = pages[index];

  useEffect(() => {
    say(page.text, 0.2);
    return stop;
  }, [page, say, stop]);

  return (
    <div className={spread}>
      <div key={index} className={cn(frame, 'animate-[pop-in_300ms_ease-out]')}>
        <Picture id={`scene:${page.scene}`} className="absolute inset-0 size-full object-cover!" />
        {page.actors.map((actor, i) => (
          <StoryActor key={i} actor={actor} />
        ))}
      </div>
      <div className="flex w-full flex-col items-center gap-4">
        <button
          type="button"
          onClick={() => say(page.text)}
          className={cn(panel, 'w-full p-5 text-center text-2xl font-extrabold sm:text-3xl')}
        >
          {page.text}
        </button>
        <div className="flex w-full items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setIndex(index - 1)}
            disabled={index === 0}
            aria-label="Trang trước"
            className="chunky edge-slate-300 flex size-16 items-center justify-center rounded-full bg-white text-brand disabled:invisible"
          >
            <ArrowLeft className="size-8" aria-hidden />
          </button>
          <span className="flex gap-2" role="img" aria-label={`Trang ${index + 1}`}>
            {pages.map((_, i) => (
              <span
                key={i}
                className={cn('size-3.5 rounded-full', i === index ? 'bg-brand' : 'bg-white')}
              />
            ))}
          </span>
          <button
            type="button"
            onClick={() => (index + 1 < pages.length ? setIndex(index + 1) : onEnd())}
            aria-label="Trang sau"
            className={cn(goButton, 'px-8!')}
          >
            <ArrowRight className="size-10" aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}

/** Look behind the things until the golden banana turns up. */
function Hunt({ stop, onFound }: { stop: Stop; onFound: () => void }) {
  const { say, effect } = useSound();
  const [place] = useState(() => Math.floor(Math.random() * stop.hiding.length));
  const [looked, setLooked] = useState<number[]>([]);
  const found = looked.includes(place);

  useEffect(() => {
    say(HUNT, 0.2);
  }, [say]);

  const look = (i: number) => {
    if (found || looked.includes(i)) return;
    setLooked([...looked, i]);
    if (i === place) {
      effect('cheer');
      setTimeout(onFound, 1300);
    } else {
      effect('tap');
      say(NOT_HERE, 0.2);
    }
  };

  return (
    <div className={spread}>
      <div className={frame} role="group" aria-label="Tìm chuối vàng">
        <Picture id={`scene:${stop.id}`} className="absolute inset-0 size-full object-cover!" />
        {stop.hiding.map(([icon, x, y, size], i) => {
          const open = looked.includes(i);
          return (
            <button
              key={icon}
              type="button"
              onClick={() => look(i)}
              aria-label={`Chỗ trốn ${i + 1}`}
              data-here={i === place}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${x}%`, top: `${y}%`, width: `${size}%` }}
            >
              {i === place && (
                <Picture
                  id="golden-banana"
                  className={cn(
                    'absolute left-[10%] top-0 w-4/5 transition-transform duration-400',
                    found ? '-translate-y-[85%] scale-140' : '-translate-y-[12%] scale-50',
                  )}
                />
              )}
              <span
                className={cn(
                  'relative block drop-shadow-md transition-transform duration-400',
                  open ? 'translate-x-1/4 rotate-12 opacity-80' : 'animate-[wiggle_2s_infinite]',
                )}
              >
                <Picture id={icon} className="w-full" />
              </span>
            </button>
          );
        })}
      </div>
      <p className={cn(panel, 'w-full p-5 text-center text-2xl font-extrabold sm:text-3xl')}>
        {looked.length && !found ? NOT_HERE : HUNT}
      </p>
    </div>
  );
}

function Found({ stop, last }: { stop: Stop; last: boolean }) {
  const { say } = useSound();
  useEffect(() => {
    say(FOUND, 0.2);
  }, [say]);
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-4 overflow-hidden rounded-child border-4 border-white bg-white/95 p-6 text-center shadow-xl">
      <Confetti />
      <div className="relative isolate flex animate-[celebrate_400ms_ease-out] items-center justify-center gap-4 py-4">
        <Rays />
        <Picture id="golden-banana" className="size-24 drop-shadow-lg" />
        <Picture id={stop.souvenir.icon} className="size-36 drop-shadow-lg" />
      </div>
      <p className="text-3xl font-black text-brand-dark">Bé có {stop.souvenir.name}!</p>
      <BananaCount />
      <div className="flex flex-wrap justify-center gap-4">
        <a href={paths.house} className={sunButton}>
          <Picture id="house-with-garden" className="size-10" />
          Vào nhà Mina
        </a>
        <a href={last ? paths.story('ending') : paths.stop(stop.id)} className={goButton}>
          Đi tiếp
          <ArrowRight className="size-8" aria-hidden />
        </a>
      </div>
    </div>
  );
}

/** Story, then the hunt, then the souvenir. Told again, it ends after the hunt all the same. */
function StopStory({ stop }: { stop: Stop }) {
  const [part, setPart] = useState<'story' | 'hunt' | 'found'>('story');
  if (part === 'story') return <Story pages={stop.story} onEnd={() => setPart('hunt')} />;
  if (part === 'hunt')
    return (
      <Hunt
        stop={stop}
        onFound={() => {
          finishStop(stop);
          setPart('found');
        }}
      />
    );
  return <Found stop={stop} last={stop === STOPS[STOPS.length - 1]} />;
}

// --- one stop ----------------------------------------------------------------------------

function StopPage({ stop }: { stop: Stop }) {
  const progress = useProgress();
  const visited = progress.journey.includes(stop.id);
  return (
    <>
      <Title back={paths.journey}>{stop.name}</Title>
      <div className="mx-auto flex max-w-3xl flex-col gap-6 pb-6">
        <a
          href={paths.story(stop.id)}
          className="chunky edge-amber-700 relative block overflow-hidden rounded-child border-6 border-white bg-white"
        >
          <Picture id={`scene:${stop.id}`} className="aspect-8/5 w-full object-cover! short:h-56" />
          <Monkey
            hat={progress.hat}
            face={progress.face}
            className="absolute! bottom-[24%] left-[12%] w-[20%] drop-shadow-lg short:w-24"
          />
          <span className="flex items-center justify-center gap-3 bg-go p-3 text-2xl font-black text-white sm:text-3xl">
            <BookOpen className="size-9" aria-hidden />
            {visited ? 'Nghe lại truyện' : 'Nghe truyện, tìm chuối vàng'}
          </span>
        </a>
        <div className="grid grid-cols-2 gap-4">
          {stop.lessons.map((id) => {
            const lesson = LESSONS.find((l) => l.id === id)!;
            return (
              <a
                key={id}
                href={lesson.levels > 1 ? paths.levels(id) : paths.play(id, 1)}
                className="chunky edge-sky-500 flex flex-col items-center gap-2 rounded-child border-4 border-white bg-white p-4 text-center"
              >
                <Picture id={lesson.icon} className="size-20 drop-shadow-md" />
                <span className="text-xl font-black leading-tight sm:text-2xl">{lesson.title}</span>
                <span className="mt-auto flex gap-1" aria-hidden>
                  {Array.from({ length: lesson.levels }, (_, i) => (
                    <Star
                      key={i}
                      className={cn(
                        'size-6',
                        progress.done[levelKey(id, i + 1)]
                          ? 'fill-sun text-warning'
                          : 'fill-ink/5 text-ink/25',
                      )}
                    />
                  ))}
                </span>
              </a>
            );
          })}
        </div>
        {visited && (
          <a href={paths.journey} className={cn(sunButton, 'self-center')}>
            <Picture id="world-map" className="size-10" />
            Xem bản đồ
          </a>
        )}
      </div>
    </>
  );
}

const leave = (to: string) => {
  window.location.hash = to;
};

export function JourneyPage({ id, part }: { id?: string; part?: string }) {
  const progress = useProgress();
  const introSeen = progress.journey.includes('intro');
  const endIntro = () => {
    seeIntro();
    leave(paths.journey);
  };

  if (id === 'intro' || (!id && !introSeen)) {
    return (
      <>
        <Title back={introSeen ? paths.journey : paths.home}>Chuyện của Mina</Title>
        <Story pages={INTRO} onEnd={endIntro} />
      </>
    );
  }
  if (id === 'ending' && goldenBananas(progress) === STOPS.length) {
    return (
      <>
        <Title back={paths.journey}>Chúc mừng năm mới!</Title>
        <Confetti />
        <Story pages={[ENDING]} onEnd={() => leave(paths.journey)} />
      </>
    );
  }
  const index = STOPS.findIndex((s) => s.id === id);
  const state = index < 0 ? 'locked' : stopState(progress, index);
  if (state !== 'done' && state !== 'open') return <MapPage />;
  const stop = STOPS[index];
  if (part !== 'story') return <StopPage stop={stop} />;
  return (
    <>
      <Title back={paths.stop(stop.id)}>{stop.name}</Title>
      <StopStory stop={stop} />
    </>
  );
}
