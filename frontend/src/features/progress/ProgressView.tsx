import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Clock, CalendarDays, BookOpen, Gamepad2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import {
  Badge,
  Card,
  Pager,
  CardListSkeleton,
  EmptyState,
  ErrorState,
  SelectField,
  Skeleton,
  Tabs,
} from '@/design-system';
import { daysAgo, formatDate, formatDateTime, minutesOf, percent } from '@/lib/format';
import { progressApi } from '@/services/api/endpoints';
import type { Period, SkillLevel } from '@/services/api/types';

const LEVEL_TONE: Record<SkillLevel, 'neutral' | 'info' | 'warning' | 'success'> = {
  insufficient: 'neutral',
  exploring: 'warning',
  progressing: 'info',
  mastered: 'success',
};

const RANGE_DAYS: Record<Period, number> = { day: 14, week: 7 * 12, month: 365 };

type TabKey = 'skills' | 'chart' | 'history';

/**
 * S-24 (parent) and S-69 (teacher): progress of one child. What a teacher sees is limited
 * by the backend to the scopes the parent granted; `canSeeDetails` hides the history tab.
 */
export function ProgressView({
  childId,
  resultPath,
  canSeeDetails = true,
}: {
  childId: string;
  /** Link to one result (S-25); omit to show the history without links. */
  resultPath?: (resultId: number) => string;
  canSeeDetails?: boolean;
}) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<TabKey>('skills');
  const tabs: Array<{ key: TabKey; label: string }> = [
    { key: 'skills', label: t('progress.tabSkills') },
    { key: 'chart', label: t('progress.tabChart') },
    ...(canSeeDetails ? [{ key: 'history' as const, label: t('progress.tabHistory') }] : []),
  ];
  return (
    <div className="space-y-6">
      <SummaryCards childId={childId} />
      <Tabs tabs={tabs} value={tab} onChange={setTab} label={t('progress.tabsLabel')}>
        {tab === 'skills' && <SkillsTab childId={childId} />}
        {tab === 'chart' && <ChartTab childId={childId} />}
        {tab === 'history' && <HistoryTab childId={childId} resultPath={resultPath} />}
      </Tabs>
    </div>
  );
}

export function Stat({ icon, label, value }: { icon: ReactNode; label: string; value: ReactNode }) {
  return (
    <Card className="flex items-center gap-3 p-4 sm:p-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand">
        {icon}
      </span>
      <div>
        <p className="text-2xl font-bold">{value}</p>
        <p className="text-sm text-ink-soft">{label}</p>
      </div>
    </Card>
  );
}

function SummaryCards({ childId }: { childId: string }) {
  const { t } = useTranslation();
  const summary = useQuery({
    queryKey: ['progress', childId, 'summary', 30],
    queryFn: () => progressApi.summary(childId, { from: daysAgo(29) }),
  });
  if (summary.isPending) return <Skeleton className="h-24" />;
  if (summary.isError)
    return <ErrorState error={summary.error} onRetry={() => summary.refetch()} />;
  const s = summary.data;
  return (
    <section aria-label={t('progress.last30')}>
      <h2 className="mb-3 font-semibold text-ink-soft">{t('progress.last30')}</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          icon={<CalendarDays className="size-5" />}
          label={t('progress.daysLearned')}
          value={s.days_learned}
        />
        <Stat
          icon={<Clock className="size-5" />}
          label={t('progress.minutes')}
          value={minutesOf(s.duration_ms)}
        />
        <Stat
          icon={<BookOpen className="size-5" />}
          label={t('progress.lessons')}
          value={s.lessons_completed}
        />
        <Stat
          icon={<Gamepad2 className="size-5" />}
          label={t('progress.games')}
          value={s.games_completed}
        />
      </div>
    </section>
  );
}

function SkillsTab({ childId }: { childId: string }) {
  const { t } = useTranslation();
  const skills = useQuery({
    queryKey: ['progress', childId, 'skills'],
    queryFn: () => progressApi.skills(childId),
  });
  if (skills.isPending) return <CardListSkeleton />;
  if (skills.isError) return <ErrorState error={skills.error} onRetry={() => skills.refetch()} />;
  if (skills.data.length === 0) {
    return <EmptyState title={t('progress.noSkillsTitle')} description={t('progress.noSkills')} />;
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-soft">
        {t('progress.skillsNote', { days: skills.data[0].window_days })}
      </p>
      <ul className="grid gap-3 md:grid-cols-2">
        {skills.data.map((row) => {
          const accuracy =
            row.recent_accuracy === null ? null : Math.round(row.recent_accuracy * 100);
          return (
            <li key={row.skill.code}>
              <Card className="space-y-2 p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-semibold">{row.skill.name}</p>
                  <Badge tone={LEVEL_TONE[row.level]}>{row.level_label}</Badge>
                </div>
                {/* The numbers behind the level, so parents can judge for themselves. */}
                <p className="text-sm text-ink-soft">
                  {t('progress.skillFacts', {
                    attempts: row.attempts_count,
                    days: row.days_practiced,
                    correct: row.items_correct,
                    total: row.items_total,
                  })}
                  {accuracy !== null && ` · ${t('progress.recentAccuracy', { value: accuracy })}`}
                </p>
                {row.last_practiced_at && (
                  <p className="text-xs text-ink-soft">
                    {t('progress.lastPracticed', { date: formatDate(row.last_practiced_at) })}
                  </p>
                )}
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ChartTab({ childId }: { childId: string }) {
  const { t } = useTranslation();
  const [period, setPeriod] = useState<Period>('day');
  const series = useQuery({
    queryKey: ['progress', childId, 'timeseries', period],
    queryFn: () =>
      progressApi.timeseries(childId, { period, from: daysAgo(RANGE_DAYS[period] - 1) }),
  });
  const data = (series.data?.points ?? []).map((p) => ({
    label: period === 'month' ? p.date.slice(0, 7) : formatDate(p.date).slice(0, 5),
    minutes: minutesOf(p.duration_ms),
    accuracy: percent(p.items_correct, p.items_total),
  }));
  const empty = data.every((d) => d.minutes === 0);

  return (
    <div className="space-y-4">
      <SelectField
        className="max-w-xs"
        label={t('progress.period')}
        value={period}
        onChange={(event) => setPeriod(event.target.value as Period)}
        options={[
          { value: 'day', label: t('progress.byDay') },
          { value: 'week', label: t('progress.byWeek') },
          { value: 'month', label: t('progress.byMonth') },
        ]}
      />
      {series.isPending && <Skeleton className="h-72" />}
      {series.isError && <ErrorState error={series.error} onRetry={() => series.refetch()} />}
      {series.isSuccess && empty && (
        <EmptyState title={t('progress.noDataTitle')} description={t('progress.noData')} />
      )}
      {series.isSuccess && !empty && (
        <Card className="relative p-3 sm:p-4">
          <figure>
            <figcaption className="mb-2 text-sm text-ink-soft">
              {t('progress.chartCaption')}
            </figcaption>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="label" fontSize={12} />
                  <YAxis yAxisId="m" fontSize={12} allowDecimals={false} />
                  <YAxis yAxisId="a" orientation="right" domain={[0, 100]} fontSize={12} unit="%" />
                  <Tooltip />
                  <Bar
                    yAxisId="m"
                    dataKey="minutes"
                    name={t('progress.minutes')}
                    fill="#1d5b79"
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Line
                    yAxisId="a"
                    dataKey="accuracy"
                    name={t('progress.accuracy')}
                    stroke="#e8890c"
                    strokeWidth={2}
                    connectNulls
                    dot={{ r: 3 }}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </figure>
          {/* Same numbers as a table for screen readers and printing. */}
          <div className="sr-only">
            <table>
              <caption>{t('progress.chartCaption')}</caption>
              <thead>
                <tr>
                  <th>{t('progress.when')}</th>
                  <th>{t('progress.minutes')}</th>
                  <th>{t('progress.accuracy')}</th>
                </tr>
              </thead>
              <tbody>
                {data.map((d) => (
                  <tr key={d.label}>
                    <td>{d.label}</td>
                    <td>{d.minutes}</td>
                    <td>{d.accuracy === null ? '–' : `${d.accuracy}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

function HistoryTab({
  childId,
  resultPath,
}: {
  childId: string;
  resultPath?: (resultId: number) => string;
}) {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const results = useQuery({
    queryKey: ['progress', childId, 'results', page],
    queryFn: () => progressApi.results(childId, { page, from: daysAgo(364) }),
  });
  if (results.isPending) return <CardListSkeleton />;
  if (results.isError)
    return <ErrorState error={results.error} onRetry={() => results.refetch()} />;
  if (results.data.results.length === 0) {
    return (
      <EmptyState title={t('progress.noHistoryTitle')} description={t('progress.noHistory')} />
    );
  }
  return (
    <div className="space-y-4">
      <ul className="divide-y divide-line rounded-adult border border-line bg-white">
        {results.data.results.map((row) => {
          const body = (
            <>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{row.target.title}</p>
                <p className="text-sm text-ink-soft">
                  {formatDateTime(row.completed_at)} · {row.skill.name} ·{' '}
                  {t('progress.minutesShort', { count: minutesOf(row.duration_ms) })}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {row.status === 'abandoned' ? (
                  <Badge>{t('progress.abandoned')}</Badge>
                ) : row.participation_only ? (
                  <Badge tone="info">{t('progress.participated')}</Badge>
                ) : (
                  <Badge tone="success">
                    {t('progress.correctOf', {
                      correct: row.correct_items,
                      total: row.total_items,
                    })}
                  </Badge>
                )}
                {resultPath && <ChevronRight className="size-5 text-ink-soft" aria-hidden />}
              </div>
            </>
          );
          return (
            <li key={row.id}>
              {resultPath ? (
                <Link
                  to={resultPath(row.id)}
                  className="flex min-h-14 items-center gap-3 p-4 hover:bg-mist"
                >
                  {body}
                </Link>
              ) : (
                <div className="flex items-center gap-3 p-4">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
      <Pager
        page={page}
        hasPrevious={!!results.data.previous}
        hasNext={!!results.data.next}
        onChange={setPage}
      />
    </div>
  );
}
