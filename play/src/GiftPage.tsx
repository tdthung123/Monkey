import { useEffect, useState } from 'react';

import { Confetti } from './Confetti';
import type { HouseItem } from './content/house';
import { GIFT } from './content/lessons';
import { Picture } from './Picture';
import { Rays } from './Rays';
import { paths } from './route';
import { useSound } from './sound';
import { giftButton, goButton } from './styles';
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
      <div className="mx-auto flex max-w-xl flex-col items-center gap-6 overflow-hidden rounded-child border-4 border-white bg-white/95 p-6 text-center shadow-xl">
        {found ? (
          <>
            <Confetti />
            <div className="relative isolate flex size-52 animate-[celebrate_400ms_ease-out] items-center justify-center">
              <Rays />
              <Picture
                id={'icon' in found ? found.icon : 'banana'}
                className="size-40 drop-shadow-lg"
              />
            </div>
            <p className="font-black text-3xl">
              {'icon' in found ? `Bé có ${found.name}!` : `Bé có ${found.bananas} quả chuối!`}
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              {waiting > 0 && (
                <button type="button" onClick={() => setFound(null)} className={giftButton}>
                  <Picture id="wrapped-gift" className="size-10" />
                  Mở quà nữa
                </button>
              )}
              <a href={paths.house} className={goButton}>
                <Picture id="house-with-garden" className="size-10" />
                Vào nhà Mina
              </a>
            </div>
          </>
        ) : waiting > 0 ? (
          <button
            type="button"
            onClick={tap}
            aria-label="Mở quà"
            className="relative isolate p-6 active:scale-90"
            style={{ transform: `scale(${1 + taps * 0.12})` }}
          >
            <Rays />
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
