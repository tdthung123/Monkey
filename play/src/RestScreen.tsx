import { useEffect, useState } from 'react';

import { REST, RESTED } from './content/daily';
import { Gate } from './Gate';
import { Unlock } from './PinForms';
import { Monkey } from './Monkey';
import { Picture } from './Picture';
import { currentChild, faceOf, useChildren } from './profiles';
import { endRest, useRest } from './rest';
import { paths } from './route';
import { useSound } from './sound';
import { playAs } from './store';
import { goButton } from './styles';

const quietButton = 'min-h-12 rounded-full border-2 border-white/60 px-5 font-bold';

/** Mina sleeps for a while, over whatever was being played. */
export function RestScreen() {
  const { say } = useSound();
  const { until, rest } = useRest();
  const [now, setNow] = useState(() => Date.now());
  const all = useChildren();
  const others = all.list.filter((c) => c.id !== all.current);
  /** What a grown-up is about to do: end the break, or hand over to another child. */
  const [asking, setAsking] = useState<'end' | 'other' | null>(null);
  const [handing, setHanding] = useState(false);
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
        {over ? null : handing ? (
          <div
            className="flex flex-wrap justify-center gap-3"
            role="group"
            aria-label="Bé chơi tiếp"
          >
            {others.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-label={c.name || 'Bé'}
                onClick={() => {
                  playAs(c.id);
                  window.location.hash = paths.home;
                }}
                className="flex min-w-24 flex-col items-center rounded-child bg-white p-3 font-black text-ink"
              >
                <Picture id={faceOf(c)} className="size-16" />
                {c.name}
              </button>
            ))}
          </div>
        ) : asking ? (
          <div className="rounded-adult bg-white p-4 text-left font-sans text-ink">
            {asking === 'end' ? (
              <Unlock child={currentChild(all)} onOpen={endRest} />
            ) : (
              <Gate onOpen={() => setHanding(true)} />
            )}
          </div>
        ) : (
          <div className="flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => setAsking('end')} className={quietButton}>
              Người lớn mở khóa
            </button>
            {others.length > 0 && (
              <button type="button" onClick={() => setAsking('other')} className={quietButton}>
                Đến lượt bé khác
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
