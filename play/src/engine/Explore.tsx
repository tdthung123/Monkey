import { ArrowRight } from 'lucide-react';
import { useState } from 'react';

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

  return (
    <div className="flex w-full max-w-3xl flex-col items-center gap-5">
      <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        {config.cards.map((card) => (
          <Tile
            key={card.id}
            state={current === card.id ? 'selected' : heard.includes(card.id) ? 'done' : 'idle'}
            onClick={() => tap(card.id, card.say)}
            aria-label={card.caption ?? card.text}
            className="min-h-32 flex-col gap-1 opacity-100!"
          >
            <span className="flex items-center justify-center gap-3">
              {card.text && (
                <span className="text-6xl font-extrabold text-brand sm:text-7xl">{card.text}</span>
              )}
              <MediaImage
                mediaId={card.image_id}
                className={card.text ? 'size-16 sm:size-24' : 'size-24 sm:size-28'}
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
            className="flex h-20 w-40 animate-[celebrate_400ms_ease-out] items-center justify-center rounded-child bg-brand text-white shadow-lg active:scale-95"
          >
            <ArrowRight className="size-12" aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}
