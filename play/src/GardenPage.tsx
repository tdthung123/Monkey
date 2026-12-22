import { useEffect, useRef, useState } from 'react';

import { cn } from './cn';
import {
  CHOOSE_SEED,
  GARDEN_HELLO,
  GROWN,
  HARVEST_BANANAS,
  HARVESTED,
  SEEDS,
  WATERED,
} from './content/garden';
import { Mina } from './Mina';
import { Picture } from './Picture';
import { paths } from './route';
import { useSound } from './sound';
import { gardenOf, harvest, localDay, plantSeed, useProgress, waterPlant } from './store';
import { sign } from './styles';
import { Title } from './Title';

/** A garden bed with whatever grows on it. */
function Plant({ seed, water, thirsty }: { seed: string; water: number; thirsty: boolean }) {
  const grown = water >= GROWN;
  return (
    <>
      {water === 0 ? (
        <span className="absolute bottom-[24%] left-1/2 h-[9%] w-[14%] -translate-x-1/2 rounded-full bg-[#f3d9a4]" />
      ) : (
        <Picture
          id={grown ? seed : 'seedling'}
          className={cn(
            'absolute bottom-[22%] left-1/2 origin-bottom -translate-x-1/2 animate-[sprout_600ms_ease-out]',
            grown ? 'h-[66%]' : water === 1 ? 'h-[34%]' : 'h-[56%]',
          )}
        />
      )}
      {grown ? (
        <Picture
          id="sparkles"
          className="absolute right-[6%] top-[6%] size-[28%] animate-[twinkle_1.500s_ease-in-out_infinite]"
        />
      ) : (
        <>
          {water > 0 && <Picture id={seed} className="absolute left-[7%] top-[7%] size-[24%]" />}
          <Picture
            id={thirsty ? 'droplet' : 'smiling-face-with-smiling-eyes'}
            className={cn(
              'absolute right-[7%] top-[7%] size-[26%]',
              thirsty && 'animate-[float_2s_ease-in-out_infinite]',
            )}
          />
        </>
      )}
    </>
  );
}

/** Plants grow by one step on every day they are watered. A forgotten day harms nothing. */
export function GardenPage() {
  const { say, effect } = useSound();
  const progress = useProgress();
  const garden = gardenOf(progress);
  const [planting, setPlanting] = useState<number | null>(null);
  const [joy, setJoy] = useState(0);
  const today = localDay();
  const seeds = useRef<HTMLElement>(null);

  // On a low screen the seeds are below the edge: bring them into sight.
  useEffect(() => {
    if (planting !== null) seeds.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [planting]);
  useEffect(() => {
    say(GARDEN_HELLO);
  }, [say]);

  const tap = (i: number) => {
    const plant = garden[i];
    if (!plant) {
      setPlanting(i);
      say(CHOOSE_SEED);
      return;
    }
    if (plant.water >= GROWN) {
      harvest(i);
      effect('cheer');
      say(HARVESTED, 0.4);
    } else if (plant.last !== today) {
      waterPlant(i);
      effect('correct');
      say(WATERED, 0.4);
    } else {
      effect('tap');
      say(WATERED);
      return;
    }
    setJoy((n) => n + 1);
  };

  return (
    <>
      <Title back={paths.home}>Vườn của bé</Title>
      <div className="mx-auto max-w-2xl">
        <div className="relative z-10 -mb-3 flex items-end justify-between px-3">
          <span
            key={joy}
            className={cn('block w-24 sm:w-32', joy > 0 && 'animate-[hop_500ms_ease-out]')}
          >
            <Mina className="w-full" />
          </span>
          <span className={cn(sign, 'mb-6 flex items-center gap-2 text-2xl')}>
            <Picture id="banana" className="size-8" />
            <span aria-label={`Bé có ${progress.bananas} quả chuối`}>{progress.bananas}</span>
          </span>
        </div>
        <div className="grid grid-cols-3 gap-3 rounded-child border-4 border-white bg-[#8ed35f] p-3 shadow-xl sm:gap-5 sm:p-5 short:grid-cols-6">
          {garden.map((plant, i) => (
            <button
              key={i}
              type="button"
              onClick={() => tap(i)}
              data-plot={plant ? `${plant.seed}:${plant.water}` : 'empty'}
              aria-label={
                !plant
                  ? 'Ô đất trống, chạm để trồng cây'
                  : plant.water >= GROWN
                    ? 'Thu hoạch'
                    : plant.last === today
                      ? 'Cây đã được tưới hôm nay'
                      : 'Tưới cây'
              }
              className={cn(
                'relative aspect-square overflow-hidden rounded-3xl bg-[#d9f2b8] active:scale-95',
                planting === i && 'outline-6 outline-sun',
              )}
            >
              <span className="absolute inset-x-[6%] bottom-[7%] h-[24%] rounded-[50%] bg-[#8a5a30]" />
              <span className="absolute inset-x-[12%] bottom-[14%] h-[14%] rounded-[50%] bg-[#a8733f]" />
              {plant ? (
                <Plant seed={plant.seed} water={plant.water} thirsty={plant.last !== today} />
              ) : (
                <span className="absolute inset-0 flex items-center justify-center pb-[18%] font-black text-5xl text-[#5a9a35]">
                  +
                </span>
              )}
            </button>
          ))}
        </div>
        {planting !== null ? (
          <section ref={seeds} className="mt-5 scroll-mb-4 rounded-child bg-white/95 p-4 shadow-lg">
            <h2 className="mb-3 text-center font-black text-2xl">{CHOOSE_SEED}</h2>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
              {SEEDS.map(([seed, name]) => (
                <button
                  key={seed}
                  type="button"
                  data-seed={seed}
                  onClick={() => {
                    plantSeed(planting, seed);
                    setPlanting(null);
                    effect('correct');
                    setJoy((n) => n + 1);
                  }}
                  aria-label={name}
                  className="chunky edge-amber-300 flex aspect-square items-center justify-center rounded-3xl border-4 border-white bg-sun-50"
                >
                  <Picture id={seed} className="size-3/4" />
                </button>
              ))}
            </div>
          </section>
        ) : (
          <ol className="mx-auto mt-5 flex w-fit items-center gap-2 rounded-full bg-white px-5 py-2 font-extrabold shadow-md">
            {['droplet', 'seedling', 'sunflower', 'banana'].map((icon, i) => (
              <li key={icon} className="flex items-center gap-2">
                {i > 0 && <span aria-hidden>›</span>}
                <Picture id={icon} className="size-9" />
                {icon === 'banana' && `+${HARVEST_BANANAS}`}
              </li>
            ))}
          </ol>
        )}
      </div>
    </>
  );
}
