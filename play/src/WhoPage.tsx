import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';

import { art } from './art';
import { cn } from './cn';
import { WHO } from './content/daily';
import { Picture } from './Picture';
import { ANIMALS, changeChild, faceOf, MAX_CHILDREN, useChildren } from './profiles';
import { paths } from './route';
import { useSound } from './sound';
import { playAs, playAsNew } from './store';
import { sign, sunButton } from './styles';
import { Title } from './Title';

const ASKED = 'be-vui-hoc.asked';
/** Whether this visit already showed the list of children. */
export function wasAsked() {
  try {
    return sessionStorage.getItem(ASKED) === '1';
  } catch {
    return true;
  }
}

const card =
  'chunky flex aspect-square flex-col items-center justify-center gap-1 rounded-child border-4 border-white p-2';
const goHome = () => {
  window.location.hash = paths.home;
};

/** Children cannot read yet, so everyone is an animal. */
export function WhoPage() {
  const { say, effect } = useSound();
  const { list, current } = useChildren();
  /** Choosing an animal, for this child or for a new one. */
  const [choosing, setChoosing] = useState<string | null>(null);
  const taken = list.map((c) => c.animal);

  useEffect(() => {
    say(WHO);
    try {
      sessionStorage.setItem(ASKED, '1');
    } catch {
      // Then it is never asked.
    }
  }, [say]);

  if (choosing) {
    return (
      <>
        <Title back={paths.home}>Bé chọn một con vật</Title>
        <div className="grid grid-cols-3 gap-4 sm:grid-cols-4">
          {ANIMALS.filter((a) => !taken.includes(a)).map((animal) => (
            <button
              key={animal}
              type="button"
              data-animal={animal}
              aria-label={art(animal)?.alt}
              onClick={() => {
                if (choosing === 'new') playAsNew(animal);
                else {
                  changeChild(choosing, { animal });
                  playAs(choosing);
                }
                effect('cheer');
                goHome();
              }}
              className={cn(card, 'edge-amber-300 bg-white')}
            >
              <Picture id={animal} className="size-4/5" />
            </button>
          ))}
        </div>
      </>
    );
  }
  return (
    <>
      <Title back={paths.home}>Ai chơi nào?</Title>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {list.map((c) => (
          <button
            key={c.id}
            type="button"
            data-child={c.id}
            aria-pressed={c.id === current}
            aria-label={c.name || 'Bé'}
            onClick={() => {
              // The one who played before there were profiles has no animal yet.
              if (!c.animal) return setChoosing(c.id);
              playAs(c.id);
              effect('tap');
              goHome();
            }}
            className={cn(
              card,
              c.id === current ? 'edge-green-600 bg-mint' : 'edge-sky-300 bg-white',
            )}
          >
            <Picture id={faceOf(c)} className="h-3/4 min-h-0" />
            {c.name && <span className="max-w-full truncate font-black text-2xl">{c.name}</span>}
          </button>
        ))}
        {list.length < MAX_CHILDREN && (
          <button
            type="button"
            onClick={() => setChoosing('new')}
            aria-label="Thêm một bé"
            className={cn(card, 'edge-amber-600 bg-sun')}
          >
            <Plus className="size-20" aria-hidden />
            <span className="font-black text-xl">Bé mới</span>
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={() => setChoosing(current)}
        className={cn(sunButton, 'mx-auto mt-8')}
      >
        <Picture id={faceOf(list.find((c) => c.id === current)!)} className="size-10" />
        Đổi con vật của bé
      </button>
      <p className={cn(sign, 'mx-auto mt-6 w-fit text-center text-base')}>
        Mỗi bé có nhà, chuối và hình dán riêng.
      </p>
    </>
  );
}
