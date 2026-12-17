import { useQuery } from '@tanstack/react-query';
import { Activity, ShieldCheck, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { Card, EmptyState, ErrorState, Skeleton } from '@/design-system';
import { Stat } from '@/features/progress/ProgressView';
import { formatDate } from '@/lib/format';
import { teacherApi } from '@/services/api/endpoints';
import type { SkillLevel } from '@/services/api/types';

const LEVELS: SkillLevel[] = ['insufficient', 'exploring', 'progressing', 'mastered'];

/**
 * S-68: class-level numbers only. No child is named or ranked (FR-TEA-08); only children
 * whose parents share progress are counted in participation and skills.
 */
export function ReportTab({ classroomId }: { classroomId: string }) {
  const { t } = useTranslation();
  const report = useQuery({
    queryKey: ['teacher', 'report', classroomId],
    queryFn: () => teacherApi.report(classroomId),
  });
  if (report.isPending) return <Skeleton className="h-72" />;
  if (report.isError) return <ErrorState error={report.error} onRetry={() => report.refetch()} />;
  const r = report.data;
  const weekly = r.weekly.map((w) => ({
    label: formatDate(w.week_start).slice(0, 5),
    children: w.active_children,
    results: w.results,
  }));
  const hasWeekly = weekly.some((w) => w.results > 0);

  return (
    <div className="space-y-6">
      <p className="text-sm text-ink-soft">{t('report.note')}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat icon={<Users className="size-5" />} label={t('report.members')} value={r.members} />
        <Stat
          icon={<ShieldCheck className="size-5" />}
          label={t('report.sharing')}
          value={r.members_sharing_progress}
        />
        <Stat
          icon={<Activity className="size-5" />}
          label={t('report.active30')}
          value={`${r.active_last_30_days}/${r.members_sharing_progress}`}
        />
      </div>

      <section aria-labelledby="report-weekly" className="space-y-3">
        <h2 id="report-weekly" className="text-lg font-bold">
          {t('report.weeklyTitle')}
        </h2>
        {!hasWeekly ? (
          <EmptyState title={t('report.noWeeklyTitle')} description={t('report.noWeekly')} />
        ) : (
          <Card className="relative p-3 sm:p-4">
            <figure>
              <figcaption className="mb-2 text-sm text-ink-soft">
                {t('report.weeklyCaption')}
              </figcaption>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={weekly} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="label" fontSize={12} />
                    <YAxis yAxisId="c" fontSize={12} allowDecimals={false} />
                    <YAxis yAxisId="r" orientation="right" fontSize={12} allowDecimals={false} />
                    <Tooltip />
                    <Legend />
                    <Bar
                      yAxisId="c"
                      dataKey="children"
                      name={t('report.activeChildren')}
                      fill="#1d5b79"
                      radius={[4, 4, 0, 0]}
                      isAnimationActive={false}
                    />
                    <Line
                      yAxisId="r"
                      dataKey="results"
                      name={t('report.results')}
                      stroke="#e8890c"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                      isAnimationActive={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </figure>
            <div className="sr-only">
              <table>
                <caption>{t('report.weeklyTitle')}</caption>
                <thead>
                  <tr>
                    <th>{t('report.week')}</th>
                    <th>{t('report.activeChildren')}</th>
                    <th>{t('report.results')}</th>
                  </tr>
                </thead>
                <tbody>
                  {weekly.map((w) => (
                    <tr key={w.label}>
                      <td>{w.label}</td>
                      <td>{w.children}</td>
                      <td>{w.results}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </section>

      <section aria-labelledby="report-assignments" className="space-y-3">
        <h2 id="report-assignments" className="text-lg font-bold">
          {t('report.assignmentsTitle')}
        </h2>
        {r.assignments.length === 0 ? (
          <p className="text-ink-soft">{t('report.noAssignments')}</p>
        ) : (
          <ul className="space-y-3">
            {r.assignments.map((a) => {
              const pct = a.eligible ? Math.round((a.completed / a.eligible) * 100) : 0;
              return (
                <li key={a.id}>
                  <Card className="space-y-2 p-4 sm:p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-semibold">{a.title}</p>
                      <p className="text-sm text-ink-soft">
                        {t('report.completedOf', { done: a.completed, total: a.eligible })}
                        {a.due_date &&
                          ` · ${t('assignments.due', { date: formatDate(a.due_date) })}`}
                      </p>
                    </div>
                    <div
                      className="h-3 overflow-hidden rounded-full bg-mist"
                      role="progressbar"
                      aria-label={a.title}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={pct}
                    >
                      <div
                        className="h-full rounded-full bg-success"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="report-skills" className="space-y-3">
        <h2 id="report-skills" className="text-lg font-bold">
          {t('report.skillsTitle')}
        </h2>
        <p className="text-sm text-ink-soft">{t('report.skillsNote')}</p>
        {r.skills_to_practice.length === 0 ? (
          <p className="text-ink-soft">{t('report.noSkills')}</p>
        ) : (
          <div className="relative overflow-x-auto rounded-adult border border-line bg-white">
            <table className="w-full min-w-[32rem] text-left text-sm">
              <thead className="bg-mist">
                <tr>
                  <th className="p-3">{t('report.skill')}</th>
                  {LEVELS.map((level) => (
                    <th key={level} className="p-3 text-right">
                      {t(`report.level.${level}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {r.skills_to_practice.map((row) => (
                  <tr key={row.skill.code}>
                    <td className="p-3 font-semibold">{row.skill.name}</td>
                    {LEVELS.map((level) => (
                      <td key={level} className="p-3 text-right tabular-nums">
                        {row.children_by_level[level] ?? 0}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
