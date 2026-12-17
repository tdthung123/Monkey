import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ChildError, ChildLoading, ChildTitle } from '@/features/child/ChildUi';
import { childKeys } from '@/features/child/child-hooks';
import { cn } from '@/lib/cn';
import { CATEGORY_BG } from '@/lib/category-colors';
import { CategoryIcon } from '@/lib/visuals';
import { childApi } from '@/services/api/endpoints';

const EMOTIONS = 'emotions';

/** S-42: the 6 learning areas. The emotions area opens its own screen (S-46). */
export function TopicsPage() {
  const { t } = useTranslation();
  const categories = useQuery({ queryKey: childKeys.categories, queryFn: childApi.categories });

  return (
    <div className="mx-auto max-w-5xl">
      <ChildTitle back="/be">{t('child.topics')}</ChildTitle>
      {categories.isPending && <ChildLoading />}
      {categories.isError && <ChildError onRetry={() => void categories.refetch()} />}
      {categories.isSuccess && (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {categories.data.map((category) => (
            <li key={category.code}>
              <Link
                to={category.code === EMOTIONS ? '/be/cam-xuc' : `/be/chu-de/${category.code}`}
                className={cn(
                  'flex min-h-40 flex-col items-center justify-center gap-3 rounded-child p-4 text-center shadow-sm active:scale-95',
                  CATEGORY_BG[category.color_token] ?? 'bg-sky',
                )}
              >
                <span className="flex size-16 items-center justify-center rounded-full bg-white/70">
                  <CategoryIcon iconKey={category.icon_key} className="size-9 text-ink" />
                </span>
                <span className="text-xl font-extrabold text-ink sm:text-child">
                  {category.name}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
