import { useEffect, useState } from 'react';

import { Confetti } from './Confetti';
import type { HouseItem } from './content/house';
import { GIFT } from './content/lessons';
import { Picture } from './Picture';
import { paths } from './route';
import { useSound } from './sound';
import { giftsWaiting, openGift, useProgress } from './store';
import { Title } from './Title';

const TAPS = 3;

/** Tap the box three times and it opens. There is always something inside. */
export function GiftPage() {
  const { say, note, effect } = useSound();
  const waiting = giftsWaiting(useProgress());
  const [taps, setTaps] = useState(0);
  const [found, setFound] = useState<HouseItem | { bananas: number } | null>(null);

  useEffect(() => {
    say(GIFT);
  }, [say]);

  const tap = () => {
    note(330 + taps * 110);
    if (taps + 1 < TAPS) {
      setTaps(taps + 1);
      return;
    }
    setFound(openGift());
    setTaps(0);
    effect('cheer');
  };

  return (
    <>
      <Title back={paths.home}>Quà của bé</Title>
      <div className="mx-auto flex max-w-xl flex-col items-center gap-6 rounded-child bg-white p-6 text-center shadow-sm">
        {found ? (
          <>
            <Confetti />
            <div className="flex size-52 animate-[celebrate_400ms_ease-out] items-center justify-center rounded-full bg-sun">
              <Picture id={'icon' in found ? found.icon : 'banana'} className="size-36" />
            </div>
            <p className="text-3xl font-extrabold">
              {'icon' in found ? `Bé có ${found.name}!` : `Bé có ${found.bananas} quả chuối!`}
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              {waiting > 0 && (
                <button
                  type="button"
                  onClick={() => setFound(null)}
                  className="flex min-h-16 items-center gap-3 rounded-child bg-rose px-6 text-2xl font-extrabold active:scale-95"
                >
                  <Picture id="wrapped-gift" className="size-10" />
                  Mở quà nữa
                </button>
              )}
              <a
                href={paths.house}
                className="flex min-h-16 items-center gap-3 rounded-child bg-brand px-6 text-2xl font-extrabold text-white active:scale-95"
              >
                <Picture id="house-with-garden" className="size-10" />
                Vào nhà khỉ
              </a>
            </div>
          </>
        ) : waiting > 0 ? (
          <button
            type="button"
            onClick={tap}
            aria-label="Mở quà"
            className="active:scale-90"
            style={{ transform: `scale(${1 + taps * 0.12})` }}
          >
            <Picture
              id="wrapped-gift"
              className="size-56 animate-[wiggle_600ms_ease-in-out_infinite]"
            />
          </button>
        ) : (
          <>
            <Picture id="wrapped-gift" className="size-32 opacity-40" />
            <p className="text-2xl font-bold">Bé chơi thêm vài bài để có quà mới nhé!</p>
          </>
        )}
      </div>
    </>
  );
}
