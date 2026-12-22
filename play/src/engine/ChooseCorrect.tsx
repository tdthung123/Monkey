import { art } from '../art';
import { cn } from '../cn';
import { t } from '../strings';
import { Check } from 'lucide-react';
import { useState } from 'react';

import type { ChooseConfig } from '../types';
import { CardFace, MediaImage, Tile, type RunnerProps, type TileState } from './shared';
import { clampTries, HINT_AFTER } from './utils';

/** choose_correct and listen_choose: tap the right picture/word (several when asked). */
export function ChooseCorrect({ config, onSolved, onMiss }: RunnerProps<ChooseConfig>) {
  const multi = config.correct.length > 1;
  const [selected, setSelected] = useState<string[]>([]);
  const [missed, setMissed] = useState<string | null>(null);
  const [misses, setMisses] = useState(0);
  const [solved, setSolved] = useState(false);
  const hint = misses >= HINT_AFTER;

  const miss = (id: string | null) => {
    setMissed(id);
    setMisses((n) => n + 1);
    onMiss();
  };

  const finish = (answer: string[]) => {
    setSolved(true);
    onSolved({ answer, tries: clampTries(misses + 1), hintUsed: hint });
  };

  const tap = (id: string) => {
    if (solved) return;
    if (multi) {
      setMissed(null);
      setSelected((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
      return;
    }
    if (config.correct.includes(id)) {
      setSelected([id]);
      finish([id]);
    } else {
      miss(id);
    }
  };

  const check = () => {
    const ok =
      selected.length === config.correct.length &&
      selected.every((id) => config.correct.includes(id));
    if (ok) finish(selected);
    else miss(null);
  };

  const stateOf = (id: string): TileState => {
    if (solved && config.correct.includes(id)) return 'correct';
    if (missed === id) return 'miss';
    if (selected.includes(id)) return 'selected';
    if (hint && config.correct.includes(id)) return 'hint';
    return 'idle';
  };

  const columns =
    config.options.length <= 2
      ? 'grid-cols-2'
      : config.options.length <= 4
        ? 'grid-cols-2 sm:grid-cols-4'
        : 'grid-cols-3';

  return (
    <div
      className={cn(
        'flex w-full flex-col items-center gap-6 max-sm:gap-4',
        config.question_image_id && 'short:flex-row short:justify-center',
      )}
    >
      {config.question_image_id && (
        <MediaImage
          mediaId={config.question_image_id}
          className="max-h-[min(12rem,24dvh)] w-auto rounded-child border-4 border-white bg-white shadow-lg shadow-black/10 p-3 sm:max-h-56 short:max-h-36 short:max-w-[40%]"
        />
      )}
      <div className={cn('grid w-full max-w-3xl gap-4', columns)}>
        {config.options.map((option) => (
          <Tile
            key={option.id}
            state={stateOf(option.id)}
            onClick={() => tap(option.id)}
            aria-pressed={multi ? selected.includes(option.id) : undefined}
            aria-label={option.text ?? (option.image_id ? art(option.image_id)?.alt : option.id)}
            className="min-h-[min(9rem,20dvh)] w-full short:min-h-28"
          >
            <CardFace card={option} />
          </Tile>
        ))}
      </div>
      {multi && !solved && (
        <Tile
          onClick={check}
          disabled={selected.length === 0}
          className="border-white! edge-green-900! bg-go! text-white!"
          aria-label={t('runner.done')}
        >
          <Check className="size-10" aria-hidden />
        </Tile>
      )}
    </div>
  );
}
