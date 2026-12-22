import { useEffect, useState } from 'react';

import { DRAW_DONE, DRAW_IDEAS, type Side } from '../content/duo';
import { addDrawing, MAX_DRAWINGS, useDrawings } from '../drawings';
import { cn } from '../cn';
import { Board } from '../DrawingPage';
import { Picture } from '../Picture';
import { useChildren } from '../profiles';
import { paths } from '../route';
import { useSound } from '../sound';
import { hangDrawing } from '../store';
import { giftButton, sunButton } from '../styles';
import { Say, type DuoProps } from './shared';

/** One picture, drawn in turns. It goes on the wall of the child's house. */
export function DrawTogether({ faces, onEnd }: DuoProps) {
  const { say } = useSound();
  const { current } = useChildren();
  const full = (useDrawings(current)?.length ?? 0) >= MAX_DRAWINGS;
  const [steps] = useState(() => DRAW_IDEAS[Math.floor(Math.random() * DRAW_IDEAS.length)]);
  const [n, setN] = useState(0);
  const who: Side = n % 2 === 0 ? 0 : 1;
  const text = steps[n] ?? DRAW_DONE;

  useEffect(() => {
    say(text);
  }, [say, text]);

  return (
    <div className="flex flex-col items-center gap-4">
      {full && (
        <a href={paths.toy('drawing')} className={giftButton}>
          Hộp tranh đầy, bỏ bớt một bức trước nhé!
        </a>
      )}
      <div className="flex items-center justify-center gap-2 sm:gap-3">
        <Say
          face={n < steps.length ? faces[who] : 'framed-picture'}
          className="max-sm:gap-2 max-sm:px-2 max-sm:text-lg max-sm:leading-tight max-sm:[&>img]:hidden"
        >
          {text}
        </Say>
        {n < steps.length && (
          <button
            type="button"
            onClick={() => setN(n + 1)}
            className={cn(sunButton, 'shrink-0 max-sm:px-3! max-sm:text-lg!')}
          >
            Vẽ xong
            <Picture
              id={n + 1 < steps.length ? faces[1 - who] : 'party-popper'}
              className="size-10 max-sm:size-8"
            />
          </button>
        )}
      </div>
      <Board
        small
        full={full}
        onSave={async (image) => {
          hangDrawing(await addDrawing(current, image));
          onEnd();
        }}
      />
    </div>
  );
}
