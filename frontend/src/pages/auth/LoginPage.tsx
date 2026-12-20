import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';

import { Alert, Button, PasswordField, TextField } from '@/design-system';
import { HOME_BY_ROLE, safeNextPath, useAuth } from '@/features/auth/auth-context';
import { applyServerErrors } from '@/lib/forms';
import { AuthCard } from '@/layouts/AuthLayout';
import { toApiError } from '@/services/api/errors';
import type { User } from '@/services/api/types';

/** S-10 */
export function LoginPage() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [formError, setFormError] = useState<string | null>(null);
  const [mfaToken, setMfaToken] = useState<string | null>(null);

  const finish = (user: User) => {
    const next = safeNextPath(params.get('next'));
    navigate(next ?? HOME_BY_ROLE[user.role], { replace: true });
  };

  const schema = z.object({
    email: z.email(t('form.emailInvalid')),
    password: z.string().min(1, t('form.required')),
  });
  type Values = z.infer<typeof schema>;
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = await login(values.email, values.password);
      if ('mfaToken' in result) setMfaToken(result.mfaToken);
      else finish(result);
    } catch (error) {
      setFormError(applyServerErrors(error, setError, ['email', 'password']));
    }
  });

  if (mfaToken) {
    return (
      <MfaStep
        token={mfaToken}
        onDone={finish}
        onRestart={() => {
          setMfaToken(null);
          setFormError(t('mfa.loginExpired'));
        }}
      />
    );
  }

  return (
    <AuthCard title={t('login.title')} description={t('login.description')}>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {formError && <Alert tone="danger">{formError}</Alert>}
        <TextField
          label={t('form.email')}
          type="email"
          autoComplete="email"
          inputMode="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <PasswordField
          label={t('form.password')}
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <div className="flex justify-end">
          <Link
            to="/quen-mat-khau"
            className="py-2 text-sm font-semibold text-brand hover:underline"
          >
            {t('login.forgot')}
          </Link>
        </div>
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          {t('login.submit')}
        </Button>
      </form>
      <div className="mt-6 space-y-1 text-center text-sm text-ink-soft">
        <p>
          {t('login.noAccount')}{' '}
          <Link to="/dang-ky" className="font-semibold text-brand hover:underline">
            {t('login.registerParent')}
          </Link>
        </p>
        <p>
          <Link to="/dang-ky-giao-vien" className="font-semibold text-brand hover:underline">
            {t('login.registerTeacher')}
          </Link>
        </p>
      </div>
    </AuthCard>
  );
}

/** Second step for admins with two-factor authentication (FR-AUTH-13). */
function MfaStep({
  token,
  onDone,
  onRestart,
}: {
  token: string;
  onDone: (user: User) => void;
  onRestart: () => void;
}) {
  const { t } = useTranslation();
  const { loginMfa } = useAuth();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!code.trim()) return setError(t('form.required'));
    setBusy(true);
    setError(null);
    try {
      onDone(await loginMfa(token, code.trim()));
    } catch (e) {
      const apiError = toApiError(e);
      if (apiError.status === 401) return onRestart();
      setError(apiError.fieldErrors().code ?? apiError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard title={t('mfa.loginTitle')} description={t('mfa.loginDescription')}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <TextField
          label={t('mfa.codeLabel')}
          hint={t('mfa.codeHint')}
          autoComplete="one-time-code"
          inputMode="text"
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value)}
          error={error ?? undefined}
        />
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          {t('mfa.verify')}
        </Button>
      </form>
    </AuthCard>
  );
}
