import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { z } from 'zod';

import { Alert, Button, ButtonLink, PasswordField } from '@/design-system';
import { applyServerErrors } from '@/lib/forms';
import { AuthCard } from '@/layouts/AuthLayout';
import { authApi } from '@/services/api/endpoints';

import { MIN_PASSWORD } from '@/lib/password';

/** S-15: /dat-lai-mat-khau?uid=…&token=… from the reset email. */
export function ResetPasswordPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const uid = params.get('uid') ?? '';
  const token = params.get('token') ?? '';
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const schema = z
    .object({
      new_password: z
        .string()
        .min(MIN_PASSWORD, t('form.passwordMin', { count: MIN_PASSWORD }))
        .max(128),
      confirm: z.string(),
    })
    .refine((v) => v.new_password === v.confirm, {
      path: ['confirm'],
      message: t('form.passwordMismatch'),
    });
  type Values = z.infer<typeof schema>;
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async ({ new_password }) => {
    setFormError(null);
    try {
      await authApi.resetPassword(uid, token, new_password);
      setDone(true);
    } catch (error) {
      setFormError(applyServerErrors(error, setError, ['new_password']));
    }
  });

  if (!uid || !token) {
    return (
      <AuthCard title={t('reset.title')}>
        <div className="space-y-4">
          <Alert tone="danger">{t('reset.invalidLink')}</Alert>
          <ButtonLink to="/quen-mat-khau" variant="secondary" className="w-full">
            {t('reset.requestNew')}
          </ButtonLink>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t('reset.title')} description={done ? undefined : t('reset.description')}>
      {done ? (
        <div className="space-y-4">
          <Alert tone="success">{t('reset.done')}</Alert>
          <ButtonLink to="/dang-nhap" className="w-full">
            {t('nav.login')}
          </ButtonLink>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          {formError && (
            <Alert tone="danger">
              {formError}{' '}
              <Link to="/quen-mat-khau" className="font-semibold underline">
                {t('reset.requestNew')}
              </Link>
            </Alert>
          )}
          <PasswordField
            label={t('form.newPassword')}
            autoComplete="new-password"
            hint={t('form.passwordHint', { count: MIN_PASSWORD })}
            error={errors.new_password?.message}
            {...register('new_password')}
          />
          <PasswordField
            label={t('form.confirmPassword')}
            autoComplete="new-password"
            error={errors.confirm?.message}
            {...register('confirm')}
          />
          <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
            {t('reset.submit')}
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
