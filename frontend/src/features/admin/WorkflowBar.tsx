import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Archive, CheckCircle2, Send, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, ConfirmDialog, useToast } from '@/design-system';
import { adminApi, type ContentKind, type WorkflowAction } from '@/services/api/endpoints';
import type { ContentStatus } from '@/services/api/types';

import { ApiErrorAlert, StatusBadge } from './AdminUi';
import { useAdminAccess } from './admin-utils';

const ACTIONS: Record<ContentStatus, WorkflowAction[]> = {
  draft: ['submit-review', 'archive'],
  in_review: ['approve', 'reject', 'archive'],
  published: ['archive'],
  archived: [],
};

/** Review workflow (BR-08): Editor submits → Reviewer (not the author) approves or returns. */
export function WorkflowBar({
  kind,
  id,
  status,
  createdBy,
}: {
  kind: ContentKind;
  id: string;
  status: ContentStatus;
  createdBy: string | null;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { can, userId } = useAdminAccess();
  const [confirming, setConfirming] = useState<WorkflowAction | null>(null);
  const run = useMutation({
    mutationFn: (action: WorkflowAction) => adminApi.workflow(kind, id, action),
    onSuccess: (_data, action) => {
      setConfirming(null);
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast({ message: t(`workflow.done.${action}`), tone: 'success' });
    },
  });
  const allowed = (action: WorkflowAction) => {
    if (action === 'submit-review') return can('content_editor');
    if (action === 'archive') return can('content_editor', 'content_reviewer');
    return can('content_reviewer');
  };
  const actions = ACTIONS[status].filter(allowed);
  const ownWork = createdBy !== null && createdBy === userId;
  const icon = {
    'submit-review': <Send className="size-4" />,
    approve: <CheckCircle2 className="size-4" />,
    reject: <Undo2 className="size-4" />,
    archive: <Archive className="size-4" />,
  } as const;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <StatusBadge status={status} />
      {actions.map((action) => (
        <Button
          key={action}
          variant={action === 'archive' || action === 'reject' ? 'ghost' : 'secondary'}
          icon={icon[action]}
          onClick={() => {
            run.reset();
            setConfirming(action);
          }}
        >
          {t(`workflow.${action}`)}
        </Button>
      ))}
      {status === 'in_review' && ownWork && can('content_reviewer') && (
        <p className="text-sm text-ink-soft">{t('workflow.ownWork')}</p>
      )}
      <ConfirmDialog
        open={confirming !== null}
        title={confirming ? t(`workflow.confirm.${confirming}`) : ''}
        confirmLabel={confirming ? t(`workflow.${confirming}`) : ''}
        danger={confirming === 'archive'}
        loading={run.isPending}
        onConfirm={() => confirming && run.mutate(confirming)}
        onClose={() => setConfirming(null)}
      >
        <div className="space-y-3">
          <p>{confirming ? t(`workflow.explain.${confirming}`) : ''}</p>
          <ApiErrorAlert error={run.error} />
        </div>
      </ConfirmDialog>
    </div>
  );
}
