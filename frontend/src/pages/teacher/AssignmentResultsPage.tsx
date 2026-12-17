import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Circle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import {
  Badge,
  CardListSkeleton,
  EmptyState,
  ErrorState,
  FullPageSpinner,
  PageHeader,
} from '@/design-system';
import { formatDate, formatDateTime } from '@/lib/format';
import { teacherApi } from '@/services/api/endpoints';

import { BackLink } from './ClassroomPage';

/** S-67: who has done an assignment; scores only where the parent allowed details. */
export function AssignmentResultsPage() {
  const { t } = useTranslation();
  const { classroomId = '', assignmentId = '' } = useParams();
  const assignments = useQuery({
    queryKey: ['teacher', 'assignments', classroomId],
    queryFn: () => teacherApi.assignments(classroomId),
  });
  const results = useQuery({
    queryKey: ['teacher', 'assignment-results', assignmentId],
    queryFn: () => teacherApi.assignmentResults(assignmentId),
  });
  const back = `/giao-vien/lop/${classroomId}?tab=assignments`;
  if (assignments.isPending) return <FullPageSpinner />;
  if (assignments.isError)
    return <ErrorState error={assignments.error} onRetry={() => assignments.refetch()} />;
  const assignment = assignments.data.find((a) => a.id === assignmentId);
  if (!assignment) {
    return (
      <>
        <BackLink to={back} label={t('classroom.backToClass')} />
        <EmptyState title={t('errors.notFound')} />
      </>
    );
  }
  const rows = results.data ?? [];
  const done = rows.filter((r) => r.completed).length;

  return (
    <>
      <BackLink to={back} label={t('classroom.backToClass')} />
      <PageHeader
        title={assignment.target.title}
        description={[
          assignment.child_ids.length === 0
            ? t('assignments.wholeClass')
            : t('assignments.someChildren', { count: assignment.child_ids.length }),
          assignment.due_date
            ? t('assignments.due', { date: formatDate(assignment.due_date) })
            : t('assignments.noDue'),
          t(`assignments.status.${assignment.status}`),
        ].join(' · ')}
      />
      {results.isPending && <CardListSkeleton />}
      {results.isError && <ErrorState error={results.error} onRetry={() => results.refetch()} />}
      {results.isSuccess && rows.length === 0 && (
        <EmptyState title={t('results.emptyTitle')} description={t('results.empty')} />
      )}
      {rows.length > 0 && (
        <>
          <p className="mb-3 font-semibold">
            {t('report.completedOf', { done, total: rows.length })}
          </p>
          <div className="relative overflow-x-auto rounded-adult border border-line bg-white">
            <table className="w-full min-w-[30rem] text-left">
              <thead className="bg-mist text-sm">
                <tr>
                  <th className="p-3">{t('results.child')}</th>
                  <th className="p-3">{t('results.status')}</th>
                  <th className="p-3">{t('results.when')}</th>
                  <th className="p-3 text-right">{t('results.score')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.member_id}>
                    <td className="p-3 font-semibold">{r.display_name}</td>
                    <td className="p-3">
                      {r.completed ? (
                        <Badge tone="success">
                          <CheckCircle2 className="mr-1 inline size-4" aria-hidden />
                          {t('results.done')}
                        </Badge>
                      ) : (
                        <Badge>
                          <Circle className="mr-1 inline size-4" aria-hidden />
                          {t('results.notDone')}
                        </Badge>
                      )}
                    </td>
                    <td className="p-3 text-sm text-ink-soft">
                      {r.completed_at ? formatDateTime(r.completed_at) : '–'}
                    </td>
                    <td className="p-3 text-right tabular-nums">
                      {r.total_items !== undefined
                        ? t('progress.correctOf', {
                            correct: r.correct_items,
                            total: r.total_items,
                          })
                        : r.completed
                          ? t('results.hidden')
                          : '–'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm text-ink-soft">{t('results.note')}</p>
        </>
      )}
    </>
  );
}
