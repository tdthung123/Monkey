import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Trans, useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { z } from 'zod';

import {
  Alert,
  Button,
  Checkbox,
  ErrorState,
  PasswordField,
  Skeleton,
  TextField,
} from '@/design-system';
import { applyServerErrors } from '@/lib/forms';
import { AuthCard } from '@/layouts/AuthLayout';
import { authApi } from '@/services/api/endpoints';
import { policiesQuery } from '@/services/api/queries';
import type { Locale } from '@/services/api/types';

import { MIN_PASSWORD } from '@/lib/password';

function useSignupSchema(role: 'parent' | 'teacher') {
  const { t } = useTranslation();
  return z.object({
    full_name: z.string().trim().min(2, t('form.fullNameRequired')).max(100),
    email: z.email(t('form.emailInvalid')),
    phone:
      role === 'parent'
        ? z
            .string()
            .trim()
            .refine((v) => v === '' || /^\+?[0-9 ]{8,20}$/.test(v), t('form.phoneInvalid'))
        : z.string().optional(),
    school_name:
      role === 'teacher'
        ? z.string().trim().min(2, t('form.schoolRequired')).max(150)
        : z.string().optional(),
    province: z.string().trim().max(60).optional(),
    password: z
      .string()
      .min(MIN_PASSWORD, t('form.passwordMin', { count: MIN_PASSWORD }))
      .max(128),
    // Not pre-ticked (doc 11 S-11): the user must tick both themselves.
    accept_terms: z.boolean().refine((v) => v, t('form.acceptTermsRequired')),
    accept_privacy_policy: z.boolean().refine((v) => v, t('form.acceptPrivacyRequired')),
  });
}

type Values = z.infer<ReturnType<typeof useSignupSchema>>;
const FIELDS = [
  'full_name',
  'email',
  'phone',
  'school_name',
  'province',
  'password',
  'accept_terms',
  'accept_privacy_policy',
] as const;

/** S-11 (parent) and S-12 (teacher: + school, province). */
function RegisterPage({ role }: { role: 'parent' | 'teacher' }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const policies = useQuery(policiesQuery);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useSignupSchema(role);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { accept_terms: false, accept_privacy_policy: false, phone: '', province: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    if (!policies.data) return;
    setFormError(null);
    const common = {
      email: values.email,
      password: values.password,
      full_name: values.full_name,
      locale: (i18n.resolvedLanguage === 'en' ? 'en' : 'vi') as Locale,
      accept_terms: values.accept_terms,
      accept_privacy_policy: values.accept_privacy_policy,
      terms_version: policies.data.terms.version,
      privacy_policy_version: policies.data.privacy_policy.version,
    };
    try {
      if (role === 'parent') {
        await authApi.registerParent({ ...common, phone: values.phone?.trim() || undefined });
      } else {
        await authApi.registerTeacher({
          ...common,
          school_name: values.school_name ?? '',
          province: values.province ?? '',
        });
      }
      // The email stays in router state, not in the URL.
      navigate('/kiem-tra-email', { replace: true, state: { email: values.email } });
    } catch (error) {
      const message = applyServerErrors(error, setError, FIELDS, {
        terms_version: 'accept_terms',
        privacy_policy_version: 'accept_privacy_policy',
      });
      setFormError(message);
      // A new policy version was published meanwhile: reload the versions.
      policies.refetch();
    }
  });

  const title = role === 'parent' ? t('register.parentTitle') : t('register.teacherTitle');
  const description =
    role === 'parent' ? t('register.parentDescription') : t('register.teacherDescription');

  return (
    <AuthCard title={title} description={description}>
      {policies.isPending && <Skeleton className="h-96" />}
      {policies.isError && <ErrorState error={policies.error} onRetry={() => policies.refetch()} />}
      {policies.isSuccess && (
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          {formError && <Alert tone="danger">{formError}</Alert>}
          <TextField
            label={t('form.fullName')}
            autoComplete="name"
            error={errors.full_name?.message}
            {...register('full_name')}
          />
          <TextField
            label={t('form.email')}
            type="email"
            autoComplete="email"
            inputMode="email"
            error={errors.email?.message}
            {...register('email')}
          />
          {role === 'parent' && (
            <TextField
              label={t('form.phoneOptional')}
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              error={errors.phone?.message}
              {...register('phone')}
            />
          )}
          {role === 'teacher' && (
            <>
              <TextField
                label={t('form.school')}
                autoComplete="organization"
                error={errors.school_name?.message}
                {...register('school_name')}
              />
              <TextField
                label={t('form.provinceOptional')}
                autoComplete="address-level1"
                error={errors.province?.message}
                {...register('province')}
              />
            </>
          )}
          <PasswordField
            label={t('form.password')}
            autoComplete="new-password"
            hint={t('form.passwordHint', { count: MIN_PASSWORD })}
            error={errors.password?.message}
            {...register('password')}
          />
          <div className="space-y-3 pt-1">
            <Checkbox
              label={
                <Trans
                  i18nKey="register.acceptTerms"
                  values={{ version: policies.data.terms.version }}
                  components={{
                    link: (
                      <Link
                        to="/dieu-khoan"
                        target="_blank"
                        rel="noopener"
                        className="font-semibold text-brand underline"
                      />
                    ),
                  }}
                />
              }
              error={errors.accept_terms?.message}
              {...register('accept_terms')}
            />
            <Checkbox
              label={
                <Trans
                  i18nKey="register.acceptPrivacy"
                  values={{ version: policies.data.privacy_policy.version }}
                  components={{
                    link: (
                      <Link
                        to="/chinh-sach-quyen-rieng-tu"
                        target="_blank"
                        rel="noopener"
                        className="font-semibold text-brand underline"
                      />
                    ),
                  }}
                />
              }
              error={errors.accept_privacy_policy?.message}
              {...register('accept_privacy_policy')}
            />
          </div>
          {role === 'teacher' && <Alert tone="info">{t('register.teacherReviewNote')}</Alert>}
          <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
            {t('register.submit')}
          </Button>
          <p className="text-center text-sm text-ink-soft">
            {t('register.haveAccount')}{' '}
            <Link to="/dang-nhap" className="font-semibold text-brand hover:underline">
              {t('nav.login')}
            </Link>
          </p>
        </form>
      )}
    </AuthCard>
  );
}

export function RegisterParentPage() {
  return <RegisterPage role="parent" />;
}

export function RegisterTeacherPage() {
  return <RegisterPage role="teacher" />;
}
