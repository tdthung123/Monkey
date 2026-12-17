import { useMutation } from '@tanstack/react-query';
import { MailCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';

import { Alert, Button } from '@/design-system';
import { AuthCard } from '@/layouts/AuthLayout';
import { authApi } from '@/services/api/endpoints';
import { toApiError } from '@/services/api/errors';

/** S-13 (first half): after signup, ask the user to open the verification email. */
export function CheckEmailPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const email = (location.state as { email?: string } | null)?.email ?? null;
  const resend = useMutation({
    mutationFn: (address: string) => authApi.resendVerification(address),
  });

  return (
    <AuthCard title={t('checkEmail.title')}>
      <div className="space-y-4">
        <div className="flex size-14 items-center justify-center rounded-full bg-mint-50 text-success">
          <MailCheck className="size-7" aria-hidden />
        </div>
        <p>{email ? t('checkEmail.bodyWithEmail', { email }) : t('checkEmail.body')}</p>
        <p className="text-sm text-ink-soft">{t('checkEmail.spamHint')}</p>
        {resend.isSuccess && <Alert tone="success">{t('verify.resent')}</Alert>}
        {resend.isError && <Alert tone="danger">{toApiError(resend.error).message}</Alert>}
        <div className="flex flex-wrap gap-3">
          {email && (
            <Button
              variant="secondary"
              onClick={() => resend.mutate(email)}
              loading={resend.isPending}
              disabled={resend.isSuccess}
            >
              {t('verify.resend')}
            </Button>
          )}
          <Link
            to="/dang-nhap"
            className="inline-flex min-h-11 items-center px-2 font-semibold text-brand hover:underline"
          >
            {t('checkEmail.toLogin')}
          </Link>
        </div>
      </div>
    </AuthCard>
  );
}
