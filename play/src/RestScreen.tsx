import { useEffect, useState } from 'react';

import { REST, RESTED } from './content/daily';
import { Gate } from './Gate';
import { Monkey } from './Monkey';
import { Picture } from './Picture';
import { endRest, useRest } from './rest';
import { useSound } from './sound';
import { goButton } from './styles';

/** Mina sleeps for a while, over whatever was being played. */
export function RestScreen() {
  const { say } = useSound();
  const { until, rest } = useRest();
  const [now, setNow] = useState(() => Date.now());
  const [asking, setAsking] = useState(false);
  // A clock that was set back must not make the break longer.
  const left = Math.max(0, Math.min(rest * 60, Math.ceil((until - now) / 1000)));
  const over = left === 0;

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    say(over ? RESTED : REST);
  }, [over, say]);

  return (
    <div
      role="dialog"
      aria-label="Giờ nghỉ"
      className="fixed inset-0 z-[500] flex flex-col items-center gap-4 overflow-y-auto bg-linear-to-b from-[#26306b] to-[#6d5bb5] p-6 text-center font-child text-white"
    >
      <div className="relative mt-auto w-36 short:w-20">
        <Monkey className="w-full" />
        {!over && (
          <Picture
            id="zzz"
            className="absolute -right-12 top-0 size-16 animate-[float_4s_ease-in-out_infinite]"
          />
        )}
      </div>
      <p className="max-w-lg font-black text-2xl sm:text-3xl">{over ? RESTED : REST}</p>
      {over ? (
        <button type="button" onClick={endRest} className={goButton}>
          Chơi tiếp nào!
        </button>
      ) : (
        <p className="font-black text-5xl tabular-nums" role="timer">
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
        </p>
      )}
      <div className="mb-auto mt-4">
        {!over &&
          (asking ? (
            <div className="rounded-adult bg-white p-4 text-left font-sans text-ink">
              <Gate onOpen={endRest} />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAsking(true)}
              className="min-h-12 rounded-full border-2 border-white/60 px-5 font-bold"
            >
              Người lớn mở khóa
            </button>
          ))}
      </div>
    </div>
  );
}
