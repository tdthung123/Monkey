import type { FormEvent } from 'react';

import { art } from './art';
import { cn } from './cn';
import { AGES, type Age } from './content/ages';
import { Picture } from './Picture';
import { ANIMALS } from './profiles';
import { goButton, panel } from './styles';

export const choiceCard =
  'chunky flex aspect-square flex-col items-center justify-center gap-1 rounded-child border-4 border-white p-2';

export function AnimalChoice({
  taken,
  onChoose,
}: {
  taken: string[];
  onChoose: (animal: string) => void;
}) {
  return (
    <div className="grid w-full grid-cols-3 gap-4 sm:grid-cols-4 short:grid-cols-6">
      {ANIMALS.filter((a) => !taken.includes(a)).map((animal) => (
        <button
          key={animal}
          type="button"
          data-animal={animal}
          aria-label={art(animal)?.alt}
          onClick={() => onChoose(animal)}
          className={cn(choiceCard, 'edge-amber-300 bg-white')}
        >
          <Picture id={animal} className="size-4/5" />
        </button>
      ))}
    </div>
  );
}

const AGE_COLORS = ['bg-sun edge-amber-600', 'bg-rose edge-pink-900', 'bg-mint edge-green-600'];

export function AgeChoice({ onChoose }: { onChoose: (age: Age) => void }) {
  return (
    <div className="grid w-full grid-cols-3 gap-3 sm:gap-5">
      {AGES.map((age, i) => (
        <button
          key={age}
          type="button"
          data-age={age}
          onClick={() => onChoose(age)}
          className={cn(
            'chunky flex flex-col items-center gap-2 rounded-child border-4 border-white px-1 py-5 short:py-3',
            AGE_COLORS[i],
          )}
        >
          <Picture id="birthday-cake" className="size-16 sm:size-24 short:size-14" />
          <span className="whitespace-nowrap font-black text-4xl sm:text-6xl">
            {age === 5 ? '5–6' : age}
          </span>
          <span className="font-extrabold text-xl">tuổi</span>
        </button>
      ))}
    </div>
  );
}

/**
 * For the grown-up to type. The button works without a name too, so a child who is alone goes on;
 * for the same reason the keyboard does not open by itself.
 */
export function NameChoice({
  animal,
  onChoose,
}: {
  animal: string;
  onChoose: (name: string) => void;
}) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onChoose(String(new FormData(event.currentTarget).get('name') ?? '').trim());
  };
  return (
    <form
      onSubmit={submit}
      className={cn(
        panel,
        'mx-auto flex w-full max-w-md flex-col items-center gap-4 p-5 short:max-w-2xl short:flex-row',
      )}
    >
      <Picture id={animal} className="size-28 shrink-0 short:size-20" />
      <label className="flex w-full flex-col gap-1 text-center font-bold text-lg">
        <span className="sr-only">Tên của bé</span>
        <input
          name="name"
          maxLength={30}
          autoComplete="off"
          autoCapitalize="words"
          placeholder="Tên của bé"
          className="h-16 w-full rounded-child border-4 border-sky-300 bg-white px-4 text-center font-black text-3xl placeholder:text-ink/35"
        />
        <span className="font-sans text-sm font-normal text-ink-soft">
          Để trống cũng được. Tên chỉ lưu trên máy này.
        </span>
      </label>
      <button type="submit" className={cn(goButton, 'w-full short:w-auto')}>
        Xong
      </button>
    </form>
  );
}
