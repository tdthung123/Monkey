import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileDown, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  ErrorState,
  PageHeader,
  PasswordField,
  Skeleton,
  Switch,
  useToast,
} from '@/design-system';
import { useAuth } from '@/features/auth/auth-context';
import { consentsQuery } from '@/features/parent/onboarding';
import { formatDate, formatDateTime, saveBlob } from '@/lib/format';
import { accountApi } from '@/services/api/endpoints';
import { toApiError } from '@/services/api/errors';
import { childrenQuery, policiesQuery } from '@/services/api/queries';
import type { Consent, ConsentType, DataRequest } from '@/services/api/types';

const OPTIONAL: ConsentType[] = ['marketing_email'];

/** S-32: consents (with AI analysis per child), data export, account deletion. */
export function PrivacyDataPage() {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader title={t('privacy.title')} description={t('privacy.description')} />
      <div className="max-w-3xl space-y-6">
        <ConsentsCard />
        <DataRequestsCard />
      </div>
    </>
  );
}

function useConsentActions() {
  const toast = useToast();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const policies = useQuery(policiesQuery);
  const done = async () => {
    await queryClient.invalidateQueries({ queryKey: consentsQuery.queryKey });
    toast({ message: t('common.saved'), tone: 'success' });
  };
  const fail = (error: unknown) => toast({ message: toApiError(error).message, tone: 'danger' });
  const grant = useMutation({
    mutationFn: ({ type, childId }: { type: ConsentType; childId?: string }) =>
      accountApi.grantConsent(type, policies.data!.privacy_policy.version, childId),
    onSuccess: done,
    onError: fail,
  });
  const withdraw = useMutation({
    mutationFn: (consent: Consent) => accountApi.withdrawConsent(consent.id),
    onSuccess: done,
    onError: fail,
  });
  return { grant, withdraw, ready: policies.isSuccess };
}

function ConsentsCard() {
  const { t } = useTranslation();
  const consents = useQuery(consentsQuery);
  const children = useQuery(childrenQuery);
  const { grant, withdraw, ready } = useConsentActions();
  const [confirm, setConfirm] = useState<Consent | null>(null);
  // Switches move at once; the server's answer (refetched) replaces this.
  const [optimistic, setOptimistic] = useState<Record<string, boolean>>({});
  const busy = grant.isPending || withdraw.isPending || !ready;

  if (consents.isPending) return <Skeleton className="h-48" />;
  if (consents.isError)
    return <ErrorState error={consents.error} onRetry={() => consents.refetch()} />;

  const active = consents.data.filter((c) => c.status === 'granted');
  const find = (type: ConsentType, childId: string | null = null) =>
    active.find((c) => c.consent_type === type && (c.child_id ?? null) === childId);
  const childData = find('child_data_processing');

  const keyOf = (type: ConsentType, childId?: string) => `${type}:${childId ?? ''}`;
  const isOn = (type: ConsentType, childId?: string) =>
    optimistic[keyOf(type, childId)] ?? Boolean(find(type, childId ?? null));
  const toggle =
    (type: ConsentType, childId?: string) => (event: React.ChangeEvent<HTMLInputElement>) => {
      const key = keyOf(type, childId);
      const existing = find(type, childId ?? null);
      const settle = {
        onSettled: () =>
          setOptimistic((o) => Object.fromEntries(Object.entries(o).filter(([k]) => k !== key))),
      };
      setOptimistic((o) => ({ ...o, [key]: event.target.checked }));
      if (event.target.checked) grant.mutate({ type, childId }, settle);
      else if (existing) withdraw.mutate(existing, settle);
    };

  return (
    <Card className="space-y-5">
      <h2 className="text-lg font-bold">{t('privacy.consents')}</h2>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-semibold">{t('privacy.childData')}</p>
            <p className="text-sm text-ink-soft">{t('privacy.childDataHint')}</p>
          </div>
          {childData ? (
            <Button
              variant="ghost"
              className="text-danger"
              disabled={busy}
              onClick={() => setConfirm(childData)}
            >
              {t('privacy.withdraw')}
            </Button>
          ) : (
            <Button disabled={busy} onClick={() => grant.mutate({ type: 'child_data_processing' })}>
              {t('privacy.agree')}
            </Button>
          )}
        </div>
        {childData && (
          <Badge tone="success">
            {t('privacy.since', { date: formatDate(childData.granted_at) })}
          </Badge>
        )}
      </div>

      <div className="space-y-3 border-t border-line pt-4">
        <p className="font-semibold">{t('privacy.ai')}</p>
        <p className="text-sm text-ink-soft">{t('privacy.aiHint')}</p>
        {(children.data ?? []).map((child) => (
          <Switch
            key={child.id}
            label={child.display_name}
            checked={isOn('ai_analysis', child.id)}
            disabled={busy}
            onChange={toggle('ai_analysis', child.id)}
          />
        ))}
      </div>

      <div className="space-y-3 border-t border-line pt-4">
        {OPTIONAL.map((type) => (
          <Switch
            key={type}
            label={t(`privacy.type.${type}`)}
            description={t(`privacy.typeHint.${type}`)}
            checked={isOn(type)}
            disabled={busy}
            onChange={toggle(type)}
          />
        ))}
        <p className="text-sm text-ink-soft">{t('privacy.teacherNote')}</p>
      </div>

      <ConfirmDialog
        open={confirm !== null}
        danger
        title={t('privacy.withdrawTitle')}
        confirmLabel={t('privacy.withdraw')}
        loading={withdraw.isPending}
        onClose={() => setConfirm(null)}
        onConfirm={() => confirm && withdraw.mutate(confirm, { onSuccess: () => setConfirm(null) })}
      >
        {t('privacy.withdrawChildDataBody')}
      </ConfirmDialog>
    </Card>
  );
}

const STATUS_TONE: Record<
  DataRequest['status'],
  'neutral' | 'info' | 'success' | 'warning' | 'danger'
> = {
  pending: 'info',
  processing: 'info',
  completed: 'success',
  cancelled: 'neutral',
  failed: 'danger',
};

function DataRequestsCard() {
  const { t } = useTranslation();
  const toast = useToast();
  const { logout } = useAuth();
  const queryClient = useQueryClient();
  const requests = useQuery({
    queryKey: ['me', 'data-requests'],
    queryFn: accountApi.dataRequests,
  });
  const [mode, setMode] = useState<'export' | 'delete' | null>(null);
  const [password, setPassword] = useState('');
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['me', 'data-requests'] });

  const exportReq = useMutation({
    mutationFn: () => accountApi.requestExport(password),
    onSuccess: () => {
      setMode(null);
      setPassword('');
      void refresh();
      toast({ message: t('privacy.exportRequested'), tone: 'success' });
    },
  });
  const deleteReq = useMutation({
    mutationFn: () => accountApi.deleteAccount(password),
    onSuccess: async () => {
      setMode(null);
      await logout();
    },
  });
  const cancel = useMutation({
    mutationFn: (id: string) => accountApi.cancelDataRequest(id),
    onSuccess: refresh,
    onError: (error) => toast({ message: toApiError(error).message, tone: 'danger' }),
  });
  const download = useMutation({
    mutationFn: async (r: DataRequest) => {
      const blob = await accountApi.downloadExport(r.id);
      // ZIP (JSON + CSV tables); exports made before Sprint 10 are plain JSON.
      const extension = blob.type === 'application/json' ? 'json' : 'zip';
      saveBlob(blob, `aikids-du-lieu-${r.created_at.slice(0, 10)}.${extension}`);
    },
    onError: (error) => toast({ message: toApiError(error).message, tone: 'danger' }),
  });
  const mutation = mode === 'delete' ? deleteReq : exportReq;

  return (
    <Card className="space-y-4">
      <h2 className="text-lg font-bold">{t('privacy.dataTitle')}</h2>
      <p className="text-ink-soft">{t('privacy.dataHint')}</p>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          icon={<FileDown className="size-4" />}
          onClick={() => {
            exportReq.reset();
            setPassword('');
            setMode('export');
          }}
        >
          {t('privacy.export')}
        </Button>
        <Button
          variant="danger"
          icon={<Trash2 className="size-4" />}
          onClick={() => {
            deleteReq.reset();
            setPassword('');
            setMode('delete');
          }}
        >
          {t('privacy.deleteAccount')}
        </Button>
      </div>

      {requests.isPending && <Skeleton className="h-16" />}
      {requests.isError && <ErrorState error={requests.error} onRetry={() => requests.refetch()} />}
      {requests.isSuccess && requests.data.results.length > 0 && (
        <ul className="divide-y divide-line rounded-adult border border-line">
          {requests.data.results.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {r.request_type === 'export'
                    ? t('privacy.exportRequest')
                    : t('privacy.deleteRequest')}
                </p>
                <p className="text-xs text-ink-soft">
                  {formatDateTime(r.created_at)}
                  {r.request_type === 'delete' &&
                    r.due_at &&
                    r.status === 'pending' &&
                    ` · ${t('privacy.deleteDue', { date: formatDate(r.due_at) })}`}
                  {r.result_expires_at &&
                    r.download_available &&
                    ` · ${t('privacy.availableUntil', { date: formatDate(r.result_expires_at) })}`}
                </p>
              </div>
              <Badge tone={STATUS_TONE[r.status]}>{t(`privacy.status.${r.status}`)}</Badge>
              {r.download_available && (
                <Button
                  variant="secondary"
                  icon={<Download className="size-4" />}
                  loading={download.isPending && download.variables?.id === r.id}
                  onClick={() => download.mutate(r)}
                >
                  {t('privacy.download')}
                </Button>
              )}
              {r.status === 'pending' && (
                <Button
                  variant="ghost"
                  loading={cancel.isPending && cancel.variables === r.id}
                  onClick={() => cancel.mutate(r.id)}
                >
                  {t('common.cancel')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={mode !== null}
        danger={mode === 'delete'}
        title={mode === 'delete' ? t('privacy.deleteTitle') : t('privacy.exportTitle')}
        confirmLabel={mode === 'delete' ? t('privacy.deleteAccount') : t('privacy.export')}
        loading={mutation.isPending}
        error={mutation.error ? toApiError(mutation.error).message : null}
        onClose={() => setMode(null)}
        onConfirm={() => password && mutation.mutate()}
      >
        <div className="space-y-3">
          <p>{mode === 'delete' ? t('privacy.deleteBody') : t('privacy.exportBody')}</p>
          {mode === 'delete' && <Alert tone="warning">{t('privacy.deleteWarning')}</Alert>}
          <PasswordField
            label={t('pin.password')}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
      </ConfirmDialog>
    </Card>
  );
}
