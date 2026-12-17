import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pause, Pencil, Play, Plus, RotateCcw, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Badge,
  Button,
  ButtonLink,
  Card,
  CardListSkeleton,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  PageHeader,
  useToast,
} from '@/design-system';
import { formatDate } from '@/lib/format';
import { Avatar } from '@/lib/visuals';
import { parentApi } from '@/services/api/endpoints';
import { toApiError } from '@/services/api/errors';
import { childrenQuery } from '@/services/api/queries';
import type { ChildProfile } from '@/services/api/types';

const GRACE_DAYS = 30;

/** S-22: children of this parent; deleting keeps the profile restorable for 30 days. */
export function ChildrenPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const children = useQuery(childrenQuery);
  const all = useQuery({
    queryKey: ['parent', 'children', 'with-deleted'],
    queryFn: parentApi.deletedChildren,
  });
  const deleted = (all.data ?? []).filter((c) => c.deleted_at);
  const [confirm, setConfirm] = useState<{ child: ChildProfile; permanent: boolean } | null>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['parent', 'children'] });
  const pause = useMutation({
    mutationFn: (child: ChildProfile) =>
      parentApi.updateChild(child.id, { status: child.status === 'paused' ? 'active' : 'paused' }),
    onSuccess: (child) => {
      void refresh();
      toast({
        message: child.status === 'paused' ? t('children.pausedToast') : t('children.resumedToast'),
        tone: 'success',
      });
    },
    onError: (error) => toast({ message: toApiError(error).message, tone: 'danger' }),
  });
  const remove = useMutation({
    mutationFn: ({ child, permanent }: { child: ChildProfile; permanent: boolean }) =>
      parentApi.deleteChild(child.id, permanent),
    onSuccess: () => {
      setConfirm(null);
      void refresh();
      toast({ message: t('children.deletedToast'), tone: 'success' });
    },
  });
  const restore = useMutation({
    mutationFn: (child: ChildProfile) => parentApi.restoreChild(child.id),
    onSuccess: () => {
      void refresh();
      toast({ message: t('children.restoredToast'), tone: 'success' });
    },
    onError: (error) => toast({ message: toApiError(error).message, tone: 'danger' }),
  });

  return (
    <>
      <PageHeader
        title={t('children.title')}
        description={t('children.description')}
        actions={
          <ButtonLink to="/phu-huynh/tre/them" icon={<Plus className="size-5" />}>
            {t('children.add')}
          </ButtonLink>
        }
      />
      {children.isPending && <CardListSkeleton />}
      {children.isError && <ErrorState error={children.error} onRetry={() => children.refetch()} />}
      {children.isSuccess && children.data.length === 0 && (
        <EmptyState
          icon={<Users className="size-7" />}
          title={t('parent.noChildrenTitle')}
          description={t('parent.noChildrenDescription')}
        />
      )}
      {children.isSuccess && children.data.length > 0 && (
        <ul className="space-y-3">
          {children.data.map((child) => (
            <li key={child.id}>
              <Card className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-4">
                  <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-sun-50 text-3xl">
                    <Avatar avatarKey={child.avatar_key} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-lg font-bold">{child.display_name}</p>
                    <p className="text-sm text-ink-soft">
                      {child.effective_age_group
                        ? t('ageGroup.label', { group: child.effective_age_group })
                        : t('ageGroup.unknown')}
                      {' · '}
                      {child.daily_minutes_limit
                        ? t('childForm.minutesPerDay', { count: child.daily_minutes_limit })
                        : t('childForm.noLimit')}
                    </p>
                    {child.status === 'paused' && (
                      <Badge tone="warning">{t('parent.paused')}</Badge>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <ButtonLink to={`/phu-huynh/tre/${child.id}`} variant="secondary">
                    {t('parent.viewProgress')}
                  </ButtonLink>
                  <ButtonLink
                    to={`/phu-huynh/tre/${child.id}/sua`}
                    variant="ghost"
                    icon={<Pencil className="size-4" />}
                  >
                    {t('common.edit')}
                  </ButtonLink>
                  <Button
                    variant="ghost"
                    icon={
                      child.status === 'paused' ? (
                        <Play className="size-4" />
                      ) : (
                        <Pause className="size-4" />
                      )
                    }
                    loading={pause.isPending && pause.variables?.id === child.id}
                    onClick={() => pause.mutate(child)}
                  >
                    {child.status === 'paused' ? t('children.resume') : t('children.pause')}
                  </Button>
                  <Button
                    variant="ghost"
                    className="text-danger"
                    icon={<Trash2 className="size-4" />}
                    onClick={() => {
                      remove.reset();
                      setConfirm({ child, permanent: false });
                    }}
                  >
                    {t('common.delete')}
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {deleted.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-1 text-lg font-bold">{t('children.deletedTitle')}</h2>
          <p className="mb-3 text-sm text-ink-soft">
            {t('children.deletedHint', { days: GRACE_DAYS })}
          </p>
          <ul className="space-y-2">
            {deleted.map((child) => (
              <li key={child.id}>
                <Card className="flex flex-wrap items-center gap-3 p-4 sm:p-4">
                  <span className="flex-1 font-semibold">
                    {child.display_name}{' '}
                    <span className="font-normal text-ink-soft">
                      · {t('children.deletedOn', { date: formatDate(child.deleted_at) })}
                    </span>
                  </span>
                  <Button
                    variant="secondary"
                    icon={<RotateCcw className="size-4" />}
                    loading={restore.isPending && restore.variables?.id === child.id}
                    onClick={() => restore.mutate(child)}
                  >
                    {t('children.restore')}
                  </Button>
                  <Button
                    variant="ghost"
                    className="text-danger"
                    onClick={() => {
                      remove.reset();
                      setConfirm({ child, permanent: true });
                    }}
                  >
                    {t('children.deleteNow')}
                  </Button>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ConfirmDialog
        open={confirm !== null}
        danger
        title={
          confirm?.permanent
            ? t('children.deleteNowTitle', { name: confirm.child.display_name })
            : t('children.deleteTitle', { name: confirm?.child.display_name })
        }
        confirmLabel={confirm?.permanent ? t('children.deleteNow') : t('common.delete')}
        loading={remove.isPending}
        error={remove.error ? toApiError(remove.error).message : null}
        onClose={() => setConfirm(null)}
        onConfirm={() => confirm && remove.mutate(confirm)}
      >
        {confirm?.permanent
          ? t('children.deleteNowBody')
          : t('children.deleteBody', { days: GRACE_DAYS })}
      </ConfirmDialog>
    </>
  );
}
