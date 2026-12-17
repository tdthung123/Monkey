import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Button,
  CardListSkeleton,
  EmptyState,
  ErrorState,
  PageHeader,
  Pager,
} from '@/design-system';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';
import { accountApi } from '@/services/api/endpoints';

/** S-30 (and the teacher's notifications). */
export function NotificationsPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const list = useQuery({
    queryKey: ['me', 'notifications', page],
    queryFn: () => accountApi.notifications(page),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['me', 'notifications'] });
  const readOne = useMutation({ mutationFn: accountApi.readNotification, onSuccess: refresh });
  const readAll = useMutation({ mutationFn: accountApi.readAllNotifications, onSuccess: refresh });
  const unread = list.data?.unread_count ?? 0;

  return (
    <>
      <PageHeader
        title={t('notifications.title')}
        actions={
          unread > 0 ? (
            <Button
              variant="secondary"
              icon={<CheckCheck className="size-4" />}
              loading={readAll.isPending}
              onClick={() => readAll.mutate()}
            >
              {t('notifications.readAll')}
            </Button>
          ) : undefined
        }
      />
      {list.isPending && <CardListSkeleton />}
      {list.isError && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
      {list.isSuccess && list.data.results.length === 0 && (
        <EmptyState
          icon={<Bell className="size-7" />}
          title={t('notifications.emptyTitle')}
          description={t('notifications.empty')}
        />
      )}
      {list.isSuccess && list.data.results.length > 0 && (
        <ul className="divide-y divide-line rounded-adult border border-line bg-white">
          {list.data.results.map((n) => (
            <li
              key={n.id}
              className={cn(
                'flex flex-col gap-2 p-4 sm:flex-row sm:items-start',
                !n.read_at && 'bg-brand-50/50',
              )}
            >
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {!n.read_at && (
                    <span
                      className="mr-2 inline-block size-2 rounded-full bg-brand align-middle"
                      aria-label={t('notifications.unread')}
                    />
                  )}
                  {n.title}
                </p>
                {n.body && <p className="text-ink-soft">{n.body}</p>}
                <p className="text-xs text-ink-soft">{formatDateTime(n.created_at)}</p>
              </div>
              {!n.read_at && (
                <Button
                  variant="ghost"
                  loading={readOne.isPending && readOne.variables === n.id}
                  onClick={() => readOne.mutate(n.id)}
                >
                  {t('notifications.markRead')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {list.isSuccess && (
        <div className="mt-4">
          <Pager
            page={page}
            hasPrevious={!!list.data.previous}
            hasNext={!!list.data.next}
            onChange={setPage}
          />
        </div>
      )}
    </>
  );
}
