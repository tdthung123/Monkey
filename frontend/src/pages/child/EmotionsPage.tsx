import { useQuery } from '@tanstack/react-query';
import { Volume2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ChildError, ChildLoading, ChildTitle, ContentTile } from '@/features/child/ChildUi';
import { childKeys } from '@/features/child/child-hooks';
import { MediaImage } from '@/features/learning/engine/shared';
import { useSound } from '@/features/learning/sound-context';
import { cn } from '@/lib/cn';
import { EmotionFace } from '@/lib/visuals';
import { childApi } from '@/services/api/endpoints';

/**
 * S-46: learning to name feelings. Nothing here asks the child how they feel or
 * records it; the backend notice says the area is educational, not diagnostic.
 */
export function EmotionsPage() {
  const { t } = useTranslation();
  const sound = useSound();
  const emotions = useQuery({ queryKey: childKeys.emotions, queryFn: childApi.emotions });
  const [code, setCode] = useState<string | null>(null);

  if (emotions.isPending) return <ChildLoading />;
  if (emotions.isError) return <ChildError onRetry={() => void emotions.refetch()} />;

  const { notice, media } = emotions.data;
  const selected = emotions.data.emotions.find((e) => e.code === code) ?? null;

  return (
    <div className="mx-auto max-w-5xl">
      <ChildTitle back="/be/chu-de">{t('child.emotionsTitle')}</ChildTitle>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
        {emotions.data.emotions.map((emotion) => (
          <li key={emotion.code}>
            <button
              type="button"
              aria-pressed={emotion.code === code}
              onClick={() => {
                setCode(emotion.code);
                const audio = emotion.audio_id ? media[emotion.audio_id]?.url : null;
                sound.say(`${emotion.name}. ${emotion.description}`, audio);
              }}
              className={cn(
                'flex min-h-36 w-full flex-col items-center justify-center gap-2 rounded-child bg-white p-3 shadow-sm active:scale-95',
                emotion.code === code && 'bg-rose ring-4 ring-brand',
              )}
            >
              {emotion.image_id && media[emotion.image_id] ? (
                <MediaImage mediaId={emotion.image_id} media={media} className="h-20" alt="" />
              ) : (
                <EmotionFace code={emotion.code} className="text-6xl" />
              )}
              <span className="text-xl font-extrabold">{emotion.name}</span>
            </button>
          </li>
        ))}
      </ul>

      {selected && (
        <section className="mt-6 rounded-child bg-rose/40 p-5" aria-live="polite">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => sound.say(`${selected.name}. ${selected.description}`)}
              className="flex size-16 shrink-0 items-center justify-center rounded-full bg-sun shadow-sm active:scale-95"
              aria-label={t('runner.listenAgain')}
            >
              <Volume2 className="size-8" aria-hidden />
            </button>
            <div>
              <h2 className="text-3xl font-extrabold">{selected.name}</h2>
              <p className="text-child">{selected.description}</p>
            </div>
          </div>
          {selected.activities.length > 0 && (
            <ul className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-3">
              {selected.activities.map((activity) => (
                <li key={`${activity.type}-${activity.id}`}>
                  <ContentTile
                    card={activity}
                    media={media}
                    extra={
                      activity.positive_behavior_tip ? (
                        <span className="text-lg text-ink-soft">
                          {activity.positive_behavior_tip}
                        </span>
                      ) : null
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* For the adults nearby; small on purpose. */}
      <p className="mt-8 text-center text-sm text-ink-soft">{notice}</p>
    </div>
  );
}
