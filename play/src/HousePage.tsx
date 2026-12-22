import { Check, Lock } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent } from 'react';

import { cn } from './cn';
import { HOUSE_ITEMS, isWorn, TOYS, type HouseItem, type Toy } from './content/house';
import { HOUSE_HELLO, THANKS } from './content/lessons';
import { Picture } from './Picture';
import { paths } from './route';
import { useSound } from './sound';
import { buy, feedMonkey, moveItem, roundsPlayed, toggleItem, useProgress } from './store';
import { Title } from './Title';
import { BubblesToy, DrawingToy, PianoToy } from './Toys';

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** A thing in the room; drag it anywhere. */
function Movable({ item, x, y }: { item: HouseItem; x: number; y: number }) {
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
      <Picture id={item.icon} className="pointer-events-none size-full" />
    </span>
  );
}

function Room() {
  const { room, hat, face, bananas } = useProgress();
  const { say, note } = useSound();
  const [hops, setHops] = useState(0);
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
        role="group"
        aria-label="Phòng của khỉ con"
        className="relative aspect-square w-full overflow-hidden rounded-child bg-linear-to-b from-sun-50 from-55% to-[#e3bd8d] to-55% shadow-sm sm:aspect-4/3"
      >
        <span className="absolute left-[8%] top-[9%] size-[22%]">
          <Picture id="window" className="size-full" />
        </span>
        <button
          type="button"
          onClick={hop}
          aria-label="Khỉ con"
          className="absolute left-1/2 top-[58%] z-[58] size-[34%] -translate-x-1/2 -translate-y-1/2"
        >
          <span
            key={hops}
            className={cn('relative block size-full', hops > 0 && 'animate-[hop_500ms_ease-out]')}
          >
            <Picture id="monkey-face" className="size-full" />
            {face && <Picture id={face} className="absolute left-[20%] top-[14%] size-[60%]" />}
            {hat && <Picture id={hat} className="absolute -top-[36%] left-[18%] size-[64%]" />}
          </span>
        </button>
        {HOUSE_ITEMS.filter((i) => room[i.icon]).map((i) => (
          <Movable key={i.icon} item={i} {...room[i.icon]} />
        ))}
      </div>
      <button
        type="button"
        onClick={feed}
        disabled={bananas < 1}
        className="mx-auto mt-3 flex min-h-16 items-center gap-3 rounded-child bg-sun px-6 text-2xl font-extrabold active:scale-95 disabled:opacity-40"
      >
        <Picture id="banana" className="size-10" />
        Cho khỉ ăn
      </button>
    </div>
  );
}

function Shop() {
  const { bananas, owned, room, hat, face } = useProgress();
  const { effect } = useSound();
  const tap = (item: HouseItem) => {
    if (owned.includes(item.icon)) {
      toggleItem(item);
      effect('tap');
    } else {
      effect(buy(item) ? 'cheer' : 'retry');
    }
  };
  return (
    <section className="mt-6">
      <h2 className="mb-3 flex items-center gap-2 text-2xl font-extrabold">
        Cửa hàng
        <span className="ml-auto flex items-center gap-1 rounded-full bg-sun px-4 py-1">
          <Picture id="banana" className="size-8" />
          <span aria-label={`Bé có ${bananas} quả chuối`}>{bananas}</span>
        </span>
      </h2>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
        {HOUSE_ITEMS.map((item) => {
          const mine = owned.includes(item.icon);
          const inUse = isWorn(item)
            ? hat === item.icon || face === item.icon
            : Boolean(room[item.icon]);
          return (
            <button
              key={item.icon}
              type="button"
              onClick={() => tap(item)}
              aria-pressed={mine ? inUse : undefined}
              aria-label={mine ? item.name : `${item.name}, giá ${item.price} quả chuối`}
              className={cn(
                'flex min-h-32 flex-col items-center justify-center gap-1 rounded-child border-4 p-2 active:scale-95',
                inUse
                  ? 'border-success/50 bg-mint'
                  : mine
                    ? 'border-mint bg-white'
                    : 'border-white bg-white',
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
  useEffect(() => {
    if (toy || greeted.current) return;
    greeted.current = true;
    say(HOUSE_HELLO);
  }, [toy, say]);

  if (toy && toy in TOYS && rounds >= TOYS[toy as Toy].rounds) {
    return (
      <>
        <Title back={paths.house}>{TOYS[toy as Toy].name}</Title>
        {toy === 'bubbles' ? <BubblesToy /> : toy === 'piano' ? <PianoToy /> : <DrawingToy />}
      </>
    );
  }
  return (
    <>
      <Title back={paths.home}>Nhà của khỉ con</Title>
      <Room />
      <section className="mt-6">
        <h2 className="mb-3 text-2xl font-extrabold">Đồ chơi</h2>
        <div className="grid grid-cols-3 gap-3">
          {(Object.keys(TOYS) as Toy[]).map((id) => {
            const { rounds: needed, icon, name } = TOYS[id];
            const box =
              'flex min-h-36 flex-col items-center justify-center gap-2 rounded-child p-2 text-center text-lg font-extrabold';
            return rounds >= needed ? (
              <a
                key={id}
                href={paths.toy(id)}
                className={cn(box, 'bg-lavender shadow-sm active:scale-95')}
              >
                <Picture id={icon} className="size-16" />
                {name}
              </a>
            ) : (
              <span key={id} className={cn(box, 'bg-ink/5 text-ink-soft')}>
                <Lock className="size-10" aria-hidden />
                <span>
                  {rounds}/{needed} màn
                </span>
              </span>
            );
          })}
        </div>
      </section>
      <Shop />
    </>
  );
}
