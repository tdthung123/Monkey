import { useRef, useState } from 'react';

import { useSound } from '../sound';
import { t } from '../strings';
import type { ActionConfig, OptionContent } from '../types';
import { nextOption, onTouch, StarCount, useFrames } from './action';
import { MediaImage, type RunnerProps } from './shared';
import { clampTries, HINT_AFTER } from './utils';

const LANES = 4;
const COLORS = ['#f87171', '#60a5fa', '#fbbf24', '#a78bfa', '#34d399'];

interface Balloon {
  key: number;
  lane: number;
  /** 0 = below the picture, 1 = gone at the top. */
  height: number;
  pace: number;
  color: string;
  option: OptionContent;
  popped: boolean;
}

/** balloons: pop the ones carrying the right picture. New ones keep coming, nothing is lost. */
export function Balloons({ config, onSolved, onMiss, onHit }: RunnerProps<ActionConfig>) {
  const { note } = useSound();
  const [balloons, setBalloons] = useState<Balloon[]>([]);
  const [got, setGot] = useState(0);
  const [misses, setMisses] = useState(0);
  const count = useRef(0);
  const wait = useRef(0);
  const hint = misses >= HINT_AFTER;
  const done = got >= config.goal;

  useFrames((seconds) => {
    if (done) return;
    wait.current -= seconds;
    let next = balloons
      .map((b) => ({ ...b, height: b.height + seconds * b.pace }))
      .filter((b) => b.height < 1 && !(b.popped && b.height > 0.98));
    const free = Array.from({ length: LANES }, (_, lane) => lane).filter(
      (lane) => !next.some((b) => b.lane === lane && b.height < 0.42),
    );
    if (wait.current <= 0 && free.length) {
      wait.current = 0.8 / config.speed;
      const id = count.current++;
      next = [
        ...next,
        {
          key: id,
          lane: free[Math.floor(Math.random() * free.length)],
          height: 0,
          pace: (0.11 + Math.random() * 0.03) * config.speed,
          color: COLORS[id % COLORS.length],
          option: nextOption(
            config,
            next.some((b) => !b.popped && b.height < 0.6 && b.option.id === config.target.id),
          ),
          popped: false,
        },
      ];
    }
    setBalloons(next);
  });

  const pop = (balloon: Balloon) => {
    if (done || balloon.popped) return;
    if (balloon.option.id !== config.target.id) {
      setMisses((n) => n + 1);
      onMiss();
      return;
    }
    setBalloons((list) => list.filter((b) => b.key !== balloon.key));
    setGot(got + 1);
    note(700);
    if (got + 1 >= config.goal) {
      onSolved({ answer: config.target.id, tries: clampTries(misses + 1), hintUsed: hint });
    } else {
      onHit();
    }
  };

  return (
    <div className="relative flex w-full max-w-3xl flex-col gap-3">
      <StarCount got={got} goal={config.goal} />
      <div
        className="relative h-[58dvh] min-h-64 short:h-[calc(100dvh-7rem)] short:min-h-0 w-full touch-none overflow-hidden rounded-child border-4 border-white shadow-lg shadow-black/10 bg-linear-to-b from-sky to-sky-50"
        role="group"
        aria-label={t('runner.playArea')}
      >
        {!done &&
          balloons.map((b) => (
            <button
              key={b.key}
              type="button"
              {...onTouch(() => pop(b))}
              data-right={b.option.id === config.target.id}
              aria-label={b.option.text ?? b.option.id}
              className="absolute flex aspect-[4/5] w-[min(23%,8.5rem,32dvh)] flex-col items-center"
              style={{
                left: `${b.lane * 25 + 1}%`,
                top: `${115 - b.height * 150}%`,
              }}
            >
              <span
                className="flex aspect-square w-full items-center justify-center rounded-[50%] border-4"
                style={{
                  background: b.color,
                  borderColor: hint && b.option.id === config.target.id ? '#fff' : b.color,
                }}
              >
                <span className="flex size-[70%] items-center justify-center rounded-full bg-white">
                  {b.option.image_id ? (
                    <MediaImage mediaId={b.option.image_id} className="size-4/5" />
                  ) : (
                    <span className="text-4xl font-extrabold sm:text-5xl">{b.option.text}</span>
                  )}
                </span>
              </span>
              <span aria-hidden className="w-0.5 flex-1 bg-ink/40" />
            </button>
          ))}
      </div>
    </div>
  );
}
