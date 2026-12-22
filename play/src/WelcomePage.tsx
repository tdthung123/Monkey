import { Play } from 'lucide-react';
import { useEffect, useState } from 'react';

import { AgeChoice, AnimalChoice, NameChoice } from './Choose';
import type { Age } from './content/ages';
import { ASK_AGE, ASK_ANIMAL, ASK_NAME, READY, WELCOME } from './content/daily';
import { Mina } from './Mina';
import { changeChild, type Child } from './profiles';
import { paths } from './route';
import { useSound } from './sound';
import { goButton, sign } from './styles';
import type { Progress } from './store';

/** Nobody has played here yet, and nobody was chosen. */
export const isNew = (child: Child, p: Progress) =>
  !child.animal && !child.age && !p.days.length && !p.journey.length && !p.hung.length;

/** The very first visit: a few taps, no reading needed, and then playing. */
export function WelcomePage({ child }: { child: Child }) {
  const { say, effect } = useSound();
  const [animal, setAnimal] = useState<string | null>(null);
  const [age, setAge] = useState<Age | null>(null);
  const [started, setStarted] = useState(false);
  const words = !started ? WELCOME : !animal ? ASK_ANIMAL : !age ? ASK_AGE : ASK_NAME;

  useEffect(() => {
    say(words);
  }, [say, words]);

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center gap-5 pt-2 text-center">
      {!started ? (
        <div className="flex w-full flex-col items-center gap-5 short:flex-row short:justify-center">
          <Mina className="w-44 shrink-0 animate-[celebrate_400ms_ease-out] drop-shadow-xl sm:w-64 short:mr-6 short:w-32" />
          <div className="flex w-full max-w-md flex-col items-center gap-5 short:gap-3">
            <h1 className="font-black text-5xl text-brand-dark [-webkit-text-stroke:0.22em_white] [paint-order:stroke_fill] drop-shadow-lg sm:text-7xl short:text-4xl">
              Bé vui học
            </h1>
            <p className="rounded-child bg-white px-6 py-3 font-extrabold text-xl shadow-lg sm:text-2xl short:py-2 short:text-lg">
              {WELCOME}
            </p>
            <button
              type="button"
              onClick={() => {
                effect('tap');
                setStarted(true);
              }}
              className={`${goButton} w-full max-w-sm animate-[breathe_2s_ease-in-out_infinite] text-3xl!`}
            >
              <Play className="size-9 fill-white" aria-hidden />
              Chơi thôi!
            </button>
            <a
              href={paths.about}
              className="rounded-full bg-white/90 px-5 py-3 font-bold text-brand-dark underline short:py-2"
            >
              Bố mẹ xem giới thiệu
            </a>
            <a
              href={paths.restore}
              className="rounded-full bg-white/90 px-4 py-2 text-base font-bold text-brand-dark underline short:py-1"
            >
              Lấy lại kết quả từ máy cũ
            </a>
          </div>
        </div>
      ) : (
        <>
          <h1 className={`${sign} text-2xl sm:text-4xl`}>{words}</h1>
          {!animal ? (
            <AnimalChoice
              taken={[]}
              onChoose={(chosen) => {
                effect('correct');
                setAnimal(chosen);
              }}
            />
          ) : !age ? (
            <AgeChoice
              onChoose={(chosen) => {
                effect('correct');
                setAge(chosen);
              }}
            />
          ) : (
            <NameChoice
              animal={animal}
              onChoose={(name) => {
                changeChild(child.id, { animal, age, name });
                effect('cheer');
                say(READY, 0.4);
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
