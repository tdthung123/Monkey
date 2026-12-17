import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { z } from 'zod';

import { Alert, Button, TextField } from '@/design-system';
import { applyServerErrors } from '@/lib/forms';
import { AuthCard } from '@/layouts/AuthLayout';
import { authApi } from '@/services/api/endpoints';

/** S-14: the backend answers the same whether or not the email exists (FR-AUTH-07). */
export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = z.object({ email: z.email(t('form.emailInvalid')) });
  type Values = z.infer<typeof schema>;
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async ({ email }) => {
    setFormError(null);
    try {
      await authApi.forgotPassword(email);
      setSent(true);
    } catch (error) {
      setFormError(applyServerErrors(error, setError, ['email']));
    }
  });

  return (
    <AuthCard title={t('forgot.title')} description={sent ? undefined : t('forgot.description')}>
      {sent ? (
        <div className="space-y-4">
          <Alert tone="success">{t('forgot.sent')}</Alert>
          <Link
            to="/dang-nhap"
            className="inline-flex min-h-11 items-center font-semibold text-brand hover:underline"
          >
            {t('checkEmail.toLogin')}
          </Link>
        </div>
      ) : (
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
          <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
            {t('forgot.submit')}
          </Button>
          <p className="text-center text-sm">
            <Link to="/dang-nhap" className="font-semibold text-brand hover:underline">
              {t('checkEmail.toLogin')}
            </Link>
          </p>
        </form>
      )}
    </AuthCard>
  );
}
