import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, KeyRound, Mail, Printer, RefreshCw, XCircle } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  CardListSkeleton,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Switch,
  TextAreaField,
  TextField,
  useToast,
} from '@/design-system';
import { formatDate } from '@/lib/format';
import { toApiError } from '@/services/api/errors';
import { teacherApi } from '@/services/api/endpoints';
import type { Classroom, ClassroomInvitation } from '@/services/api/types';

import { parseEmails } from './teacher-utils';

const MAX_EMAILS = 30;

const STATUS_TONE = {
  pending: 'info',
  accepted: 'success',
  rejected: 'neutral',
  cancelled: 'neutral',
  expired: 'warning',
} as const;

/** S-64 (join code + email invitations) and S-65 (sent invitations). */
export function InviteTab({ classroom }: { classroom: Classroom }) {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const archived = classroom.status !== 'active';
  const [emails, setEmails] = useState('');
  const [childHint, setChildHint] = useState('');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [cancelling, setCancelling] = useState<ClassroomInvitation | null>(null);
  const invitationsKey = ['teacher', 'invitations', classroom.id];
  const invitations = useQuery({
    queryKey: invitationsKey,
    queryFn: () => teacherApi.invitations(classroom.id),
  });
  const setClassroom = (saved: Classroom) => {
    queryClient.setQueryData(['teacher', 'classroom', classroom.id], saved);
    void queryClient.invalidateQueries({ queryKey: ['teacher', 'classrooms'] });
  };
  const rotate = useMutation({
    mutationFn: () => teacherApi.rotateJoinCode(classroom.id),
    onSuccess: (saved) => {
      setClassroom(saved);
      setConfirmRotate(false);
      toast({ message: t('invite.rotated'), tone: 'success' });
    },
  });
  // Set synchronously on change so the controlled switch never snaps back while saving.
  const [codeEnabled, setCodeEnabled] = useState<boolean | null>(null);
  const toggle = useMutation({
    mutationFn: (enabled: boolean) => teacherApi.rotateJoinCode(classroom.id, enabled),
    onSettled: () => setCodeEnabled(null),
    onSuccess: (saved) => {
      setClassroom(saved);
      toast({
        message: saved.join_code_enabled ? t('invite.codeOn') : t('invite.codeOff'),
        tone: 'success',
      });
    },
    onError: (error) => toast({ message: toApiError(error).message, tone: 'danger' }),
  });
  const cancel = useMutation({
    mutationFn: (invitation: ClassroomInvitation) => teacherApi.cancelInvitation(invitation.id),
    onSuccess: () => {
      setCancelling(null);
      void queryClient.invalidateQueries({ queryKey: invitationsKey });
      toast({ message: t('invite.cancelled'), tone: 'success' });
    },
  });

  const onInvite = async (event: FormEvent) => {
    event.preventDefault();
    setInviteError(null);
    const { valid, invalid } = parseEmails(emails);
    if (invalid.length > 0) {
      setInviteError(t('invite.invalidEmails', { emails: invalid.join(', ') }));
      return;
    }
    if (valid.length === 0) {
      setInviteError(t('invite.noEmails'));
      return;
    }
    if (valid.length > MAX_EMAILS) {
      setInviteError(t('invite.tooMany', { max: MAX_EMAILS }));
      return;
    }
    setSending(true);
    const failed: string[] = [];
    let firstError = '';
    // One request per email so a single bad address does not block the others.
    for (const email of valid) {
      try {
        await teacherApi.invite(classroom.id, {
          parent_email: email,
          child_hint: childHint.trim() || undefined,
        });
      } catch (error) {
        failed.push(email);
        firstError ||= toApiError(error).message;
      }
    }
    setSending(false);
    void queryClient.invalidateQueries({ queryKey: invitationsKey });
    const sent = valid.length - failed.length;
    if (sent > 0) toast({ message: t('invite.sent', { count: sent }), tone: 'success' });
    if (failed.length > 0) {
      setEmails(failed.join('\n'));
      setInviteError(t('invite.someFailed', { emails: failed.join(', '), reason: firstError }));
    } else {
      setEmails('');
      setChildHint('');
    }
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(classroom.join_code);
      toast({ message: t('invite.copied'), tone: 'success' });
    } catch {
      toast({ message: t('invite.copyFailed'), tone: 'danger' });
    }
  };

  return (
    <div className="space-y-6">
      {archived && <Alert tone="warning">{t('invite.archived')}</Alert>}
      <Card className="space-y-4">
        <div className="flex items-start gap-3">
          <KeyRound className="mt-1 size-5 shrink-0 text-brand" aria-hidden />
          <div>
            <h2 className="text-lg font-bold">{t('invite.codeTitle')}</h2>
            <p className="text-ink-soft">{t('invite.codeHelp')}</p>
          </div>
        </div>
        <p
          className="rounded-adult bg-mist px-4 py-3 text-center font-mono text-3xl font-bold tracking-[0.3em]"
          aria-label={t('invite.codeAria', { code: classroom.join_code.split('').join(' ') })}
        >
          {classroom.join_code_enabled ? classroom.join_code : '— — — —'}
        </p>
        {!archived && (
          <>
            <Switch
              label={t('invite.codeEnabled')}
              description={t('invite.codeEnabledHint')}
              checked={codeEnabled ?? classroom.join_code_enabled}
              disabled={codeEnabled !== null}
              onChange={(e) => {
                setCodeEnabled(e.target.checked);
                toggle.mutate(e.target.checked);
              }}
            />
            <div className="flex flex-wrap gap-2">
              {classroom.join_code_enabled && (
                <>
                  <Button variant="secondary" icon={<Copy className="size-4" />} onClick={copyCode}>
                    {t('invite.copy')}
                  </Button>
                  <ButtonLink
                    variant="secondary"
                    to={`/giao-vien/lop/${classroom.id}/in-ma-lop`}
                    icon={<Printer className="size-4" />}
                  >
                    {t('invite.print')}
                  </ButtonLink>
                </>
              )}
              <Button
                variant="ghost"
                icon={<RefreshCw className="size-4" />}
                onClick={() => {
                  rotate.reset();
                  setConfirmRotate(true);
                }}
              >
                {t('invite.rotate')}
              </Button>
            </div>
          </>
        )}
      </Card>

      {!archived && (
        <Card>
          <form className="space-y-4" onSubmit={onInvite} noValidate>
            <div className="flex items-start gap-3">
              <Mail className="mt-1 size-5 shrink-0 text-brand" aria-hidden />
              <div>
                <h2 className="text-lg font-bold">{t('invite.emailTitle')}</h2>
                <p className="text-ink-soft">{t('invite.emailHelp')}</p>
              </div>
            </div>
            {inviteError && <Alert tone="danger">{inviteError}</Alert>}
            <TextAreaField
              label={t('invite.emails')}
              hint={t('invite.emailsHint', { max: MAX_EMAILS })}
              rows={3}
              value={emails}
              onChange={(e) => setEmails(e.target.value)}
            />
            <TextField
              label={t('invite.childHint')}
              hint={t('invite.childHintHelp')}
              maxLength={30}
              value={childHint}
              onChange={(e) => setChildHint(e.target.value)}
            />
            <Button type="submit" loading={sending} icon={<Mail className="size-4" />}>
              {t('invite.send')}
            </Button>
          </form>
        </Card>
      )}

      <section aria-labelledby="sent-invitations" className="space-y-3">
        <h2 id="sent-invitations" className="text-lg font-bold">
          {t('invite.sentTitle')}
        </h2>
        {invitations.isPending && <CardListSkeleton />}
        {invitations.isError && (
          <ErrorState error={invitations.error} onRetry={() => invitations.refetch()} />
        )}
        {invitations.isSuccess && invitations.data.length === 0 && (
          <EmptyState title={t('invite.noneTitle')} description={t('invite.none')} />
        )}
        {invitations.isSuccess && invitations.data.length > 0 && (
          <ul className="divide-y divide-line rounded-adult border border-line bg-white">
            {invitations.data.map((inv) => (
              <li key={inv.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{inv.parent_email}</p>
                  <p className="text-sm text-ink-soft">
                    {[
                      inv.child_hint && t('invite.forChild', { name: inv.child_hint }),
                      t('invite.sentOn', { date: formatDate(inv.created_at) }),
                      inv.status === 'pending' &&
                        t('invite.expires', { date: formatDate(inv.expires_at) }),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <span className="self-start sm:self-auto">
                  <Badge tone={STATUS_TONE[inv.status]}>{t(`invite.status.${inv.status}`)}</Badge>
                </span>
                {inv.status === 'pending' && (
                  <Button
                    variant="ghost"
                    className="text-danger"
                    icon={<XCircle className="size-4" />}
                    onClick={() => {
                      cancel.reset();
                      setCancelling(inv);
                    }}
                  >
                    {t('invite.cancel')}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={confirmRotate}
        title={t('invite.rotateTitle')}
        confirmLabel={t('invite.rotate')}
        loading={rotate.isPending}
        error={rotate.error ? toApiError(rotate.error).message : null}
        onConfirm={() => rotate.mutate()}
        onClose={() => setConfirmRotate(false)}
      >
        <p>{t('invite.rotateBody')}</p>
      </ConfirmDialog>
      <ConfirmDialog
        open={cancelling !== null}
        title={t('invite.cancelTitle')}
        confirmLabel={t('invite.cancel')}
        danger
        loading={cancel.isPending}
        error={cancel.error ? toApiError(cancel.error).message : null}
        onConfirm={() => cancelling && cancel.mutate(cancelling)}
        onClose={() => setCancelling(null)}
      >
        <p>{t('invite.cancelBody', { email: cancelling?.parent_email ?? '' })}</p>
      </ConfirmDialog>
    </div>
  );
}
