import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ChildError, ChildLoading, ChildTitle } from '@/features/child/ChildUi';
import { childKeys } from '@/features/child/child-hooks';
import { Sticker } from '@/lib/visuals';
import { childApi } from '@/services/api/endpoints';

/** S-48: the child's own stickers and learning days; never compared with other children. */
export function CollectionPage() {
  const { t } = useTranslation();
  const achievements = useQuery({
    queryKey: childKeys.achievements,
    queryFn: childApi.achievements,
  });

  if (achievements.isPending) return <ChildLoading />;
  if (achievements.isError) return <ChildError onRetry={() => void achievements.refetch()} />;

  const { stickers, total_stickers, days_learned } = achievements.data;
  return (
    <div className="mx-auto max-w-4xl">
      <ChildTitle back="/be">{t('child.collection')}</ChildTitle>
      <div className="mb-6 grid grid-cols-2 gap-4">
        <div className="flex flex-col items-center rounded-child bg-sun p-5 text-center">
          <span className="text-5xl font-extrabold">{total_stickers}</span>
          <span className="text-xl font-bold">{t('child.stickers')}</span>
        </div>
        <div className="flex flex-col items-center rounded-child bg-mint p-5 text-center">
          <span className="text-5xl font-extrabold">{days_learned}</span>
          <span className="text-xl font-bold">{t('child.daysLearned')}</span>
        </div>
      </div>
      {stickers.length === 0 ? (
        <p className="rounded-child bg-white p-8 text-center text-child">{t('child.noStickers')}</p>
      ) : (
        <ul className="grid grid-cols-3 gap-4 sm:grid-cols-4">
          {stickers.map((sticker) => (
            <li
              key={sticker.key}
              className="relative flex min-h-32 items-center justify-center rounded-child bg-white shadow-sm"
            >
              <Sticker stickerKey={sticker.key} className="text-6xl" />
              {sticker.count > 1 && (
                <span className="absolute bottom-2 right-3 rounded-full bg-brand px-3 py-0.5 text-lg font-extrabold text-white">
                  ×{sticker.count}
                </span>
              )}
              <span className="sr-only">{t('child.stickerCount', { count: sticker.count })}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
