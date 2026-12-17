import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { ChildError, ChildLoading, ChildTitle, ContentTile } from '@/features/child/ChildUi';
import { childKeys } from '@/features/child/child-hooks';
import { childApi } from '@/services/api/endpoints';

/** S-43: lessons and games of one area, with a star on what the child finished. */
export function TopicItemsPage() {
  const { t } = useTranslation();
  const { code = '' } = useParams();
  const items = useQuery({
    queryKey: childKeys.items(code),
    queryFn: () => childApi.categoryItems(code),
  });

  if (items.isPending) return <ChildLoading />;
  if (items.isError) return <ChildError onRetry={() => void items.refetch()} />;

  const { category, lessons, games, media } = items.data;
  const cards = [...lessons, ...games];
  return (
    <div className="mx-auto max-w-5xl">
      <ChildTitle back="/be/chu-de">{category.name}</ChildTitle>
      {cards.length === 0 ? (
        <p className="rounded-child bg-white p-8 text-center text-child">{t('child.nothingYet')}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {cards.map((card) => (
            <li key={`${card.type}-${card.id}`}>
              <ContentTile card={card} media={media} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
