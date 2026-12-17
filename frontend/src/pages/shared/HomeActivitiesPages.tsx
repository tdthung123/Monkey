import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Clock, Search, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';

import {
  Alert,
  Button,
  Card,
  CardListSkeleton,
  EmptyState,
  ErrorState,
  FullPageSpinner,
  PageHeader,
  SelectField,
  TextField,
} from '@/design-system';
import { parentApi, publicApi } from '@/services/api/endpoints';

const ageRange = (min: number, max: number) => `${Math.floor(min / 12)}–${Math.ceil(max / 12)}`;

/** S-27: home activities, filtered by area and age; parents and teachers. */
export function HomeActivitiesPage({ basePath }: { basePath: string }) {
  const { t } = useTranslation();
  const [category, setCategory] = useState('');
  const [ageGroup, setAgeGroup] = useState('');
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const categories = useQuery({
    queryKey: ['public', 'categories'],
    queryFn: publicApi.categories,
  });
  const activities = useQuery({
    queryKey: ['home-activities', category, ageGroup, search, page],
    queryFn: () =>
      parentApi.homeActivities({
        category: category || undefined,
        age_group: ageGroup || undefined,
        search: search || undefined,
        page,
      }),
  });

  return (
    <>
      <PageHeader title={t('homeAct.title')} description={t('homeAct.description')} />
      <form
        className="mb-5 grid gap-3 sm:grid-cols-[1fr_1fr_2fr_auto] sm:items-end"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setSearch(searchText.trim());
        }}
      >
        <SelectField
          label={t('homeAct.area')}
          value={category}
          onChange={(e) => {
            setPage(1);
            setCategory(e.target.value);
          }}
          placeholder={t('homeAct.allAreas')}
          options={(categories.data ?? []).map((c) => ({ value: c.code, label: c.name }))}
        />
        <SelectField
          label={t('homeAct.age')}
          value={ageGroup}
          onChange={(e) => {
            setPage(1);
            setAgeGroup(e.target.value);
          }}
          placeholder={t('homeAct.allAges')}
          options={['3-4', '4-5', '5-6'].map((g) => ({
            value: g,
            label: t('ageGroup.label', { group: g }),
          }))}
        />
        <TextField
          label={t('homeAct.search')}
          type="search"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
        />
        <Button type="submit" variant="secondary" icon={<Search className="size-4" />}>
          {t('homeAct.searchButton')}
        </Button>
      </form>
      {activities.isPending && <CardListSkeleton className="sm:grid-cols-2 lg:grid-cols-3" />}
      {activities.isError && (
        <ErrorState error={activities.error} onRetry={() => activities.refetch()} />
      )}
      {activities.isSuccess && activities.data.results.length === 0 && (
        <EmptyState title={t('homeAct.emptyTitle')} description={t('homeAct.empty')} />
      )}
      {activities.isSuccess && activities.data.results.length > 0 && (
        <>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {activities.data.results.map((a) => (
              <li key={a.id}>
                <Link
                  to={`${basePath}/${a.id}`}
                  className="block h-full rounded-adult focus-visible:ring-3 focus-visible:ring-brand/30"
                >
                  <Card className="h-full space-y-2 transition-shadow hover:shadow-md">
                    {a.image && (
                      <img
                        src={a.image.url}
                        alt={a.image.alt_text}
                        className="h-36 w-full rounded-adult bg-mist object-contain"
                      />
                    )}
                    <p className="text-lg font-bold">{a.title}</p>
                    <p className="line-clamp-3 text-ink-soft">{a.description}</p>
                    <p className="flex flex-wrap items-center gap-x-3 text-sm text-ink-soft">
                      <span>{a.skill.name}</span>
                      <span>
                        {t('homeAct.ages', { range: ageRange(a.min_age_months, a.max_age_months) })}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-4" aria-hidden />
                        {t('progress.minutesShort', { count: a.duration_minutes })}
                      </span>
                    </p>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
          {(activities.data.previous || activities.data.next) && (
            <div className="mt-4 flex justify-between">
              <Button
                variant="secondary"
                disabled={!activities.data.previous}
                onClick={() => setPage((p) => p - 1)}
              >
                {t('common.previous')}
              </Button>
              <Button
                variant="secondary"
                disabled={!activities.data.next}
                onClick={() => setPage((p) => p + 1)}
              >
                {t('common.next')}
              </Button>
            </div>
          )}
        </>
      )}
    </>
  );
}

export function HomeActivityDetailPage({ basePath }: { basePath: string }) {
  const { t } = useTranslation();
  const { activityId = '' } = useParams();
  const activity = useQuery({
    queryKey: ['home-activity', activityId],
    queryFn: () => parentApi.homeActivity(activityId),
  });
  return (
    <>
      <Link
        to={basePath}
        className="mb-4 inline-flex min-h-11 items-center gap-2 font-semibold text-brand"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {t('homeAct.back')}
      </Link>
      {activity.isPending && <FullPageSpinner />}
      {activity.isError && <ErrorState error={activity.error} onRetry={() => activity.refetch()} />}
      {activity.isSuccess && (
        <article className="max-w-3xl space-y-5">
          <PageHeader
            title={activity.data.title}
            description={`${activity.data.skill.name} · ${t('homeAct.ages', {
              range: ageRange(activity.data.min_age_months, activity.data.max_age_months),
            })} · ${t('progress.minutesShort', { count: activity.data.duration_minutes })}`}
          />
          {activity.data.image && (
            <img
              src={activity.data.image.url}
              alt={activity.data.image.alt_text}
              className="max-h-72 rounded-adult bg-mist object-contain"
            />
          )}
          <p>{activity.data.description}</p>
          {(activity.data.materials?.length ?? 0) > 0 && (
            <section>
              <h2 className="mb-2 text-lg font-bold">{t('homeAct.materials')}</h2>
              <ul className="list-disc space-y-1 pl-5">
                {activity.data.materials!.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </section>
          )}
          <section>
            <h2 className="mb-2 text-lg font-bold">{t('homeAct.steps')}</h2>
            <ol className="list-decimal space-y-2 pl-5">
              {(activity.data.steps ?? []).map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </section>
          {activity.data.safety_note && (
            <Alert tone="warning" title={t('homeAct.safety')}>
              <span className="inline-flex items-start gap-2">
                <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                {activity.data.safety_note}
              </span>
            </Alert>
          )}
        </article>
      )}
    </>
  );
}

export function ParentHomeActivitiesPage() {
  return <HomeActivitiesPage basePath="/phu-huynh/hoat-dong" />;
}
export function ParentHomeActivityDetailPage() {
  return <HomeActivityDetailPage basePath="/phu-huynh/hoat-dong" />;
}
export function TeacherHomeActivitiesPage() {
  return <HomeActivitiesPage basePath="/giao-vien/hoat-dong" />;
}
export function TeacherHomeActivityDetailPage() {
  return <HomeActivityDetailPage basePath="/giao-vien/hoat-dong" />;
}
