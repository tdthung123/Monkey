import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Lock, Search, Unlock, XCircle } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import {
  Badge,
  Button,
  CardListSkeleton,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  PageHeader,
  Pager,
  SelectField,
  Tabs,
  TextAreaField,
  TextField,
  useToast,
} from '@/design-system';
import { ApiErrorAlert } from '@/features/admin/AdminUi';
import { formatDate, formatDateTime } from '@/lib/format';
import { adminApi } from '@/services/api/endpoints';
import type { AdminUser } from '@/services/api/types';

type Tab = 'all' | 'pending';

/** S-81 users (filter, lock/unlock with a reason) and S-82 teacher verification. */
export function AdminUsersPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('tab') === 'pending' ? 'pending' : 'all';
  return (
    <>
      <PageHeader title={t('adminUsers.title')} description={t('adminUsers.description')} />
      <Tabs
        label={t('adminUsers.title')}
        tabs={[
          { key: 'all' as const, label: t('adminUsers.tabAll') },
          { key: 'pending' as const, label: t('adminUsers.tabPending') },
        ]}
        value={tab}
        onChange={(key) => setParams({ tab: key }, { replace: true })}
      >
        {tab === 'all' ? <UserSearch /> : <UserList filters={{ verification: 'pending' }} />}
      </Tabs>
    </>
  );
}

function UserSearch() {
  const { t } = useTranslation();
  const [role, setRole] = useState('');
  const [active, setActive] = useState('');
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSearch(text.trim());
  };
  return (
    <>
      <form
        role="search"
        onSubmit={onSubmit}
        className="mb-5 grid gap-3 sm:grid-cols-[1fr_1fr_2fr_auto] sm:items-end"
      >
        <SelectField
          label={t('adminUsers.role')}
          value={role}
          onChange={(e) => setRole(e.target.value)}
          placeholder={t('adminUsers.allRoles')}
          options={(['parent', 'teacher', 'admin'] as const).map((r) => ({
            value: r,
            label: t(`role.${r}`),
          }))}
        />
        <SelectField
          label={t('adminUsers.state')}
          value={active}
          onChange={(e) => setActive(e.target.value)}
          placeholder={t('adminUsers.allStates')}
          options={[
            { value: 'true', label: t('adminUsers.active') },
            { value: 'false', label: t('adminUsers.locked') },
          ]}
        />
        <TextField
          label={t('adminUsers.search')}
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <Button type="submit" variant="secondary" icon={<Search className="size-4" />}>
          {t('homeAct.searchButton')}
        </Button>
      </form>
      <UserList
        key={`${role}|${active}|${search}`}
        filters={{
          role: role || undefined,
          is_active: active || undefined,
          search: search || undefined,
        }}
      />
    </>
  );
}

function UserList({ filters }: { filters: Record<string, string | undefined> }) {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [locking, setLocking] = useState<AdminUser | null>(null);
  const [deciding, setDeciding] = useState<{
    user: AdminUser;
    decision: 'verify' | 'reject';
  } | null>(null);
  const [reason, setReason] = useState('');
  const [reasonMissing, setReasonMissing] = useState(false);
  const users = useQuery({
    queryKey: ['admin', 'users', filters, page],
    queryFn: () => adminApi.users({ ...filters, page }),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin'] });
  const lock = useMutation({
    mutationFn: ({ user, reason }: { user: AdminUser; reason: string }) =>
      adminApi.setUserActive(user.id, !user.is_active, reason),
    onSuccess: (saved) => {
      setLocking(null);
      void refresh();
      toast({
        message: saved.is_active ? t('adminUsers.unlocked') : t('adminUsers.lockedToast'),
        tone: 'success',
      });
    },
  });
  const decide = useMutation({
    mutationFn: ({ user, decision }: { user: AdminUser; decision: 'verify' | 'reject' }) =>
      adminApi.verifyTeacher(user.id, decision),
    onSuccess: (saved) => {
      setDeciding(null);
      void refresh();
      toast({
        message:
          saved.verification_status === 'verified'
            ? t('adminUsers.verified')
            : t('adminUsers.rejected'),
        tone: 'success',
      });
    },
  });

  if (users.isPending) return <CardListSkeleton />;
  if (users.isError) return <ErrorState error={users.error} onRetry={() => users.refetch()} />;
  if (users.data.results.length === 0) {
    return <EmptyState title={t('adminUsers.emptyTitle')} description={t('adminUsers.empty')} />;
  }
  return (
    <>
      <p className="mb-2 text-sm text-ink-soft">
        {t('adminUsers.count', { count: users.data.count })}
      </p>
      <ul className="divide-y divide-line rounded-adult border border-line bg-white">
        {users.data.results.map((u) => (
          <li key={u.id} className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
            <div className="min-w-0 flex-1 space-y-1">
              <p className="font-semibold">
                {u.full_name} <span className="font-normal text-ink-soft">· {u.email}</span>
              </p>
              <div className="flex flex-wrap gap-2 text-sm">
                <Badge tone="info">{t(`role.${u.role}`)}</Badge>
                {!u.is_active && <Badge tone="danger">{t('adminUsers.locked')}</Badge>}
                {!u.is_email_verified && (
                  <Badge tone="warning">{t('adminUsers.emailUnverified')}</Badge>
                )}
                {u.verification_status && (
                  <Badge tone={u.verification_status === 'verified' ? 'success' : 'warning'}>
                    {t(`adminUsers.verification.${u.verification_status}`)}
                  </Badge>
                )}
                {u.groups.map((g) => (
                  <Badge key={g}>{t(`adminGroup.${g}`)}</Badge>
                ))}
                {u.deleted_at && <Badge tone="danger">{t('adminUsers.deleting')}</Badge>}
              </div>
              {u.teacher && (
                <p className="text-sm">
                  {[u.teacher.school_name, u.teacher.province].filter(Boolean).join(' · ')}
                </p>
              )}
              <p className="text-xs text-ink-soft">
                {t('adminUsers.created', { date: formatDate(u.created_at) })}
                {u.last_login &&
                  ` · ${t('adminUsers.lastLogin', { date: formatDateTime(u.last_login) })}`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {u.role === 'teacher' && u.verification_status !== 'verified' && (
                <Button
                  variant="secondary"
                  icon={<CheckCircle2 className="size-4" />}
                  onClick={() => {
                    decide.reset();
                    setDeciding({ user: u, decision: 'verify' });
                  }}
                >
                  {t('adminUsers.verify')}
                </Button>
              )}
              {u.role === 'teacher' && u.verification_status === 'pending' && (
                <Button
                  variant="ghost"
                  icon={<XCircle className="size-4" />}
                  onClick={() => {
                    decide.reset();
                    setDeciding({ user: u, decision: 'reject' });
                  }}
                >
                  {t('adminUsers.reject')}
                </Button>
              )}
              <Button
                variant="ghost"
                className={u.is_active ? 'text-danger' : undefined}
                icon={u.is_active ? <Lock className="size-4" /> : <Unlock className="size-4" />}
                onClick={() => {
                  lock.reset();
                  setReason('');
                  setReasonMissing(false);
                  setLocking(u);
                }}
              >
                {u.is_active ? t('adminUsers.lock') : t('adminUsers.unlock')}
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-4">
        <Pager
          page={page}
          hasPrevious={!!users.data.previous}
          hasNext={!!users.data.next}
          onChange={setPage}
        />
      </div>
      <ConfirmDialog
        open={locking !== null}
        title={
          locking?.is_active
            ? t('adminUsers.lockTitle', { email: locking.email })
            : t('adminUsers.unlockTitle', { email: locking?.email ?? '' })
        }
        confirmLabel={locking?.is_active ? t('adminUsers.lock') : t('adminUsers.unlock')}
        danger={!!locking?.is_active}
        loading={lock.isPending}
        onConfirm={() => {
          if (!reason.trim()) return setReasonMissing(true);
          if (locking) lock.mutate({ user: locking, reason: reason.trim() });
        }}
        onClose={() => setLocking(null)}
      >
        <div className="space-y-3">
          {locking?.is_active && <p>{t('adminUsers.lockBody')}</p>}
          <TextAreaField
            label={t('adminUsers.reason')}
            hint={t('adminUsers.reasonHint')}
            maxLength={200}
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            error={reasonMissing ? t('adminUsers.reasonRequired') : undefined}
          />
          <ApiErrorAlert error={lock.error} />
        </div>
      </ConfirmDialog>
      <ConfirmDialog
        open={deciding !== null}
        title={
          deciding?.decision === 'verify'
            ? t('adminUsers.verifyTitle', { name: deciding.user.full_name })
            : t('adminUsers.rejectTitle', { name: deciding?.user.full_name ?? '' })
        }
        confirmLabel={
          deciding?.decision === 'verify' ? t('adminUsers.verify') : t('adminUsers.reject')
        }
        danger={deciding?.decision === 'reject'}
        loading={decide.isPending}
        onConfirm={() => deciding && decide.mutate(deciding)}
        onClose={() => setDeciding(null)}
      >
        <div className="space-y-3">
          <p>
            {deciding?.decision === 'verify'
              ? t('adminUsers.verifyBody')
              : t('adminUsers.rejectBody')}
          </p>
          <ApiErrorAlert error={decide.error} />
        </div>
      </ConfirmDialog>
    </>
  );
}
