import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Baby, Check, EyeOff, Home, RefreshCw, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  CardListSkeleton,
  EmptyState,
  ErrorState,
  Skeleton,
  useToast,
} from '@/design-system';
import { toApiError } from '@/services/api/errors';
import { recommendationApi } from '@/services/api/endpoints';
import type { Recommendation } from '@/services/api/types';

import { SUFFICIENCY_TONE, recommendationKey } from './recommendations';

function Evidence({ rec }: { rec: Recommendation }) {
  const { t } = useTranslation();
  const { n_attempts, n_items, window_days } = rec.evidence;
  if (rec.reason_code === 'AGE_PATH') return null;
  return (
    <p className="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
      {n_attempts !== undefined && n_items !== undefined && (
        <span>
          {t('recs.basedOn', { attempts: n_attempts, items: n_items, days: window_days })}
        </span>
      )}
      <Badge tone={SUFFICIENCY_TONE[rec.data_sufficiency]}>
        {t(`recs.sufficiency.${rec.data_sufficiency}`)}
      </Badge>
    </p>
  );
}

function TargetAction({ rec }: { rec: Recommendation }) {
  const { t } = useTranslation();
  if (rec.target.type === 'home_activity') {
    return (
      <ButtonLink
        to={`/phu-huynh/hoat-dong/${rec.target.id}`}
        variant="secondary"
        icon={<Home className="size-4" />}
      >
        {t('recs.openActivity')}
      </ButtonLink>
    );
  }
  return (
    <ButtonLink to="/phu-huynh/cho-be-hoc" variant="secondary" icon={<Baby className="size-4" />}>
      {t('recs.letChildPlay')}
    </ButtonLink>
  );
}

/** S-26: suggestions with the reason, the data behind them and their limits (FR-AI-05/10). */
export function RecommendationList({ childId }: { childId: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const key = recommendationKey(childId);
  const recs = useQuery({ queryKey: key, queryFn: () => recommendationApi.list(childId) });
  const [busyId, setBusyId] = useState<string | null>(null);
  const setStatus = useMutation({
    mutationFn: ({ rec, status }: { rec: Recommendation; status: 'dismissed' | 'done' }) =>
      recommendationApi.setStatus(childId, rec.id, status),
    onMutate: ({ rec }) => setBusyId(rec.id),
    onSuccess: (_data, { status }) => {
      toast({
        message: t(status === 'done' ? 'recs.markedDone' : 'recs.hidden'),
        tone: 'success',
      });
      void queryClient.invalidateQueries({ queryKey: key });
    },
    onError: (error) => toast({ message: toApiError(error).message, tone: 'danger' }),
    onSettled: () => setBusyId(null),
  });
  const refresh = useMutation({
    mutationFn: () => recommendationApi.refresh(childId),
    onSuccess: (fresh) => {
      queryClient.setQueryData(key, fresh);
      toast({ message: t('recs.refreshed'), tone: 'success' });
    },
    onError: (error) => toast({ message: toApiError(error).message, tone: 'danger' }),
  });

  if (recs.isPending) return <CardListSkeleton />;
  if (recs.isError) return <ErrorState error={recs.error} onRetry={() => recs.refetch()} />;
  const { results, ai_enabled, limitations } = recs.data;

  return (
    <div className="space-y-4">
      {!ai_enabled && (
        <Alert tone="info">
          <p>{t('recs.aiOff')}</p>
          <Link to="/phu-huynh/quyen-rieng-tu" className="font-semibold underline">
            {t('recs.turnOn')}
          </Link>
        </Alert>
      )}
      <div className="flex justify-end">
        <Button
          variant="secondary"
          icon={<RefreshCw className="size-4" />}
          loading={refresh.isPending}
          onClick={() => refresh.mutate()}
        >
          {t('recs.refresh')}
        </Button>
      </div>
      {results.length === 0 ? (
        <EmptyState title={t('recs.emptyTitle')} description={t('recs.empty')} />
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {results.map((rec) => (
            <li key={rec.id} className="min-w-0">
              <Card className="flex h-full flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="info">{t(`recs.reason.${rec.reason_code}`)}</Badge>
                  <span className="text-xs text-ink-soft">{t(`recs.type.${rec.rec_type}`)}</span>
                </div>
                <h3 className="text-lg font-bold break-words">{rec.target.title}</h3>
                <p className="text-ink">{rec.explanation}</p>
                <Evidence rec={rec} />
                <div className="mt-auto flex flex-wrap gap-2 pt-2">
                  <TargetAction rec={rec} />
                  <Button
                    variant="ghost"
                    icon={<Check className="size-4" />}
                    disabled={busyId === rec.id}
                    onClick={() => setStatus.mutate({ rec, status: 'done' })}
                  >
                    {t('recs.done')}
                  </Button>
                  <Button
                    variant="ghost"
                    icon={<EyeOff className="size-4" />}
                    disabled={busyId === rec.id}
                    onClick={() => setStatus.mutate({ rec, status: 'dismissed' })}
                  >
                    {t('recs.hide')}
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <p className="flex items-start gap-2 text-sm text-ink-soft">
        <Sparkles className="mt-0.5 size-4 shrink-0" aria-hidden />
        {limitations}
      </p>
    </div>
  );
}

/** S-21: the top suggestion on the child's card of the parent dashboard. */
export function TopRecommendation({ childId }: { childId: string }) {
  const { t } = useTranslation();
  const recs = useQuery({
    queryKey: recommendationKey(childId),
    queryFn: () => recommendationApi.list(childId),
  });
  const top = recs.data?.results[0];
  return (
    <div className="rounded-adult bg-lavender/40 p-3 text-sm">
      <p className="mb-1 flex items-center gap-2 font-semibold">
        <Sparkles className="size-4 shrink-0" aria-hidden />
        {t('recs.topTitle')}
      </p>
      {recs.isPending && <Skeleton className="h-10" />}
      {recs.isError && <p className="text-danger">{t('recs.loadError')}</p>}
      {recs.isSuccess && !top && <p className="text-ink-soft">{t('recs.empty')}</p>}
      {top && (
        <>
          <p className="font-semibold break-words">{top.target.title}</p>
          <p className="line-clamp-3 text-ink-soft">{top.explanation}</p>
        </>
      )}
      <Link
        to={`/phu-huynh/tre/${childId}/goi-y`}
        className="mt-1 inline-block font-semibold text-brand underline"
      >
        {t('recs.seeAll')}
      </Link>
    </div>
  );
}
