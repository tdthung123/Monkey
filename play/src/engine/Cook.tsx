import { useRef, useState, type PointerEvent } from 'react';

import { cn } from '../cn';
import { SCALE, useSound } from '../sound';
import { t } from '../strings';
import type { CookConfig } from '../types';
import { MediaImage, Tile, type RunnerProps } from './shared';
import { clampTries, HINT_AFTER } from './utils';

/** Stirring: this many widths of the pot, or this many taps. */
const STIR_WIDTHS = 6;
const STIR_TAPS = 8;

function Pot({ filled, turn }: { filled: string[]; turn: number }) {
  return (
    <span className="relative block w-full">
      <svg viewBox="0 0 120 90" className="w-full" aria-hidden>
        <path d="M4 34h14v14H10Q4 48 4 34ZM116 34h-14v14h8q6 0 6-14Z" fill="#5b6472" />
        <path d="M14 26h92v34q0 24-24 24H38Q14 84 14 60Z" fill="#7d8896" />
        <path d="M14 26h20v58Q14 82 14 60Z" fill="#97a2b0" />
        <ellipse cx="60" cy="26" rx="46" ry="13" fill="#5b6472" />
        <ellipse cx="60" cy="27" rx="40" ry="10" fill={filled.length ? '#f7b955' : '#3f4754'} />
      </svg>
      <span className="absolute inset-x-[18%] top-[16%] flex h-[26%] justify-center">
        {filled.map((icon, i) => (
          <span
            key={icon}
            className="-mx-1 h-full animate-[celebrate_400ms_ease-out]"
            style={{ translate: `${Math.sin(turn + i * 2) * 14}px ${Math.cos(turn + i) * 4}px` }}
          >
            <MediaImage mediaId={icon} className="h-full" alt="" />
          </span>
        ))}
      </span>
    </span>
  );
}

/** cook: put in what the recipe shows, in its order; stir; and Mina eats. */
export function Cook({ config, onSolved, onMiss, onHit }: RunnerProps<CookConfig>) {
  const { note, effect } = useSound();
  const [added, setAdded] = useState(0);
  const [stirred, setStirred] = useState(0);
  const [misses, setMisses] = useState(0);
  const [wrong, setWrong] = useState<string | null>(null);
  const [eaten, setEaten] = useState(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const { recipe, shelf, dish } = config;
  const stirring = added >= recipe.length;
  const ready = stirred >= 1;

  const add = (icon: string) => {
    if (stirring) return;
    if (icon !== recipe[added]) {
      setWrong(icon);
      setMisses(misses + 1);
      onMiss();
      return;
    }
    setWrong(null);
    setAdded(added + 1);
    note(SCALE[added]);
    onHit();
  };
  const stir = (part: number) => {
    if (!stirring || ready) return;
    const next = Math.min(1, stirred + part);
    if (Math.floor(next * STIR_TAPS) > Math.floor(stirred * STIR_TAPS))
      note(SCALE[Math.floor(next * STIR_TAPS) % SCALE.length]);
    setStirred(next);
    if (next >= 1) effect('cheer');
  };
  const rub = (e: PointerEvent<HTMLButtonElement>) => {
    if (!last.current) return;
    const { width } = e.currentTarget.getBoundingClientRect();
    const moved = Math.hypot(e.clientX - last.current.x, e.clientY - last.current.y);
    last.current = { x: e.clientX, y: e.clientY };
    stir(moved / width / STIR_WIDTHS);
  };
  const eat = () => {
    if (eaten) return;
    setEaten(true);
    onSolved({ answer: dish, tries: clampTries(misses + 1), hintUsed: false });
  };

  if (ready)
    return (
      <div data-game="serve" className="flex w-full max-w-xl items-center justify-center gap-4">
        <MediaImage
          mediaId={eaten ? 'monkey' : 'monkey-face'}
          className={cn('w-2/5', eaten && 'animate-[hop_500ms_ease-out_2]')}
        />
        <Tile
          onClick={eat}
          aria-label={t('runner.serve')}
          className={cn('aspect-square w-1/2', eaten && 'opacity-40')}
        >
          <MediaImage
            mediaId={dish}
            className="w-4/5 animate-[breathe_1.500s_ease-in-out_infinite]"
          />
        </Tile>
      </div>
    );
  return (
    <div
      data-game="cook"
      className="flex w-full max-w-2xl flex-col items-center gap-3 landscape:max-w-4xl landscape:flex-row"
    >
      <div className="flex w-full flex-col items-center gap-3">
        <ol
          aria-label={t('runner.recipe')}
          className="flex items-center gap-1 rounded-full bg-white px-4 py-2 shadow-md"
        >
          {recipe.map((icon, i) => (
            <li
              key={icon}
              data-next={i === added ? icon : undefined}
              className={cn(
                'flex size-12 items-center justify-center rounded-full border-4 sm:size-16',
                i < added
                  ? 'border-mint bg-mint-50 opacity-50'
                  : i === added
                    ? 'scale-110 border-sun bg-sun-50'
                    : 'border-transparent',
              )}
            >
              <MediaImage mediaId={icon} className="size-9 sm:size-12" />
            </li>
          ))}
        </ol>
        <button
          type="button"
          aria-label={t('runner.pot')}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            last.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerMove={rub}
          onPointerUp={() => (last.current = null)}
          onPointerCancel={() => (last.current = null)}
          onClick={() => stir(1 / STIR_TAPS)}
          className="relative w-[min(14rem,27dvh)] touch-none sm:w-72 short:w-44"
        >
          <Pot filled={recipe.slice(0, added)} turn={stirred * 20} />
          {stirring && (
            <span
              aria-hidden
              className="absolute left-1/2 top-[-18%] h-[58%] w-3 origin-bottom rounded-full bg-[#b9733a]"
              style={{ transform: `rotate(${Math.sin(stirred * 20) * 28}deg)` }}
            />
          )}
        </button>
      </div>
      {stirring ? (
        <div className="w-full max-w-sm text-center">
          <p className="mb-2 rounded-full bg-white px-4 py-1 font-black text-2xl">
            {t('runner.stir')}
          </p>
          <span className="block h-6 overflow-hidden rounded-full border-4 border-white bg-white/60">
            <span className="block h-full bg-sun" style={{ width: `${stirred * 100}%` }} />
          </span>
        </div>
      ) : (
        <div role="group" aria-label={t('runner.shelf')} className="grid w-full grid-cols-4 gap-3">
          {shelf.map((icon) => {
            const used = recipe.slice(0, added).includes(icon);
            return (
              <Tile
                key={icon}
                data-food={icon}
                disabled={used}
                state={
                  used
                    ? 'done'
                    : wrong === icon
                      ? 'miss'
                      : misses >= HINT_AFTER && icon === recipe[added]
                        ? 'hint'
                        : 'idle'
                }
                onClick={() => add(icon)}
                className={cn('aspect-square p-1!', used && 'opacity-30')}
              >
                <MediaImage mediaId={icon} className="size-4/5" />
              </Tile>
            );
          })}
        </div>
      )}
    </div>
  );
}
