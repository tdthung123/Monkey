import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Mail, UserX } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import {
  Alert,
  Button,
  Card,
  CardListSkeleton,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  PageHeader,
  Switch,
  TextField,
  useToast,
} from '@/design-system';
import { ConnectDialog } from '@/features/parent/ConnectDialog';
import { formatDate } from '@/lib/format';
import { parentApi } from '@/services/api/endpoints';
import { toApiError } from '@/services/api/errors';
import { childrenQuery } from '@/services/api/queries';
import type {
  ClassroomPreview,
  ParentInvitation,
  Scopes,
  TeacherPermission,
} from '@/services/api/types';

type Pending =
  | { kind: 'invitation'; invitation: ParentInvitation }
  | { kind: 'code'; code: string; preview: ClassroomPreview };

/**
 * S-28: invitations waiting for an answer, joining with a class code, and the teachers who
 * can see each child (scopes can be narrowed or revoked at once). `/phu-huynh/loi-moi?token=`
 * from the invitation email lands here with that invitation on top.
 */
export function TeachersPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const token = params.get('token') ?? undefined;
  const invitations = useQuery({
    queryKey: ['parent', 'invitations', token ?? ''],
    queryFn: () => parentApi.invitations(token),
  });
  const permissions = useQuery({
    queryKey: ['parent', 'permissions'],
    queryFn: parentApi.permissions,
  });
  const children = useQuery(childrenQuery);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [revoking, setRevoking] = useState<TeacherPermission | null>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['parent'] });
  const preview = useMutation({
    mutationFn: (value: string) => parentApi.previewJoin(value),
    onSuccess: (data, value) => setPending({ kind: 'code', code: value, preview: data }),
    onError: (error) =>
      setCodeError(toApiError(error).fieldErrors().code ?? toApiError(error).message),
  });
  const reject = useMutation({
    mutationFn: (invitation: ParentInvitation) => parentApi.rejectInvitation(invitation.id),
    onSuccess: () => {
      void refresh();
      toast({ message: t('teachers.rejected'), tone: 'info' });
    },
    onError: (error) => toast({ message: toApiError(error).message, tone: 'danger' }),
  });
  // Optimistic: the switch moves at once (local override set synchronously in onChange,
  // so the controlled input never snaps back) and rolls back if the server refuses.
  const [overrides, setOverrides] = useState<Record<string, Scopes>>({});
  const update = useMutation({
    mutationFn: ({ id, scopes }: { id: string; scopes: Scopes }) =>
      parentApi.updatePermission(id, scopes),
    onSuccess: (saved) => {
      queryClient.setQueryData<TeacherPermission[]>(['parent', 'permissions'], (list) =>
        list?.map((p) => (p.id === saved.id ? saved : p)),
      );
      toast({ message: t('common.saved'), tone: 'success' });
    },
    onError: (error) => toast({ message: toApiError(error).message, tone: 'danger' }),
    onSettled: (_data, _error, { id }) => {
      setOverrides((o) => {
        const next = { ...o };
        delete next[id];
        return next;
      });
      void queryClient.invalidateQueries({ queryKey: ['parent', 'permissions'] });
    },
  });
  const revoke = useMutation({
    mutationFn: (permission: TeacherPermission) => parentApi.revokePermission(permission.id),
    onSuccess: () => {
      setRevoking(null);
      void refresh();
      toast({ message: t('teachers.revoked'), tone: 'success' });
    },
  });

  const childName = (id: string) => children.data?.find((c) => c.id === id)?.display_name ?? '';

  return (
    <>
      <PageHeader title={t('teachers.title')} description={t('teachers.description')} />

      <section className="mb-8 space-y-3" aria-labelledby="invitations-title">
        <h2 id="invitations-title" className="text-lg font-bold">
          {t('teachers.invitations')}
        </h2>
        {invitations.isPending && <CardListSkeleton count={1} />}
        {invitations.isError && (
          <ErrorState error={invitations.error} onRetry={() => invitations.refetch()} />
        )}
        {token && invitations.isSuccess && invitations.data.length === 0 && (
          <Alert tone="warning">{t('teachers.invitationGone')}</Alert>
        )}
        {invitations.isSuccess && invitations.data.length === 0 && !token && (
          <p className="text-ink-soft">{t('teachers.noInvitations')}</p>
        )}
        {invitations.data?.map((invitation) => (
          <Card key={invitation.id} className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Mail className="size-6 shrink-0 text-brand" aria-hidden />
            <div className="flex-1">
              <p className="font-semibold">
                {t('teachers.invitationLine', {
                  teacher: invitation.teacher_name,
                  classroom: invitation.classroom.name,
                })}
              </p>
              <p className="text-sm text-ink-soft">
                {invitation.school_name && `${invitation.school_name} · `}
                {invitation.child_hint &&
                  `${t('teachers.forChild', { hint: invitation.child_hint })} · `}
                {t('teachers.expires', { date: formatDate(invitation.expires_at) })}
              </p>
            </div>
            <div className="flex gap-2">
              <Button onClick={() => setPending({ kind: 'invitation', invitation })}>
                {t('teachers.accept')}
              </Button>
              <Button
                variant="ghost"
                loading={reject.isPending && reject.variables?.id === invitation.id}
                onClick={() => reject.mutate(invitation)}
              >
                {t('teachers.reject')}
              </Button>
            </div>
          </Card>
        ))}
      </section>

      <section className="mb-8" aria-labelledby="code-title">
        <h2 id="code-title" className="mb-1 text-lg font-bold">
          {t('teachers.joinTitle')}
        </h2>
        <p className="mb-3 text-ink-soft">{t('teachers.joinHint')}</p>
        <form
          className="flex max-w-md items-start gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            setCodeError(null);
            if (code.trim()) preview.mutate(code.trim().toUpperCase());
          }}
        >
          <TextField
            className="flex-1"
            label={t('teachers.code')}
            autoComplete="off"
            autoCapitalize="characters"
            maxLength={12}
            value={code}
            error={codeError ?? undefined}
            onChange={(e) => setCode(e.target.value)}
          />
          <Button
            type="submit"
            className="mt-7"
            loading={preview.isPending}
            icon={<KeyRound className="size-4" />}
          >
            {t('teachers.check')}
          </Button>
        </form>
      </section>

      <section aria-labelledby="perm-title">
        <h2 id="perm-title" className="mb-3 text-lg font-bold">
          {t('teachers.connected')}
        </h2>
        {permissions.isPending && <CardListSkeleton count={2} />}
        {permissions.isError && (
          <ErrorState error={permissions.error} onRetry={() => permissions.refetch()} />
        )}
        {permissions.isSuccess && permissions.data.length === 0 && (
          <EmptyState title={t('teachers.noneTitle')} description={t('teachers.none')} />
        )}
        <ul className="space-y-3">
          {permissions.data?.map((p) => (
            <li key={p.id}>
              <Card className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">
                      {t('teachers.permissionLine', {
                        teacher: p.teacher_name,
                        child: childName(p.child_id),
                      })}
                    </p>
                    <p className="text-sm text-ink-soft">
                      {[p.school_name, p.classrooms.map((c) => c.name).join(', ')]
                        .filter(Boolean)
                        .join(' · ')}
                      {' · '}
                      {t('teachers.since', { date: formatDate(p.granted_at) })}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    className="text-danger"
                    icon={<UserX className="size-4" />}
                    onClick={() => {
                      revoke.reset();
                      setRevoking(p);
                    }}
                  >
                    {t('teachers.revoke')}
                  </Button>
                </div>
                <div className="grid gap-3 md:grid-cols-3">
                  {(['can_view_progress', 'can_view_details', 'can_assign'] as const).map((key) => (
                    <Switch
                      key={key}
                      label={t(
                        `scope.${key === 'can_view_progress' ? 'progress' : key === 'can_view_details' ? 'details' : 'assign'}`,
                      )}
                      checked={(overrides[p.id] ?? p)[key]}
                      disabled={p.id in overrides}
                      onChange={(e) => {
                        const current = overrides[p.id] ?? p;
                        const scopes: Scopes = {
                          can_view_progress: current.can_view_progress,
                          can_view_details: current.can_view_details,
                          can_assign: current.can_assign,
                          [key]: e.target.checked,
                        };
                        setOverrides((o) => ({ ...o, [p.id]: scopes }));
                        update.mutate({ id: p.id, scopes });
                      }}
                    />
                  ))}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <ConnectDialog
        key={pending ? (pending.kind === 'code' ? pending.code : pending.invitation.id) : 'none'}
        open={pending !== null}
        preview={pending ? (pending.kind === 'code' ? pending.preview : pending.invitation) : null}
        onClose={() => setPending(null)}
        onConfirm={async (input) => {
          if (!pending) return;
          if (pending.kind === 'code') await parentApi.confirmJoin(pending.code, input);
          else await parentApi.acceptInvitation(pending.invitation.id, input);
          setPending(null);
          setCode('');
          void refresh();
          toast({ message: t('teachers.connectedToast'), tone: 'success' });
        }}
      />
      <ConfirmDialog
        open={revoking !== null}
        danger
        title={t('teachers.revokeTitle', { teacher: revoking?.teacher_name })}
        confirmLabel={t('teachers.revoke')}
        loading={revoke.isPending}
        error={revoke.error ? toApiError(revoke.error).message : null}
        onClose={() => setRevoking(null)}
        onConfirm={() => revoking && revoke.mutate(revoking)}
      >
        {t('teachers.revokeBody')}
      </ConfirmDialog>
    </>
  );
}
