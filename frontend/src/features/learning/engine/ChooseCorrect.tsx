import { Check } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { ChooseConfig } from '../types';
import { CardFace, MediaImage, Tile, type RunnerProps, type TileState } from './shared';
import { clampTries, HINT_AFTER } from './utils';

/** choose_correct and listen_choose: tap the right picture/word (several when asked). */
export function ChooseCorrect({ config, media, onSolved, onMiss }: RunnerProps<ChooseConfig>) {
  const { t } = useTranslation();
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
    <div className="flex flex-col items-center gap-6">
      {config.question_image_id && (
        <MediaImage
          mediaId={config.question_image_id}
          media={media}
          className="max-h-48 w-auto rounded-child bg-white p-3 sm:max-h-56"
        />
      )}
      <div className={`grid w-full max-w-3xl gap-4 ${columns}`}>
        {config.options.map((option) => (
          <Tile
            key={option.id}
            state={stateOf(option.id)}
            onClick={() => tap(option.id)}
            aria-pressed={multi ? selected.includes(option.id) : undefined}
            aria-label={
              option.text ?? (option.image_id ? media[option.image_id]?.alt_text : option.id)
            }
            className="aspect-square sm:aspect-auto sm:min-h-36"
          >
            <CardFace card={option} media={media} />
          </Tile>
        ))}
      </div>
      {multi && !solved && (
        <Tile
          onClick={check}
          disabled={selected.length === 0}
          className="bg-brand text-white"
          aria-label={t('runner.done')}
        >
          <Check className="size-10" aria-hidden />
        </Tile>
      )}
    </div>
  );
}
