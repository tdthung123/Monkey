import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, XCircle } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { Alert, ButtonLink, Spinner } from '@/design-system';
import { HOME_BY_ROLE, useAuth } from '@/features/auth/auth-context';
import { AuthCard } from '@/layouts/AuthLayout';
import { accountApi, authApi } from '@/services/api/endpoints';
import { toApiError } from '@/services/api/errors';

/** S-13 (second half): /xac-minh-email?token=… from the verification email. */
export function VerifyEmailPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { state, setUser } = useAuth();
  const verify = useMutation({
    mutationFn: (value: string) => authApi.verifyEmail(value),
    onSuccess: async () => {
      // Already signed in in this browser: refresh the banner state.
      if (state.status === 'authenticated') setUser(await accountApi.me());
    },
  });
  const started = useRef(false);

  useEffect(() => {
    // One-time token: send it once even under StrictMode's double effects.
    if (token && !started.current) {
      started.current = true;
      verify.mutate(token);
    }
  }, [token, verify]);

  const next =
    state.status === 'authenticated'
      ? { to: HOME_BY_ROLE[state.user.role], label: t('nav.goToApp') }
      : { to: '/dang-nhap', label: t('nav.login') };

  return (
    <AuthCard title={t('verify.title')}>
      {!token && <Alert tone="danger">{t('verify.missingToken')}</Alert>}
      {token && (verify.isPending || verify.isIdle) && (
        <div className="flex items-center gap-3 text-ink-soft">
          <Spinner /> {t('verify.checking')}
        </div>
      )}
      {verify.isSuccess && (
        <div className="space-y-4">
          <p className="flex items-center gap-2 font-semibold text-success">
            <CheckCircle2 className="size-6" aria-hidden /> {t('verify.success')}
          </p>
          <ButtonLink to={next.to} className="w-full">
            {next.label}
          </ButtonLink>
        </div>
      )}
      {verify.isError && (
        <div className="space-y-4">
          <p className="flex items-start gap-2 font-semibold text-danger">
            <XCircle className="mt-0.5 size-6 shrink-0" aria-hidden />
            {toApiError(verify.error).fieldErrors().token ?? toApiError(verify.error).message}
          </p>
          <p className="text-sm text-ink-soft">{t('verify.failedHint')}</p>
          <ButtonLink to={next.to} variant="secondary" className="w-full">
            {next.label}
          </ButtonLink>
        </div>
      )}
    </AuthCard>
  );
}
