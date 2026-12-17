import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { EmptyState, ErrorState, FullPageSpinner, PageHeader } from '@/design-system';
import { ProgressView } from '@/features/progress/ProgressView';
import { ResultDetail } from '@/features/progress/ResultDetail';
import { teacherApi } from '@/services/api/endpoints';

import { BackLink } from './ClassroomPage';

function useMember(classroomId: string, childId: string) {
  const members = useQuery({
    queryKey: ['teacher', 'members', classroomId],
    queryFn: () => teacherApi.members(classroomId),
  });
  return { members, member: members.data?.find((m) => m.child_id === childId) };
}

/** S-69: one child's progress, limited to what the parent shared. */
export function StudentProgressPage() {
  const { t } = useTranslation();
  const { classroomId = '', childId = '' } = useParams();
  const { members, member } = useMember(classroomId, childId);
  const back = `/giao-vien/lop/${classroomId}`;
  if (members.isPending) return <FullPageSpinner />;
  if (members.isError)
    return <ErrorState error={members.error} onRetry={() => members.refetch()} />;
  if (!member || !member.scopes.can_view_progress) {
    return (
      <>
        <BackLink to={back} label={t('classroom.backToClass')} />
        <EmptyState
          title={t('studentProgress.noAccessTitle')}
          description={t('studentProgress.noAccess')}
        />
      </>
    );
  }
  return (
    <>
      <BackLink to={back} label={t('classroom.backToClass')} />
      <PageHeader
        title={t('progress.title', { name: member.display_name })}
        description={
          member.scopes.can_view_details
            ? t('studentProgress.description')
            : t('studentProgress.summaryOnly')
        }
      />
      <ProgressView
        childId={childId}
        canSeeDetails={member.scopes.can_view_details}
        resultPath={(id) => `/giao-vien/lop/${classroomId}/tre/${childId}/luot-hoc/${id}`}
      />
    </>
  );
}

/** S-25 for teachers (needs the "details" scope; the API refuses otherwise). */
export function StudentResultPage() {
  const { t } = useTranslation();
  const { classroomId = '', childId = '', resultId = '' } = useParams();
  return (
    <>
      <BackLink
        to={`/giao-vien/lop/${classroomId}/tre/${childId}`}
        label={t('progress.backToProgress')}
      />
      <PageHeader title={t('progress.resultTitle')} />
      <ResultDetail childId={childId} resultId={Number(resultId)} />
    </>
  );
}
