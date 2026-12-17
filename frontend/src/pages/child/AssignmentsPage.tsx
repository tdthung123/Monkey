import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ChildError, ChildLoading, ChildTitle } from '@/features/child/ChildUi';
import { contentPath } from '@/features/child/paths';
import { childKeys } from '@/features/child/child-hooks';
import { childApi } from '@/services/api/endpoints';

/** "Bài cô giao" (S-41): what the teacher assigned to the child's class. */
export function AssignmentsPage() {
  const { t } = useTranslation();
  const assignments = useQuery({ queryKey: childKeys.assignments, queryFn: childApi.assignments });

  if (assignments.isPending) return <ChildLoading />;
  if (assignments.isError) return <ChildError onRetry={() => void assignments.refetch()} />;

  return (
    <div className="mx-auto max-w-4xl">
      <ChildTitle back="/be">{t('child.assigned')}</ChildTitle>
      {assignments.data.length === 0 ? (
        <p className="rounded-child bg-white p-8 text-center text-child">{t('child.nothingYet')}</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {assignments.data.map((a) => (
            <li key={a.id}>
              <Link
                to={contentPath({ type: a.type, id: a.target_id }, `?giao=${a.id}`)}
                className="flex min-h-28 items-center gap-4 rounded-child bg-sun-50 p-5 shadow-sm active:scale-95"
              >
                <span aria-hidden className="text-5xl">
                  {a.type === 'game' ? '🎲' : '📖'}
                </span>
                <span className="text-child font-extrabold">{a.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
