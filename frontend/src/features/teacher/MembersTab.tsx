import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, UserMinus, Users } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Badge,
  Button,
  ButtonLink,
  CardListSkeleton,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  useToast,
} from '@/design-system';
import { formatDate } from '@/lib/format';
import { toApiError } from '@/services/api/errors';
import { teacherApi } from '@/services/api/endpoints';
import type { ClassroomMemberRow } from '@/services/api/types';

import { membersKey } from './teacher-utils';

/** S-63: children whose parents connected them, with the scopes each parent granted. */
export function MembersTab({ classroomId, archived }: { classroomId: string; archived: boolean }) {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [removing, setRemoving] = useState<ClassroomMemberRow | null>(null);
  const members = useQuery({
    queryKey: membersKey(classroomId),
    queryFn: () => teacherApi.members(classroomId),
  });
  const remove = useMutation({
    mutationFn: (member: ClassroomMemberRow) => teacherApi.removeMember(classroomId, member.id),
    onSuccess: () => {
      setRemoving(null);
      void queryClient.invalidateQueries({ queryKey: ['teacher'] });
      toast({ message: t('members.removed'), tone: 'success' });
    },
  });

  if (members.isPending) return <CardListSkeleton />;
  if (members.isError)
    return <ErrorState error={members.error} onRetry={() => members.refetch()} />;
  if (members.data.length === 0) {
    return (
      <EmptyState
        icon={<Users className="size-7" />}
        title={t('members.emptyTitle')}
        description={t('members.empty')}
      />
    );
  }
  return (
    <>
      <p className="mb-3 text-sm text-ink-soft">{t('members.note')}</p>
      <ul className="divide-y divide-line rounded-adult border border-line bg-white">
        {members.data.map((m) => (
          <li key={m.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{m.display_name}</p>
              <p className="text-sm text-ink-soft">
                {t('ageGroup.label', { group: m.age_group })} ·{' '}
                {t('members.joined', { date: formatDate(m.joined_at) })}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {m.scopes.can_view_progress && <Badge tone="info">{t('scope.progress')}</Badge>}
                {m.scopes.can_view_details && <Badge tone="info">{t('scope.details')}</Badge>}
                {m.scopes.can_assign && <Badge tone="success">{t('scope.assign')}</Badge>}
                {!m.scopes.can_view_progress && !m.scopes.can_assign && (
                  <Badge>{t('members.noScopes')}</Badge>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {m.scopes.can_view_progress && (
                <ButtonLink
                  variant="ghost"
                  to={`/giao-vien/lop/${classroomId}/tre/${m.child_id}`}
                  icon={<ChevronRight className="size-4" />}
                >
                  {t('members.viewProgress')}
                </ButtonLink>
              )}
              {!archived && (
                <Button
                  variant="ghost"
                  className="text-danger"
                  icon={<UserMinus className="size-4" />}
                  onClick={() => {
                    remove.reset();
                    setRemoving(m);
                  }}
                >
                  {t('members.remove')}
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={removing !== null}
        title={t('members.removeTitle', { name: removing?.display_name ?? '' })}
        confirmLabel={t('members.remove')}
        danger
        loading={remove.isPending}
        error={remove.error ? toApiError(remove.error).message : null}
        onConfirm={() => removing && remove.mutate(removing)}
        onClose={() => setRemoving(null)}
      >
        <p>{t('members.removeBody')}</p>
      </ConfirmDialog>
    </>
  );
}
