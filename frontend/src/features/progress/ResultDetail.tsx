import { useQuery } from '@tanstack/react-query';
import { Check, Lightbulb, RotateCcw, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Badge, Card, CardListSkeleton, ErrorState } from '@/design-system';
import { formatDateTime, minutesOf } from '@/lib/format';
import { progressApi } from '@/services/api/endpoints';

/** S-25: one attempt, question by question (correct, tries, hint). */
export function ResultDetail({ childId, resultId }: { childId: string; resultId: number }) {
  const { t } = useTranslation();
  const result = useQuery({
    queryKey: ['progress', childId, 'result', resultId],
    queryFn: () => progressApi.result(childId, resultId),
  });
  if (result.isPending) return <CardListSkeleton />;
  if (result.isError) return <ErrorState error={result.error} onRetry={() => result.refetch()} />;
  const r = result.data;
  return (
    <div className="space-y-4">
      <Card className="space-y-1">
        <h2 className="text-xl font-bold">{r.target.title}</h2>
        <p className="text-ink-soft">
          {r.skill.name} · {formatDateTime(r.completed_at)} ·{' '}
          {t('progress.minutesShort', { count: minutesOf(r.duration_ms) })}
        </p>
        {r.status === 'abandoned' && <Badge>{t('progress.abandoned')}</Badge>}
        {r.participation_only && (
          <p className="text-sm text-ink-soft">{t('progress.participationNote')}</p>
        )}
      </Card>
      <ol className="space-y-2">
        {r.items.map((item, index) => (
          <li key={`${item.content_ref}-${index}`}>
            <Card className="flex flex-wrap items-center gap-3 p-4 sm:p-4">
              <span className="font-semibold">{t('progress.question', { n: index + 1 })}</span>
              {item.correct === null ? (
                <Badge tone="info">{t('progress.participated')}</Badge>
              ) : item.correct ? (
                <Badge tone="success">
                  <Check className="mr-1 size-3.5" aria-hidden />
                  {t('progress.correct')}
                </Badge>
              ) : (
                <Badge tone="warning">
                  <X className="mr-1 size-3.5" aria-hidden />
                  {t('progress.notYet')}
                </Badge>
              )}
              <span className="flex items-center gap-1 text-sm text-ink-soft">
                <RotateCcw className="size-4" aria-hidden />
                {t('progress.tries', { count: item.tries })}
              </span>
              {item.hint_used && (
                <span className="flex items-center gap-1 text-sm text-ink-soft">
                  <Lightbulb className="size-4" aria-hidden />
                  {t('progress.hintUsed')}
                </span>
              )}
            </Card>
          </li>
        ))}
      </ol>
    </div>
  );
}
