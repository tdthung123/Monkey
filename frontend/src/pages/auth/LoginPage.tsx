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

/** S-10 */
export function LoginPage() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [formError, setFormError] = useState<string | null>(null);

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
      const user = await login(values.email, values.password);
      const next = safeNextPath(params.get('next'));
      navigate(next ?? HOME_BY_ROLE[user.role], { replace: true });
    } catch (error) {
      setFormError(applyServerErrors(error, setError, ['email', 'password']));
    }
  });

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
