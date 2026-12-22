import { useState } from 'react';

import { cn } from '../cn';
import { Monkey } from '../Monkey';
import type { DressConfig, Wear } from '../types';
import { MediaImage, Tile, type RunnerProps } from './shared';
import { clampTries, HINT_AFTER } from './utils';

/** Where things go on Mina, who is drawn in a 5x7 box. */
const PLACES: Record<Exclude<Wear['place'], 'head' | 'face' | 'hand'>, string> = {
  neck: 'left-[27%] top-[52%] w-[46%]',
  body: 'left-[18%] top-[57%] w-[64%]',
  feet: 'left-[18%] top-[80%] w-[64%]',
};
const SKIES: Record<DressConfig['weather'], string> = {
  rain: 'from-[#6b7f99] to-[#b9c9d8]',
  cold: 'from-[#9ccbe8] to-[#f3faff]',
  sun: 'from-[#4fb8f5] to-[#fff0b0]',
  sea: 'from-[#5fcdf2] to-[#ffe9ad]',
};
const FALLING: Partial<Record<DressConfig['weather'], string>> = {
  rain: 'droplet',
  cold: 'snowflake',
};

/** dress: choose what suits the weather, and Mina puts it on. */
export function Dress({ config, onSolved, onMiss, onHit }: RunnerProps<DressConfig>) {
  const [worn, setWorn] = useState<Wear[]>([]);
  const [misses, setMisses] = useState(0);
  const [wrong, setWrong] = useState<string | null>(null);
  const isRight = (w: Wear) => config.right.includes(w.icon);
  const at = (place: Wear['place']) => worn.find((w) => w.place === place)?.icon;
  const falling = FALLING[config.weather];

  const take = (item: Wear) => {
    if (!isRight(item)) {
      setWrong(item.icon);
      setMisses(misses + 1);
      onMiss();
      return;
    }
    const next = [...worn, item];
    setWorn(next);
    setWrong(null);
    if (next.length === config.right.length)
      onSolved({ answer: config.right, tries: clampTries(misses + 1), hintUsed: false });
    else onHit();
  };

  return (
    <div
      data-game="dress"
      className="flex w-full max-w-2xl flex-col items-center gap-4 max-sm:gap-3 landscape:max-w-4xl landscape:flex-row"
    >
      <div
        className={cn(
          'relative flex h-[36dvh] w-full landscape:h-[58dvh] landscape:w-1/2 items-end justify-center overflow-hidden rounded-child border-4 border-white bg-linear-to-b pb-3 shadow-lg short:landscape:h-[calc(100dvh-7.5rem)]',
          SKIES[config.weather],
        )}
      >
        <MediaImage mediaId={config.sky} className="absolute left-3 top-3 size-20" />
        {falling &&
          Array.from({ length: 10 }, (_, i) => (
            <span
              key={i}
              aria-hidden
              className="absolute -top-8 w-5 animate-[drop_linear_infinite] opacity-80"
              style={{
                left: `${(i * 37 + 8) % 100}%`,
                animationDuration: `${1.6 + (i % 4) * 0.5 + (config.weather === 'cold' ? 3 : 0)}s`,
                animationDelay: `${-i * 0.7}s`,
              }}
            >
              <MediaImage mediaId={falling} className="w-full" alt="" />
            </span>
          ))}
        <span
          key={worn.length}
          className={cn(
            'relative block aspect-[5/7] h-[80%]',
            worn.length > 0 && 'animate-[hop_500ms_ease-out]',
          )}
        >
          <Monkey hat={at('head')} face={at('face')} prop={at('hand')} className="size-full" />
          {(['body', 'neck', 'feet'] as const).map((place) => {
            const icon = at(place);
            return (
              icon && (
                <span key={place} className={cn('absolute', PLACES[place])}>
                  {place === 'feet' ? (
                    // One for each foot.
                    <span className="flex justify-between">
                      <MediaImage mediaId={icon} className="w-[42%]" />
                      <MediaImage mediaId={icon} className="w-[42%] -scale-x-100" alt="" />
                    </span>
                  ) : (
                    <MediaImage mediaId={icon} className="w-full" />
                  )}
                </span>
              )
            );
          })}
        </span>
      </div>
      <div className="grid w-full grid-cols-3 gap-3 landscape:w-1/2">
        {config.closet.map((item) => {
          const on = worn.includes(item);
          return (
            <Tile
              key={item.icon}
              data-wear={isRight(item) ? 'right' : 'other'}
              disabled={on}
              state={
                on
                  ? 'done'
                  : wrong === item.icon
                    ? 'miss'
                    : misses >= HINT_AFTER && isRight(item)
                      ? 'hint'
                      : 'idle'
              }
              onClick={() => take(item)}
              className={cn('h-[min(6rem,13dvh)] sm:h-32 short:h-20', on && 'opacity-30')}
            >
              <MediaImage mediaId={item.icon} className="h-full" />
            </Tile>
          );
        })}
      </div>
    </div>
  );
}
