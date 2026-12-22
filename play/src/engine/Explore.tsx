import { ArrowRight } from 'lucide-react';
import { useState } from 'react';

import { cn } from '../cn';
import { useSound } from '../sound';
import { t } from '../strings';
import type { ExploreConfig } from '../types';
import { MediaImage, Tile, type RunnerProps } from './shared';

/** explore: tap every card to hear it. No right or wrong; the arrow appears at the end. */
export function Explore({ config, onSolved }: RunnerProps<ExploreConfig>) {
  const { say } = useSound();
  const [heard, setHeard] = useState<string[]>([]);
  const [current, setCurrent] = useState<string | null>(null);

  const tap = (id: string, text: string) => {
    setCurrent(id);
    setHeard((list) => (list.includes(id) ? list : [...list, id]));
    say(text);
  };

  /** Two by two they would not fit. */
  const many = config.cards.length > 6;

  return (
    <div className="flex w-full max-w-3xl flex-col items-center gap-5">
      <div
        className={cn(
          'grid w-full grid-cols-2 gap-3 sm:gap-4 short:gap-2',
          many ? 'sm:grid-cols-4' : 'sm:grid-cols-3',
        )}
      >
        {config.cards.map((card) => (
          <Tile
            key={card.id}
            state={current === card.id ? 'selected' : heard.includes(card.id) ? 'done' : 'idle'}
            onClick={() => tap(card.id, card.say)}
            aria-label={card.caption ?? card.text}
            className={cn(
              'min-h-32 flex-col gap-1 opacity-100! max-sm:p-2 short:min-h-24 short:p-1',
              many
                ? 'max-sm:min-h-[min(8rem,12dvh)] max-sm:gap-0 max-sm:p-1'
                : 'max-sm:min-h-[min(8rem,16dvh)]',
            )}
          >
            <span className="flex items-center justify-center gap-3">
              {card.text && (
                <span className="text-6xl font-extrabold text-brand sm:text-7xl short:text-5xl">
                  {card.text}
                </span>
              )}
              <MediaImage
                mediaId={card.image_id}
                className={
                  card.text
                    ? 'size-16 sm:size-24 short:size-14'
                    : many
                      ? 'size-[min(6rem,8dvh)] sm:size-28 short:size-14'
                      : 'size-[min(6rem,11dvh)] sm:size-28 short:size-14'
                }
              />
            </span>
            {card.caption && <span className="text-xl font-extrabold">{card.caption}</span>}
          </Tile>
        ))}
      </div>
      <div className="flex min-h-20 items-center">
        {heard.length === config.cards.length && (
          <button
            type="button"
            // The last cards may fill a small screen: bring the arrow into view.
            ref={(button) => button?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })}
            onClick={() => onSolved({ answer: heard, tries: 1, hintUsed: false })}
            aria-label={t('runner.next')}
            className="flex h-20 w-40 animate-[celebrate_400ms_ease-out] items-center justify-center rounded-child bg-go text-white chunky edge-green-900"
          >
            <ArrowRight className="size-12" aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}
