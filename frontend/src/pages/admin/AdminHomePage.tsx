import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { Card, ErrorState, PageHeader, Skeleton } from '@/design-system';
import { adminApi } from '@/services/api/endpoints';

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card className="space-y-1">
      <p className="text-sm text-ink-soft">{label}</p>
      <p className="text-3xl font-bold tabular-nums">{value.toLocaleString()}</p>
    </Card>
  );
}

/** S-80 (frame): system counters from /admin-api/dashboard. */
export function AdminHomePage() {
  const { t } = useTranslation();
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
              />
              <Stat label={t('admin.dataRequests')} value={dashboard.data.open_data_requests} />
              <Stat label={t('admin.inReview')} value={dashboard.data.content.in_review} />
            </div>
          </section>
          <section aria-labelledby="admin-content">
            <h2 id="admin-content" className="mb-3 text-lg font-bold">
              {t('admin.contentSection')}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label={t('admin.lessons')} value={dashboard.data.content.lessons} />
              <Stat label={t('admin.games')} value={dashboard.data.content.games} />
              <Stat
                label={t('admin.homeActivities')}
                value={dashboard.data.content.home_activities}
              />
            </div>
          </section>
        </div>
      )}
    </>
  );
}
