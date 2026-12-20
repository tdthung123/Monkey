import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Download, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Alert,
  Badge,
  Button,
  Card,
  ErrorState,
  Modal,
  PageHeader,
  PasswordField,
  Skeleton,
  TextField,
  useToast,
} from '@/design-system';
import { useAuth, useCurrentUser } from '@/features/auth/auth-context';
import { mfaApi } from '@/services/api/endpoints';
import { toApiError } from '@/services/api/errors';
import type { MfaSetup } from '@/services/api/types';

const statusKey = ['me', 'mfa'] as const;

/** Admin two-factor authentication (FR-AUTH-13): set up, recovery codes, turn off. */
export function AdminSecurityPage() {
  const { t } = useTranslation();
  const user = useCurrentUser();
  const status = useQuery({ queryKey: statusKey, queryFn: mfaApi.status });
  const mustEnroll = Boolean(user.mfa?.required && !user.mfa.enabled);

  return (
    <div className="space-y-6">
      <PageHeader title={t('mfa.title')} description={t('mfa.description')} />
      {mustEnroll && <Alert tone="warning">{t('mfa.requiredNotice')}</Alert>}
      {status.isPending ? (
        <Skeleton className="h-40" />
      ) : status.isError ? (
        <ErrorState error={status.error} onRetry={() => status.refetch()} />
      ) : status.data.enabled ? (
        <EnabledCard left={status.data.recovery_codes_left} required={status.data.required} />
      ) : (
        <SetupCard />
      )}
    </div>
  );
}

function SetupCard() {
  const { t } = useTranslation();
  const user = useCurrentUser();
  const { setUser } = useAuth();
  const queryClient = useQueryClient();
  const [password, setPassword] = useState('');
  const [setup, setSetup] = useState<MfaSetup | null>(null);
  const [code, setCode] = useState('');
  const [codes, setCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const start = useMutation({
    mutationFn: () => mfaApi.setup(password),
    onSuccess: (data) => {
      setSetup(data);
      setError(null);
    },
    onError: (e) => setError(toApiError(e).fieldErrors().password ?? toApiError(e).message),
  });
  const confirm = useMutation({
    mutationFn: () => mfaApi.confirm(code.trim()),
    onSuccess: (data) => {
      setCodes(data.recovery_codes);
      setError(null);
    },
    onError: (e) => setError(toApiError(e).fieldErrors().code ?? toApiError(e).message),
  });

  const done = () => {
    setUser({ ...user, mfa: { enabled: true, required: user.mfa?.required ?? false } });
    void queryClient.invalidateQueries({ queryKey: statusKey });
  };

  if (codes) return <RecoveryCodes codes={codes} onDone={done} />;

  return (
    <Card className="space-y-5 p-5">
      <div className="flex items-center gap-2">
        <Badge tone="neutral">{t('mfa.off')}</Badge>
      </div>
      {!setup ? (
        <form
          className="max-w-md space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!password) return setError(t('form.required'));
            start.mutate();
          }}
        >
          <p>{t('mfa.step0')}</p>
          <PasswordField
            label={t('mfa.password')}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={error ?? undefined}
          />
          <Button type="submit" loading={start.isPending}>
            {t('mfa.start')}
          </Button>
        </form>
      ) : (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!code.trim()) return setError(t('form.required'));
            confirm.mutate();
          }}
        >
          <ol className="list-decimal space-y-2 pl-5">
            <li>{t('mfa.step1')}</li>
            <li>{t('mfa.step2')}</li>
            <li>{t('mfa.step3')}</li>
          </ol>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <img
              src={setup.qr_data_uri}
              alt={t('mfa.qrAlt')}
              className="size-48 shrink-0 rounded-adult border border-line bg-white p-2"
            />
            <div className="min-w-0 space-y-2">
              <p className="text-sm text-ink-soft">{t('mfa.manualKey')}</p>
              <code className="block rounded-adult bg-mist px-3 py-2 font-mono text-sm break-all">
                {setup.secret.replace(/(.{4})/g, '$1 ').trim()}
              </code>
            </div>
          </div>
          <div className="max-w-xs">
            <TextField
              label={t('mfa.codeLabel')}
              autoComplete="one-time-code"
              inputMode="numeric"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              error={error ?? undefined}
            />
          </div>
          <Button type="submit" loading={confirm.isPending}>
            {t('mfa.enable')}
          </Button>
        </form>
      )}
    </Card>
  );
}

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const text = codes.join('\n');
  const download = () => {
    const url = URL.createObjectURL(new Blob([`${text}\n`], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ai-kids-ma-khoi-phuc.txt';
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <Card className="space-y-4 p-5">
      <Alert tone="success">{t('mfa.enabledNow')}</Alert>
      <p className="font-semibold">{t('mfa.codesTitle')}</p>
      <p className="text-ink-soft">{t('mfa.codesHint')}</p>
      <ul className="grid max-w-md grid-cols-2 gap-2 font-mono" aria-label={t('mfa.codesTitle')}>
        {codes.map((c) => (
          <li key={c} className="rounded-adult bg-mist px-3 py-1.5 text-center">
            {c}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          onClick={() =>
            navigator.clipboard
              .writeText(text)
              .then(() => toast({ tone: 'success', message: t('mfa.copied') }))
          }
        >
          <Copy className="size-4" aria-hidden /> {t('mfa.copy')}
        </Button>
        <Button variant="secondary" onClick={download}>
          <Download className="size-4" aria-hidden /> {t('mfa.download')}
        </Button>
        <Button onClick={onDone}>{t('mfa.savedCodes')}</Button>
      </div>
    </Card>
  );
}

function EnabledCard({ left, required }: { left: number; required: boolean }) {
  const { t } = useTranslation();
  const user = useCurrentUser();
  const { setUser } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [dialog, setDialog] = useState<'codes' | 'off' | null>(null);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);

  const close = () => {
    setDialog(null);
    setPassword('');
    setCode('');
    setError(null);
  };
  const failed = (e: unknown) => {
    const apiError = toApiError(e);
    const fields = apiError.fieldErrors();
    setError(fields.password ?? fields.code ?? apiError.message);
  };
  const regenerate = useMutation({
    mutationFn: () => mfaApi.regenerate(password, code.trim()),
    onSuccess: (data) => {
      close();
      setCodes(data.recovery_codes);
    },
    onError: failed,
  });
  const disable = useMutation({
    mutationFn: () => mfaApi.disable(password, code.trim()),
    onSuccess: () => {
      close();
      setUser({ ...user, mfa: { enabled: false, required } });
      toast({ tone: 'success', message: t('mfa.disabled') });
      void queryClient.invalidateQueries({ queryKey: statusKey });
    },
    onError: failed,
  });

  if (codes) {
    return (
      <RecoveryCodes
        codes={codes}
        onDone={() => {
          setCodes(null);
          void queryClient.invalidateQueries({ queryKey: statusKey });
        }}
      />
    );
  }

  const action = dialog === 'codes' ? regenerate : disable;
  return (
    <Card className="space-y-4 p-5">
      <div className="flex items-center gap-2">
        <ShieldCheck className="size-5 text-success" aria-hidden />
        <Badge tone="success">{t('mfa.on')}</Badge>
      </div>
      <p>{t('mfa.codesLeft', { count: left })}</p>
      {left <= 2 && <Alert tone="warning">{t('mfa.fewCodes')}</Alert>}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => setDialog('codes')}>
          {t('mfa.regenerate')}
        </Button>
        {!required && (
          <Button variant="danger" onClick={() => setDialog('off')}>
            {t('mfa.turnOff')}
          </Button>
        )}
      </div>
      {required && <p className="text-sm text-ink-soft">{t('mfa.cannotTurnOff')}</p>}
      <Modal
        open={dialog !== null}
        onClose={close}
        title={dialog === 'codes' ? t('mfa.regenerate') : t('mfa.turnOff')}
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              {t('common.cancel')}
            </Button>
            <Button
              variant={dialog === 'off' ? 'danger' : 'primary'}
              loading={action.isPending}
              onClick={() => {
                if (!password || !code.trim()) return setError(t('form.required'));
                action.mutate();
              }}
            >
              {dialog === 'codes' ? t('mfa.regenerate') : t('mfa.turnOff')}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {error && <Alert tone="danger">{error}</Alert>}
          <PasswordField
            label={t('mfa.password')}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <TextField
            label={t('mfa.codeLabel')}
            hint={t('mfa.codeHint')}
            autoComplete="one-time-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </div>
      </Modal>
    </Card>
  );
}
