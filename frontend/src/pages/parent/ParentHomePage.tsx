import { useQueries, useQuery } from '@tanstack/react-query';
import { Baby, ChartLine, Mail, Sparkles, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import {
  Alert,
  Badge,
  ButtonLink,
  Card,
  CardListSkeleton,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
} from '@/design-system';
import { useCurrentUser } from '@/features/auth/auth-context';
import { useOnboarding } from '@/features/parent/onboarding';
import { daysAgo, minutesOf } from '@/lib/format';
import { Avatar } from '@/lib/visuals';
import { parentApi, progressApi } from '@/services/api/endpoints';
import { childrenQuery } from '@/services/api/queries';

/** S-21: one card per child with the last 7 days. AI suggestions arrive in Sprint 7. */
export function ParentHomePage() {
  const { t } = useTranslation();
  const user = useCurrentUser();
  const onboarding = useOnboarding();
  const children = useQuery(childrenQuery);
  const invitations = useQuery({
    queryKey: ['parent', 'invitations'],
    queryFn: () => parentApi.invitations(),
  });
  const list = children.data ?? [];
  const weeks = useQueries({
    queries: list.map((child) => ({
      queryKey: ['progress', child.id, 'summary', 7],
      queryFn: () => progressApi.summary(child.id, { from: daysAgo(6) }),
    })),
  });

  return (
    <>
      <PageHeader
        title={t('parent.greeting', { name: user.full_name })}
        description={t('parent.overviewDescription')}
        actions={
          list.length > 0 ? (
            <ButtonLink to="/phu-huynh/cho-be-hoc" icon={<Baby className="size-5" />}>
              {t('parentNav.childMode')}
            </ButtonLink>
          ) : undefined
        }
      />
      {!onboarding.loading && !onboarding.done && (
        <Alert tone="info" className="mb-4" title={t('parent.setupTitle')}>
          {t('parent.setupBody')}{' '}
          <Link to="/phu-huynh/bat-dau" className="font-semibold underline">
            {t('parent.setupLink')}
          </Link>
        </Alert>
      )}
      {(invitations.data?.length ?? 0) > 0 && (
        <Alert
          tone="info"
          className="mb-4"
          title={t('parent.invitationsTitle', { count: invitations.data!.length })}
        >
          <Link
            to="/phu-huynh/giao-vien"
            className="inline-flex items-center gap-1 font-semibold underline"
          >
            <Mail className="size-4" aria-hidden />
            {t('parent.invitationsLink')}
          </Link>
        </Alert>
      )}
      {children.isPending && <CardListSkeleton className="sm:grid-cols-2 lg:grid-cols-3" />}
      {children.isError && <ErrorState error={children.error} onRetry={() => children.refetch()} />}
      {children.isSuccess && list.length === 0 && (
        <EmptyState
          icon={<Users className="size-7" />}
          title={t('parent.noChildrenTitle')}
          description={t('parent.noChildrenDescription')}
          action={<ButtonLink to="/phu-huynh/tre/them">{t('children.add')}</ButtonLink>}
        />
      )}
      {list.length > 0 && (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((child, index) => {
            const week = weeks[index];
            const played = week?.data?.by_category.filter((c) => c.attempts > 0) ?? [];
            return (
              <li key={child.id}>
                <Card className="flex h-full flex-col gap-4">
                  <div className="flex items-center gap-4">
                    <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-sun-50 text-3xl">
                      <Avatar avatarKey={child.avatar_key} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-lg font-bold">{child.display_name}</p>
                      <p className="text-sm text-ink-soft">
                        {child.effective_age_group
                          ? t('ageGroup.label', { group: child.effective_age_group })
                          : t('ageGroup.unknown')}
                      </p>
                    </div>
                    {child.status === 'paused' && (
                      <Badge tone="warning">{t('parent.paused')}</Badge>
                    )}
                  </div>
                  <div>
                    <p className="mb-2 text-sm font-semibold text-ink-soft">
                      {t('parent.thisWeek')}
                    </p>
                    {week?.isPending && <Skeleton className="h-16" />}
                    {week?.isError && (
                      <p className="text-sm text-danger">{t('parent.statsError')}</p>
                    )}
                    {week?.data && (
                      <>
                        <dl className="grid grid-cols-2 gap-2">
                          <div className="rounded-adult bg-mist p-3">
                            <dt className="text-xs text-ink-soft">{t('progress.daysLearned')}</dt>
                            <dd className="text-xl font-bold">{week.data.days_learned}/7</dd>
                          </div>
                          <div className="rounded-adult bg-mist p-3">
                            <dt className="text-xs text-ink-soft">{t('progress.minutes')}</dt>
                            <dd className="text-xl font-bold">
                              {minutesOf(week.data.duration_ms)}
                            </dd>
                          </div>
                        </dl>
                        <p className="mt-2 text-sm text-ink-soft">
                          {played.length > 0
                            ? t('parent.areasPlayed', {
                                areas: played.map((c) => c.name).join(', '),
                              })
                            : t('parent.nothingThisWeek')}
                        </p>
                      </>
                    )}
                  </div>
                  <p className="flex items-start gap-2 rounded-adult bg-lavender/40 p-3 text-sm text-ink-soft">
                    <Sparkles className="mt-0.5 size-4 shrink-0" aria-hidden />
                    {t('parent.aiComing')}
                  </p>
                  <div className="mt-auto flex flex-wrap gap-2">
                    <ButtonLink
                      to={`/phu-huynh/tre/${child.id}`}
                      variant="secondary"
                      icon={<ChartLine className="size-4" />}
                    >
                      {t('parent.viewProgress')}
                    </ButtonLink>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
