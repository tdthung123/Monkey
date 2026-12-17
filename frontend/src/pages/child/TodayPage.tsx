import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ChildError, ChildLoading, ChildTitle, ContentTile } from '@/features/child/ChildUi';
import { childKeys } from '@/features/child/child-hooks';
import { childApi } from '@/services/api/endpoints';

/** "Hôm nay học gì" (S-41): the few lessons and games the AI suggests right now. */
export function TodayPage() {
  const { t } = useTranslation();
  const home = useQuery({ queryKey: childKeys.home, queryFn: childApi.home, staleTime: 0 });

  if (home.isPending) return <ChildLoading />;
  if (home.isError) return <ChildError onRetry={() => void home.refetch()} />;

  const { today, media } = home.data;
  return (
    <div className="mx-auto max-w-5xl">
      <ChildTitle back="/be">{t('child.today')}</ChildTitle>
      {today.length === 0 ? (
        <p className="rounded-child bg-white p-8 text-center text-child">{t('child.todayEmpty')}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {today.map((card) => (
            <li key={card.recommendation_id}>
              <ContentTile card={card} media={media} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
