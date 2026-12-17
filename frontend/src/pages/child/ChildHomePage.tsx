import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { Button, Skeleton } from '@/design-system';
import { useAuth } from '@/features/auth/auth-context';
import { cn } from '@/lib/cn';
import { CATEGORY_BG } from '@/lib/category-colors';
import { CategoryIcon } from '@/lib/visuals';
import { childApi } from '@/services/api/endpoints';

/** S-41/S-42 frame: greeting and the learning areas from /child/categories. The lesson
 * runners behind each area arrive in Sprint 5. */
export function ChildHomePage() {
  const { t } = useTranslation();
  const { state } = useAuth();
  const categories = useQuery({ queryKey: ['child', 'categories'], queryFn: childApi.categories });
  const name = state.status === 'child' ? state.child.display_name : '';

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="py-4 text-center text-3xl font-extrabold sm:text-4xl">
        {t('child.hello', { name })}
      </h1>
      {categories.isPending && (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-40 rounded-child" />
          ))}
        </div>
      )}
      {categories.isError && (
        <div className="flex flex-col items-center gap-4 rounded-child bg-peach-50 p-8 text-center">
          <p className="text-child font-bold">{t('child.loadError')}</p>
          <Button size="child" onClick={() => categories.refetch()}>
            {t('child.tryAgain')}
          </Button>
        </div>
      )}
      {categories.isSuccess && (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3" aria-label={t('child.topics')}>
          {categories.data.map((category) => (
            <li
              key={category.code}
              className={cn(
                'flex min-h-40 flex-col items-center justify-center gap-3 rounded-child p-4 text-center',
                CATEGORY_BG[category.color_token] ?? 'bg-sky',
              )}
            >
              <span className="flex size-16 items-center justify-center rounded-full bg-white/70">
                <CategoryIcon iconKey={category.icon_key} className="size-9 text-ink" />
              </span>
              <span className="text-xl font-extrabold text-ink sm:text-child">{category.name}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
