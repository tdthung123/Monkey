import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Pencil, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';

import { ButtonLink, ErrorState, FullPageSpinner, PageHeader } from '@/design-system';
import { ProgressView } from '@/features/progress/ProgressView';
import { ResultDetail } from '@/features/progress/ResultDetail';
import { Avatar } from '@/lib/visuals';
import { parentApi } from '@/services/api/endpoints';

function useChild(childId: string) {
  return useQuery({
    queryKey: ['parent', 'child', childId],
    queryFn: () => parentApi.child(childId),
  });
}

/** S-24. */
export function ChildProgressPage() {
  const { t } = useTranslation();
  const { childId = '' } = useParams();
  const child = useChild(childId);
  if (child.isPending) return <FullPageSpinner />;
  if (child.isError) return <ErrorState error={child.error} onRetry={() => child.refetch()} />;
  return (
    <>
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            <Avatar avatarKey={child.data.avatar_key} className="text-4xl" />
            {t('progress.title', { name: child.data.display_name })}
          </span>
        }
        description={t('progress.description')}
        actions={
          <>
            <ButtonLink
              to={`/phu-huynh/tre/${childId}/goi-y`}
              icon={<Sparkles className="size-4" />}
            >
              {t('recs.open')}
            </ButtonLink>
            <ButtonLink
              to={`/phu-huynh/tre/${childId}/sua`}
              variant="secondary"
              icon={<Pencil className="size-4" />}
            >
              {t('common.edit')}
            </ButtonLink>
          </>
        }
      />
      <ProgressView
        childId={childId}
        resultPath={(id) => `/phu-huynh/tre/${childId}/luot-hoc/${id}`}
      />
    </>
  );
}

/** S-25. */
export function ResultPage() {
  const { t } = useTranslation();
  const { childId = '', resultId = '' } = useParams();
  return (
    <>
      <Link
        to={`/phu-huynh/tre/${childId}`}
        className="mb-4 inline-flex min-h-11 items-center gap-2 font-semibold text-brand"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {t('progress.backToProgress')}
      </Link>
      <PageHeader title={t('progress.resultTitle')} />
      <ResultDetail childId={childId} resultId={Number(resultId)} />
    </>
  );
}
