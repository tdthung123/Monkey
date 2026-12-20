import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LogOut, MonitorSmartphone } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  ErrorState,
  PageHeader,
  PasswordField,
  SelectField,
  Skeleton,
  TextField,
  useToast,
} from '@/design-system';
import { useAuth, useCurrentUser } from '@/features/auth/auth-context';
import { PinForm } from '@/features/parent/PinForm';
import { setLanguage } from '@/i18n';
import { formatDateTime } from '@/lib/format';
import { applyServerErrors } from '@/lib/forms';
import { accountApi } from '@/services/api/endpoints';
import { toApiError } from '@/services/api/errors';
import type { Locale } from '@/services/api/types';

import { MIN_PASSWORD } from '@/lib/password';

/** S-31: profile, password, parent PIN, signed-in devices, language. Shared by all roles. */
export function AccountSettingsPage() {
  const { t } = useTranslation();
  const user = useCurrentUser();
  return (
    <>
      <PageHeader title={t('settings.title')} />
      <div className="max-w-3xl space-y-6">
        <Card>
          <h2 className="mb-4 text-lg font-bold">{t('settings.profile')}</h2>
          <ProfileForm />
        </Card>
        <Card>
          <h2 className="mb-4 text-lg font-bold">{t('settings.password')}</h2>
          <PasswordForm />
        </Card>
        {user.role === 'parent' && (
          <Card>
            <h2 className="mb-1 text-lg font-bold">{t('settings.pin')}</h2>
            <p className="mb-4 text-ink-soft">
              {user.has_parent_pin ? t('settings.pinSet') : t('settings.pinNotSet')}
            </p>
            <PinForm
              submitLabel={user.has_parent_pin ? t('settings.changePin') : t('settings.setPin')}
            />
          </Card>
        )}
        <Card>
          <h2 className="mb-4 text-lg font-bold">{t('settings.sessions')}</h2>
          <Sessions />
        </Card>
      </div>
    </>
  );
}

function ProfileForm() {
  const { t } = useTranslation();
  const user = useCurrentUser();
  const { setUser } = useAuth();
  const toast = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const schema = z.object({
    full_name: z.string().trim().min(1, t('form.required')).max(150),
    phone: z.string().trim().max(20),
    locale: z.enum(['vi', 'en']),
  });
  type Values = z.infer<typeof schema>;
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, isDirty },
    reset,
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { full_name: user.full_name, phone: user.phone ?? '', locale: user.locale },
  });
  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const saved = await accountApi.update({ ...values, phone: values.phone || null });
      setUser(saved);
      setLanguage(saved.locale as Locale);
      reset({ full_name: saved.full_name, phone: saved.phone ?? '', locale: saved.locale });
      toast({ message: t('common.saved'), tone: 'success' });
    } catch (error) {
      setFormError(applyServerErrors(error, setError, ['full_name', 'phone', 'locale']));
    }
  });
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {formError && <Alert tone="danger">{formError}</Alert>}
      <TextField label={t('form.email')} value={user.email} disabled readOnly />
      <TextField
        label={t('form.fullName')}
        autoComplete="name"
        error={errors.full_name?.message}
        {...register('full_name')}
      />
      <TextField
        label={t('settings.phone')}
        type="tel"
        autoComplete="tel"
        error={errors.phone?.message}
        {...register('phone')}
      />
      <SelectField
        label={t('settings.language')}
        options={[
          { value: 'vi', label: t('language.vi') },
          { value: 'en', label: t('language.en') },
        ]}
        {...register('locale')}
      />
      <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
        {t('common.save')}
      </Button>
    </form>
  );
}

function PasswordForm() {
  const { t } = useTranslation();
  const toast = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const schema = z
    .object({
      old_password: z.string().min(1, t('form.required')),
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
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });
  const onSubmit = handleSubmit(async ({ old_password, new_password }) => {
    setFormError(null);
    try {
      await accountApi.changePassword(old_password, new_password);
      reset();
      toast({ message: t('settings.passwordChanged'), tone: 'success' });
    } catch (error) {
      setFormError(applyServerErrors(error, setError, ['old_password', 'new_password']));
    }
  });
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {formError && <Alert tone="danger">{formError}</Alert>}
      <PasswordField
        label={t('settings.currentPassword')}
        autoComplete="current-password"
        error={errors.old_password?.message}
        {...register('old_password')}
      />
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
      <Button type="submit" loading={isSubmitting}>
        {t('settings.changePassword')}
      </Button>
    </form>
  );
}

function Sessions() {
  const { t } = useTranslation();
  const toast = useToast();
  const { logout } = useAuth();
  const queryClient = useQueryClient();
  const [confirmAll, setConfirmAll] = useState(false);
  const sessions = useQuery({ queryKey: ['me', 'sessions'], queryFn: accountApi.sessions });
  const revoke = useMutation({
    mutationFn: accountApi.revokeSession,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['me', 'sessions'] });
      toast({ message: t('settings.sessionRevoked'), tone: 'success' });
    },
    onError: (error) => toast({ message: toApiError(error).message, tone: 'danger' }),
  });
  const all = useMutation({
    mutationFn: accountApi.logoutAll,
    onSuccess: async () => {
      setConfirmAll(false);
      await logout();
    },
  });
  if (sessions.isPending) return <Skeleton className="h-24" />;
  if (sessions.isError)
    return <ErrorState error={sessions.error} onRetry={() => sessions.refetch()} />;
  return (
    <div className="space-y-4">
      <ul className="divide-y divide-line rounded-adult border border-line">
        {sessions.data.results.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-3 p-3">
            <MonitorSmartphone className="size-5 shrink-0 text-ink-soft" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold" title={s.user_agent}>
                {describeAgent(s.user_agent, t('settings.unknownDevice'))}
              </p>
              <p className="text-xs text-ink-soft">
                {t('settings.lastUsed', { date: formatDateTime(s.last_used_at ?? s.created_at) })}
              </p>
            </div>
            {s.is_current ? (
              <Badge tone="success">{t('settings.thisDevice')}</Badge>
            ) : (
              <Button
                variant="ghost"
                loading={revoke.isPending && revoke.variables === s.id}
                onClick={() => revoke.mutate(s.id)}
              >
                {t('settings.signOutDevice')}
              </Button>
            )}
          </li>
        ))}
      </ul>
      <Button
        variant="secondary"
        icon={<LogOut className="size-4" />}
        onClick={() => setConfirmAll(true)}
      >
        {t('settings.logoutAll')}
      </Button>
      <ConfirmDialog
        open={confirmAll}
        title={t('settings.logoutAllTitle')}
        confirmLabel={t('settings.logoutAll')}
        loading={all.isPending}
        error={all.error ? toApiError(all.error).message : null}
        onClose={() => setConfirmAll(false)}
        onConfirm={() => all.mutate()}
      >
        {t('settings.logoutAllBody')}
      </ConfirmDialog>
    </div>
  );
}

/** Short device name from a user agent, for people (no fingerprinting). */
function describeAgent(agent: string, fallback: string): string {
  if (!agent) return fallback;
  const os = /iPad/.test(agent)
    ? 'iPad'
    : /iPhone/.test(agent)
      ? 'iPhone'
      : /Android/.test(agent)
        ? 'Android'
        : /Mac OS X/.test(agent)
          ? 'macOS'
          : /Windows/.test(agent)
            ? 'Windows'
            : /Linux/.test(agent)
              ? 'Linux'
              : '';
  const browser = /Edg\//.test(agent)
    ? 'Edge'
    : /Firefox\//.test(agent)
      ? 'Firefox'
      : /Chrome\//.test(agent)
        ? 'Chrome'
        : /Safari\//.test(agent)
          ? 'Safari'
          : '';
  return [browser, os].filter(Boolean).join(' · ') || fallback;
}
