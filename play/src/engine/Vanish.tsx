import { useEffect, useState } from 'react';

import { t } from '../strings';
import type { VanishConfig } from '../types';
import { ChooseCorrect } from './ChooseCorrect';
import { MediaImage, Tile, type RunnerProps } from './shared';

const LOOK_MS = 6000;

/** vanish: remember the row of friends, then say who has gone. */
export function Vanish({ config, ...rest }: RunnerProps<VanishConfig>) {
  const [looking, setLooking] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setLooking(false), LOOK_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="flex w-full max-w-3xl flex-col items-center gap-6">
      <div className="flex w-full flex-wrap justify-center gap-3 rounded-child border-4 border-white bg-mint p-4 shadow-lg shadow-black/10">
        {config.image_ids.map((id) => (
          <span
            key={id}
            className="flex size-20 items-center justify-center rounded-2xl bg-white sm:size-28"
          >
            {looking || id !== config.missing ? (
              <MediaImage mediaId={id} className="size-4/5" />
            ) : (
              <span className="text-5xl font-extrabold text-warning">?</span>
            )}
          </span>
        ))}
      </div>
      {looking ? (
        <Tile
          onClick={() => setLooking(false)}
          className="border-white! edge-green-900! bg-go! px-6 text-2xl font-extrabold text-white!"
        >
          {t('runner.remembered')}
        </Tile>
      ) : (
        <ChooseCorrect
          config={{
            options: config.options.map((id) => ({ id, image_id: id })),
            correct: [config.missing],
          }}
          {...rest}
        />
      )}
    </div>
  );
}
