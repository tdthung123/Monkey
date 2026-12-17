import { Play, Volume2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { MediaImage } from '@/features/learning/engine/shared';
import { useSound } from '@/features/learning/sound-context';
import type { MediaMap } from '@/features/learning/types';

/**
 * First screen of a lesson or game. The "start" tap is also what lets phones and tablets
 * play sound: iOS/Android browsers block audio and speech until the user touches the page.
 */
export function StartCard({
  title,
  instruction,
  instructionAudioId,
  coverImageId,
  media,
  onStart,
}: {
  title: string;
  instruction: string;
  instructionAudioId: string | null;
  coverImageId: string | null;
  media: MediaMap;
  onStart: () => void;
}) {
  const { t } = useTranslation();
  const sound = useSound();
  const audioUrl = instructionAudioId ? media[instructionAudioId]?.url : null;
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-6 rounded-child bg-white p-8 text-center shadow-sm">
      {coverImageId && <MediaImage mediaId={coverImageId} media={media} className="h-40" alt="" />}
      <h1 className="text-3xl font-extrabold sm:text-4xl">{title}</h1>
      {instruction && (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => sound.say(instruction, audioUrl)}
            className="flex size-16 shrink-0 items-center justify-center rounded-full bg-sun text-ink shadow-sm active:scale-95"
            aria-label={t('runner.listenAgain')}
          >
            <Volume2 className="size-8" aria-hidden />
          </button>
          <p className="text-child">{instruction}</p>
        </div>
      )}
      <button
        type="button"
        onClick={onStart}
        className="flex min-h-20 items-center justify-center gap-3 rounded-child bg-success px-10 text-3xl font-extrabold text-white shadow-sm active:scale-95"
      >
        <Play className="size-9 fill-white" aria-hidden />
        {t('child.start')}
      </button>
    </div>
  );
}
