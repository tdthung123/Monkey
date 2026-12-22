import { Check, Lock } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent } from 'react';

import { cn } from './cn';
import { HOUSE_ITEMS, isWorn, TOYS, type HouseItem, type Toy } from './content/house';
import { SOUVENIRS } from './content/journey';
import { HOUSE_HELLO, THANKS } from './content/lessons';
import { DrawingPage } from './DrawingPage';
import { useDrawings } from './drawings';
import { Mina } from './Mina';
import { Picture } from './Picture';
import { paths } from './route';
import { useSound } from './sound';
import { sign, sunButton } from './styles';
import { buy, feedMonkey, moveItem, roundsPlayed, toggleItem, useProgress } from './store';
import { useChildren } from './profiles';
import { Title } from './Title';
import { BubblesToy, PianoToy } from './Toys';

/** Put into the room just now; `n` tells the same thing apart when it comes again. */
type Fresh = { item: HouseItem; n: number };

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** A thing in the room; drag it anywhere. */
function Movable({ item, x, y, fresh }: { item: HouseItem; x: number; y: number; fresh: boolean }) {
  // Where the finger is now; saved when it lifts.
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const at = drag ?? { x, y };
  const follow = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.parentElement!.getBoundingClientRect();
    setDrag({
      x: clamp(((e.clientX - box.left) / box.width) * 100, 6, 94),
      y: clamp(((e.clientY - box.top) / box.height) * 100, 8, 92),
    });
  };
  const drop = () => {
    if (drag) moveItem(item.icon, drag.x, drag.y);
    setDrag(null);
  };
  return (
    <span
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        follow(e);
      }}
      onPointerMove={(e) => drag && follow(e)}
      onPointerUp={drop}
      onPointerCancel={() => setDrag(null)}
      role="img"
      aria-label={item.name}
      className={cn(
        'absolute size-[19%] -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none',
        drag && 'scale-115 drop-shadow-xl',
      )}
      // What stands lower in the room is nearer.
      style={{ left: `${at.x}%`, top: `${at.y}%`, zIndex: drag ? 200 : Math.round(at.y) }}
    >
      <Picture
        id={item.icon}
        className={cn(
          'pointer-events-none size-full',
          fresh && 'animate-[celebrate_600ms_ease-out_500ms_2]',
        )}
      />
    </span>
  );
}

/** Wallpaper, a window with curtains, bunting, floorboards and a rug. */
function Walls() {
  return (
    <svg
      viewBox="0 0 120 100"
      preserveAspectRatio="none"
      className="absolute inset-0 size-full"
      aria-hidden
    >
      <defs>
        <pattern id="paper" width="12" height="12" patternUnits="userSpaceOnUse">
          <rect width="12" height="12" fill="#ffe3ec" />
          <rect width="6" height="12" fill="#ffd3e1" />
          <circle cx="9" cy="4" r="1" fill="#fff" />
        </pattern>
        <pattern id="boards" width="40" height="8" patternUnits="userSpaceOnUse">
          <rect width="40" height="8" fill="#e8b272" />
          <path d="M0 0h40M0 4h40M10 0v4M30 4v4" stroke="#cf9450" strokeWidth=".6" />
        </pattern>
      </defs>
      <rect width="120" height="60" fill="url(#paper)" />
      <rect y="58" width="120" height="42" fill="url(#boards)" />
      <rect y="56" width="120" height="3" fill="#fff" />
      <ellipse cx="60" cy="80" rx="40" ry="13" fill="#5bb7f0" />
      <ellipse cx="60" cy="80" rx="33" ry="10" fill="#a8dcfb" />
      <ellipse cx="60" cy="80" rx="24" ry="7" fill="#fff" opacity=".7" />
      <rect x="10" y="16" width="28" height="27" rx="2" fill="#fff" />
      <rect x="12" y="18" width="24" height="23" fill="#8fd8ff" />
      <circle cx="30" cy="24" r="3" fill="#ffd84d" />
      <path d="M12 36q7-7 13-2t11-1v8H12Z" fill="#7bcf56" />
      <path d="M24 18v23M12 29h24" stroke="#fff" strokeWidth="1.5" />
      <path d="M8 14h14q-1 15-12 18l-2 13ZM40 14H26q1 15 12 18l2 13Z" fill="#ff8a5c" />
      <rect x="6" y="12.5" width="36" height="2.5" rx="1.2" fill="#b9733a" />
      <path d="M0 1q60 14 120 0" fill="none" stroke="#fff" strokeWidth=".8" />
      {[8, 22, 36, 50, 64, 78, 92, 106].map((x, i) => {
        const y = 1 + (7 * x * (120 - x)) / 3600;
        const color = ['#ff6b8b', '#ffd84d', '#4cc36a', '#3aa5ef'][i % 4];
        return <path key={x} d={`M${x} ${y}h7l-3.5 8Z`} fill={color} />;
      })}
    </svg>
  );
}

/** Up to three drawings of the child, over the window's right. */
const PLACES = [
  { left: '66%', top: '15%' },
  { left: '82.5%', top: '15%' },
  { left: '82.5%', top: '36%' },
];
function Frames() {
  const { hung } = useProgress();
  const drawings = useDrawings(useChildren().current) ?? [];
  return hung
    .flatMap((id) => drawings.find((d) => d.id === id) ?? [])
    .slice(0, PLACES.length)
    .map((d, i) => (
      <a
        key={d.id}
        href={paths.toy('drawing')}
        aria-label="Tranh của bé"
        className="absolute z-1 block w-[15%]"
        style={PLACES[i]}
      >
        <img
          src={d.image}
          alt=""
          className="aspect-square w-full rounded-md border-4 border-[#b9733a] bg-white shadow-md"
        />
      </a>
    ));
}

/** The striped roof of the shop. */
function Awning() {
  return (
    <div
      aria-hidden
      className="h-7"
      style={{
        background:
          'radial-gradient(circle at 50% 0, #ff5d73 0 1.25rem, transparent 1.300rem) 0 0/5rem 100%, radial-gradient(circle at 50% 0, #fff 0 1.25rem, transparent 1.300rem) 2.500rem 0/5rem 100%',
      }}
    />
  );
}

/** `fresh`: what was just put there. */
function Room({ fresh }: { fresh: Fresh | null }) {
  const { room, bananas } = useProgress();
  const { say, note } = useSound();
  const [hops, setHops] = useState(0);
  const top = useRef<HTMLDivElement>(null);
  // The shop is far below: go and see the new thing.
  useEffect(() => {
    if (fresh) top.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [fresh]);
  const worn = fresh && isWorn(fresh.item);
  const hop = () => {
    setHops((n) => n + 1);
    note(523);
  };
  const feed = () => {
    if (!feedMonkey()) return;
    hop();
    say(THANKS);
  };
  return (
    <div className="mx-auto w-full max-w-2xl">
      <div
        ref={top}
        role="group"
        aria-label="Phòng của Mina"
        className="relative aspect-square w-full overflow-hidden rounded-child border-6 border-white shadow-xl shadow-black/15 sm:aspect-4/3"
      >
        <Walls />
        <Frames />
        <button
          type="button"
          onClick={hop}
          aria-label="Mina"
          className="absolute left-1/2 top-[56%] z-[62] w-[30%] -translate-x-1/2 -translate-y-1/2 sm:w-[25%]"
        >
          <span
            key={`${hops}/${worn ? fresh.n : 0}`}
            className={cn(
              'block',
              worn
                ? 'animate-[hop_500ms_ease-out_500ms_2]'
                : hops > 0 && 'animate-[hop_500ms_ease-out]',
            )}
          >
            <Mina className="w-full drop-shadow-md" />
          </span>
        </button>
        {[...HOUSE_ITEMS, ...SOUVENIRS]
          .filter((i) => room[i.icon])
          .map((i) => (
            <Movable key={i.icon} item={i} {...room[i.icon]} fresh={fresh?.item.icon === i.icon} />
          ))}
      </div>
      <button
        type="button"
        onClick={feed}
        disabled={bananas < 1}
        className={cn(sunButton, 'mx-auto mt-4 disabled:opacity-60')}
      >
        <Picture id="banana" className="size-10" />
        Cho Mina ăn
      </button>
    </div>
  );
}

/** What Mina brought home from the journey. The rest are still shadows. */
function Souvenirs({ onShow }: { onShow: (item: HouseItem) => void }) {
  const { owned, room, hat } = useProgress();
  const { effect } = useSound();
  return (
    <section className="mt-6">
      <h2 className={cn(sign, 'mb-3 w-fit text-2xl')}>Quà lưu niệm</h2>
      <div className="grid grid-cols-4 gap-3 md:grid-cols-8">
        {SOUVENIRS.map((item) => {
          const inUse = hat === item.icon || Boolean(room[item.icon]);
          return owned.includes(item.icon) ? (
            <button
              key={item.icon}
              type="button"
              onClick={() => {
                toggleItem(item);
                if (!inUse) onShow(item);
                effect('tap');
              }}
              aria-pressed={inUse}
              aria-label={item.name}
              className={cn(
                'chunky flex aspect-square items-center justify-center rounded-3xl border-4',
                inUse
                  ? 'edge-green-600 border-white bg-mint'
                  : 'edge-green-300 border-mint bg-white',
              )}
            >
              <Picture id={item.icon} className="size-3/4" />
            </button>
          ) : (
            <a
              key={item.icon}
              href={paths.journey}
              aria-label="Đi du lịch cùng Mina để có món này"
              className="flex aspect-square items-center justify-center rounded-3xl border-4 border-dashed border-white bg-white/50"
            >
              <Picture id={`shadow:${item.icon}`} className="size-3/5 opacity-30" />
            </a>
          );
        })}
      </div>
    </section>
  );
}

function Shop({ onShow }: { onShow: (item: HouseItem) => void }) {
  const { bananas, owned, room, hat, face } = useProgress();
  const { effect } = useSound();
  const tap = (item: HouseItem, inUse: boolean) => {
    if (owned.includes(item.icon)) {
      toggleItem(item);
      effect('tap');
      if (!inUse) onShow(item);
    } else if (buy(item)) {
      effect('cheer');
      onShow(item);
    } else {
      effect('retry');
    }
  };
  return (
    <section className="mt-6">
      <h2 className="flex items-center gap-2 rounded-t-child bg-white px-4 py-3 font-black text-3xl text-brand-dark">
        <Picture id="convenience-store" className="size-10" />
        Cửa hàng
        <span className="ml-auto flex items-center gap-1 rounded-full bg-sun px-4 text-2xl text-ink">
          <Picture id="banana" className="size-8" />
          <span aria-label={`Bé có ${bananas} quả chuối`}>{bananas}</span>
        </span>
      </h2>
      <Awning />
      <div className="grid grid-cols-3 gap-3 rounded-b-child bg-white/80 p-3 pt-6 sm:grid-cols-4 md:grid-cols-6">
        {HOUSE_ITEMS.map((item) => {
          const mine = owned.includes(item.icon);
          const inUse = isWorn(item)
            ? hat === item.icon || face === item.icon
            : Boolean(room[item.icon]);
          return (
            <button
              key={item.icon}
              type="button"
              onClick={() => tap(item, inUse)}
              aria-pressed={mine ? inUse : undefined}
              aria-label={mine ? item.name : `${item.name}, giá ${item.price} quả chuối`}
              className={cn(
                'flex min-h-32 flex-col items-center justify-center gap-1 rounded-child border-4 p-2 chunky',
                inUse
                  ? 'border-white bg-mint edge-green-600'
                  : mine
                    ? 'border-mint bg-white edge-green-300'
                    : 'border-white bg-sun-50 edge-amber-300',
              )}
            >
              <Picture
                id={item.icon}
                className={cn('size-16', !mine && bananas < item.price && 'opacity-40')}
              />
              {mine ? (
                <Check
                  className={cn('size-7', inUse ? 'text-success' : 'text-ink/25')}
                  aria-hidden
                />
              ) : (
                <span className="flex items-center gap-1 text-xl font-extrabold">
                  <Picture id="banana" className="size-5" />
                  {item.price}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function HousePage({ toy }: { toy?: string }) {
  const { say } = useSound();
  const rounds = roundsPlayed(useProgress());
  const greeted = useRef(false);
  const [fresh, setFresh] = useState<Fresh | null>(null);
  const show = (item: HouseItem) => setFresh((old) => ({ item, n: (old?.n ?? 0) + 1 }));
  useEffect(() => {
    if (toy || greeted.current) return;
    greeted.current = true;
    say(HOUSE_HELLO);
  }, [toy, say]);

  if (toy && toy in TOYS && rounds >= TOYS[toy as Toy].rounds) {
    return (
      <>
        <Title back={paths.house}>{TOYS[toy as Toy].name}</Title>
        {toy === 'bubbles' ? <BubblesToy /> : toy === 'piano' ? <PianoToy /> : <DrawingPage />}
      </>
    );
  }
  return (
    <>
      <Title back={paths.home}>Nhà của Mina</Title>
      <Room fresh={fresh} />
      <section className="mt-6">
        <h2 className={cn(sign, 'mb-3 w-fit text-2xl')}>Đồ chơi</h2>
        <div className="grid grid-cols-3 gap-3">
          {(Object.keys(TOYS) as Toy[]).map((id) => {
            const { rounds: needed, icon, name } = TOYS[id];
            const box =
              'flex min-h-36 flex-col items-center justify-center gap-2 rounded-child border-4 border-white p-2 text-center font-black text-lg leading-tight';
            return rounds >= needed ? (
              <a
                key={id}
                href={paths.toy(id)}
                className={cn(box, 'chunky edge-violet-600 bg-lavender')}
              >
                <Picture id={icon} className="size-16" />
                {name}
              </a>
            ) : (
              <span key={id} className={cn(box, 'bg-white/70 text-ink-soft')}>
                <Lock className="size-10" aria-hidden />
                <span>
                  {rounds}/{needed} màn
                </span>
              </span>
            );
          })}
        </div>
      </section>
      <Souvenirs onShow={show} />
      <Shop onShow={show} />
    </>
  );
}
