import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';

import { Card, ErrorState, FullPageSpinner, PageHeader, useToast } from '@/design-system';
import { ChildForm } from '@/features/parent/ChildForm';
import { parentApi } from '@/services/api/endpoints';

/** S-23 (new). */
export function ChildNewPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  return (
    <>
      <PageHeader title={t('children.addTitle')} description={t('children.addDescription')} />
      <Card className="max-w-2xl">
        <ChildForm
          submitLabel={t('children.create')}
          onSaved={(child) => {
            void queryClient.invalidateQueries({ queryKey: ['parent', 'children'] });
            toast({
              message: t('children.createdToast', { name: child.display_name }),
              tone: 'success',
            });
            navigate('/phu-huynh/tre');
          }}
        />
      </Card>
    </>
  );
}

/** S-23 (edit). */
export function ChildEditPage() {
  const { t } = useTranslation();
  const { childId = '' } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const child = useQuery({
    queryKey: ['parent', 'child', childId],
    queryFn: () => parentApi.child(childId),
  });
  if (child.isPending) return <FullPageSpinner />;
  if (child.isError) return <ErrorState error={child.error} onRetry={() => child.refetch()} />;
  return (
    <>
      <PageHeader title={t('children.editTitle', { name: child.data.display_name })} />
      <Card className="max-w-2xl">
        <ChildForm
          child={child.data}
          submitLabel={t('common.save')}
          onSaved={() => {
            void queryClient.invalidateQueries({ queryKey: ['parent'] });
            toast({ message: t('common.saved'), tone: 'success' });
            navigate('/phu-huynh/tre');
          }}
        />
      </Card>
    </>
  );
}
