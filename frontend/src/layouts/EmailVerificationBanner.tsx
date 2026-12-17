import { useMutation } from '@tanstack/react-query';
import { MailWarning } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Button, useToast } from '@/design-system';
import { useCurrentUser } from '@/features/auth/auth-context';
import { authApi } from '@/services/api/endpoints';
import { toApiError } from '@/services/api/errors';

/** Shown while the signed-in account has not confirmed its email (FR-AUTH-02). */
export function EmailVerificationBanner() {
  const { t } = useTranslation();
  const user = useCurrentUser();
  const toast = useToast();
  const resend = useMutation({
    mutationFn: () => authApi.resendVerification(user.email),
    onSuccess: () => toast({ tone: 'success', message: t('verify.resent') }),
    onError: (error) => toast({ tone: 'danger', message: toApiError(error).message }),
  });
  if (user.is_email_verified) return null;
  return (
    <div role="status" className="border-b border-warning/20 bg-warning-50">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p className="flex items-start gap-2 text-ink">
          <MailWarning className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
          <span>{t('verify.banner', { email: user.email })}</span>
        </p>
        <Button
          variant="secondary"
          onClick={() => resend.mutate()}
          loading={resend.isPending}
          disabled={resend.isSuccess}
        >
          {resend.isSuccess ? t('verify.resentShort') : t('verify.resend')}
        </Button>
      </div>
    </div>
  );
}
