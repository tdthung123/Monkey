import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Card, ErrorState, PageHeader, Skeleton } from '@/design-system';
import { useAdminAccess } from '@/features/admin/admin-utils';
import { adminApi } from '@/services/api/endpoints';

function Stat({ label, value, to }: { label: string; value: number; to?: string | false }) {
  const card = (
    <Card className="h-full space-y-1">
      <p className="text-sm text-ink-soft">{label}</p>
      <p className="text-3xl font-bold tabular-nums">{value.toLocaleString()}</p>
    </Card>
  );
  return to ? (
    <Link
      to={to}
      className="block rounded-adult hover:shadow-md focus-visible:ring-3 focus-visible:ring-brand/30"
    >
      {card}
    </Link>
  ) : (
    card
  );
}

/** S-80: system counters; each to-do links to the screen that handles it. */
export function AdminHomePage() {
  const { t } = useTranslation();
  const { can, isSuper } = useAdminAccess();
  const content = can('content_editor', 'content_reviewer');
  const dashboard = useQuery({ queryKey: ['admin', 'dashboard'], queryFn: adminApi.dashboard });

  return (
    <>
      <PageHeader title={t('admin.title')} description={t('admin.description')} />
      {dashboard.isPending && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      )}
      {dashboard.isError && (
        <ErrorState error={dashboard.error} onRetry={() => dashboard.refetch()} />
      )}
      {dashboard.isSuccess && (
        <div className="space-y-8">
          <section aria-labelledby="admin-users">
            <h2 id="admin-users" className="mb-3 text-lg font-bold">
              {t('admin.usersSection')}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label={t('admin.parents')} value={dashboard.data.users.parent ?? 0} />
              <Stat label={t('admin.teachers')} value={dashboard.data.users.teacher ?? 0} />
              <Stat label={t('admin.children')} value={dashboard.data.children} />
              <Stat label={t('admin.results7d')} value={dashboard.data.results_last_7_days} />
            </div>
          </section>
          <section aria-labelledby="admin-todo">
            <h2 id="admin-todo" className="mb-3 text-lg font-bold">
              {t('admin.todoSection')}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Stat
                label={t('admin.teachersPending')}
                value={dashboard.data.teachers_pending_verification}
                to={can('support') && '/quan-tri/nguoi-dung?tab=pending'}
              />
              <Stat
                label={t('admin.dataRequests')}
                value={dashboard.data.open_data_requests}
                to={isSuper && '/quan-tri/yeu-cau-du-lieu'}
              />
              <Stat
                label={t('admin.inReview')}
                value={dashboard.data.content.in_review}
                to={content && '/quan-tri/duyet'}
              />
            </div>
          </section>
          <section aria-labelledby="admin-content">
            <h2 id="admin-content" className="mb-3 text-lg font-bold">
              {t('admin.contentSection')}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Stat
                label={t('admin.lessons')}
                value={dashboard.data.content.lessons}
                to={content && '/quan-tri/bai-hoc'}
              />
              <Stat
                label={t('admin.games')}
                value={dashboard.data.content.games}
                to={content && '/quan-tri/tro-choi'}
              />
              <Stat
                label={t('admin.homeActivities')}
                value={dashboard.data.content.home_activities}
                to={content && '/quan-tri/hoat-dong-tai-nha'}
              />
            </div>
          </section>
        </div>
      )}
    </>
  );
}
