import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';

import { ErrorState, FullPageSpinner, PageHeader } from '@/design-system';
import { RecommendationList } from '@/features/parent/Recommendations';
import { parentApi } from '@/services/api/endpoints';

/** S-26: AI suggestions for one child. */
export function RecommendationsPage() {
  const { t } = useTranslation();
  const { childId = '' } = useParams();
  const child = useQuery({
    queryKey: ['parent', 'child', childId],
    queryFn: () => parentApi.child(childId),
  });
  if (child.isPending) return <FullPageSpinner />;
  if (child.isError) return <ErrorState error={child.error} onRetry={() => child.refetch()} />;
  return (
    <>
      <Link
        to={`/phu-huynh/tre/${childId}`}
        className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-brand"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {t('recs.backToProgress')}
      </Link>
      <PageHeader
        title={t('recs.title', { name: child.data.display_name })}
        description={t('recs.description')}
      />
      <RecommendationList childId={childId} />
    </>
  );
}
