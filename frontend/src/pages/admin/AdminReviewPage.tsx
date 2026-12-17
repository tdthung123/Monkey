import { useQueries } from '@tanstack/react-query';
import { ChevronRight, ClipboardCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { CardListSkeleton, EmptyState, ErrorState, PageHeader } from '@/design-system';
import { CONTENT_PATHS, useAdminAccess } from '@/features/admin/admin-utils';
import { StatusBadge } from '@/features/admin/AdminUi';
import { adminApi, type ContentKind } from '@/services/api/endpoints';
import type { ContentStatus } from '@/services/api/types';

const KINDS: ContentKind[] = ['lessons', 'games', 'home-activities'];

interface Row {
  id: string;
  title: string;
  skill: string;
  status: ContentStatus;
  created_by: string | null;
}

/** S-89: everything waiting for a reviewer, across lessons, games and home activities. */
export function AdminReviewPage() {
  const { t } = useTranslation();
  const { userId, can } = useAdminAccess();
  const queues = useQueries({
    queries: KINDS.map((kind) => ({
      queryKey: ['admin', kind, 'in_review', '', '', 1],
      queryFn: () => adminApi.contentList<Row>(kind, { status: 'in_review', page_size: 100 }),
    })),
  });
  const pending = queues.some((q) => q.isPending);
  const failed = queues.find((q) => q.isError);
  const rows = queues.flatMap((q, i) =>
    (q.data?.results ?? []).map((r) => ({ ...r, kind: KINDS[i] })),
  );
  return (
    <>
      <PageHeader title={t('review.title')} description={t('review.description')} />
      {!can('content_reviewer') && (
        <p className="mb-4 text-sm text-ink-soft">{t('review.readOnly')}</p>
      )}
      {pending && <CardListSkeleton />}
      {failed && <ErrorState error={failed.error} onRetry={() => failed.refetch()} />}
      {!pending && !failed && rows.length === 0 && (
        <EmptyState
          icon={<ClipboardCheck className="size-7" />}
          title={t('review.emptyTitle')}
          description={t('review.empty')}
        />
      )}
      {rows.length > 0 && (
        <ul className="divide-y divide-line rounded-adult border border-line bg-white">
          {rows.map((r) => (
            <li key={`${r.kind}-${r.id}`}>
              <Link
                to={`${CONTENT_PATHS[r.kind]}/${r.id}`}
                className="flex flex-col gap-2 p-4 hover:bg-mist/60 sm:flex-row sm:items-center"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{r.title}</span>
                  <span className="block text-sm text-ink-soft">
                    {t(`contentKind.${r.kind}.one`)} · {r.skill}
                    {r.created_by === userId && ` · ${t('review.yours')}`}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <StatusBadge status={r.status} />
                  <ChevronRight className="size-4 text-ink-soft" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
