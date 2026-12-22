import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';

import { AgeChoice, AnimalChoice, choiceCard, NameChoice } from './Choose';
import { cn } from './cn';
import type { Age } from './content/ages';
import { ASK_AGE, ASK_NAME, WHO } from './content/daily';
import { Picture } from './Picture';
import { changeChild, children, faceOf, MAX_CHILDREN, useChildren } from './profiles';
import { copyRest } from './rest';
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

const goHome = () => {
  window.location.hash = paths.home;
};

/** Children cannot read yet, so everyone is an animal. */
export function WhoPage() {
  const { say, effect } = useSound();
  const { list, current } = useChildren();
  /** Choosing an animal, for this child or for a new one. */
  const [choosing, setChoosing] = useState<string | null>(null);
  const [animal, setAnimal] = useState<string | null>(null);
  const [age, setAge] = useState<Age | null>(null);
  const taken = list.map((c) => c.animal);

  useEffect(() => {
    say(WHO);
    try {
      sessionStorage.setItem(ASKED, '1');
    } catch {
      // Then it is never asked.
    }
  }, [say]);

  if (choosing === 'new' && animal && age)
    return (
      <>
        <Title back={paths.home}>Bé tên là gì?</Title>
        <NameChoice
          animal={animal}
          onChoose={(name) => {
            playAsNew(animal, age, name);
            copyRest(current, children().current);
            effect('cheer');
            goHome();
          }}
        />
      </>
    );
  if (choosing === 'new' && animal)
    return (
      <>
        <Title back={paths.home}>{ASK_AGE}</Title>
        <AgeChoice
          onChoose={(chosen) => {
            effect('tap');
            setAge(chosen);
            say(ASK_NAME);
          }}
        />
      </>
    );
  if (choosing)
    return (
      <>
        <Title back={paths.home}>Bé chọn một con vật</Title>
        <AnimalChoice
          taken={taken}
          onChoose={(chosen) => {
            if (choosing === 'new') {
              effect('tap');
              setAnimal(chosen);
              say(ASK_AGE);
              return;
            }
            changeChild(choosing, { animal: chosen });
            playAs(choosing);
            effect('cheer');
            goHome();
          }}
        />
      </>
    );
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
              choiceCard,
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
            className={cn(choiceCard, 'edge-amber-600 bg-sun')}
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
