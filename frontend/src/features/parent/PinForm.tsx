import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { Alert, Button, PasswordField } from '@/design-system';
import { useAuth } from '@/features/auth/auth-context';
import { applyServerErrors } from '@/lib/forms';
import { accountApi } from '@/services/api/endpoints';

/** Set or change the parent PIN (4–6 digits); the account password confirms it. */
export function PinForm({ onSaved, submitLabel }: { onSaved?: () => void; submitLabel: string }) {
  const { t } = useTranslation();
  const { setUser } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const schema = z
    .object({
      pin: z.string().regex(/^\d{4,6}$/, t('pin.format')),
      confirm: z.string(),
      password: z.string().min(1, t('form.required')),
    })
    .refine((v) => v.pin === v.confirm, { path: ['confirm'], message: t('pin.mismatch') });
  type Values = z.infer<typeof schema>;
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async ({ pin, password }) => {
    setFormError(null);
    setSaved(false);
    try {
      await accountApi.setPin(password, pin);
      setUser(await accountApi.me());
      reset();
      setSaved(true);
      onSaved?.();
    } catch (error) {
      setFormError(applyServerErrors(error, setError, ['pin', 'password']));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-md space-y-4">
      {formError && <Alert tone="danger">{formError}</Alert>}
      {saved && <Alert tone="success">{t('pin.saved')}</Alert>}
      <PasswordField
        label={t('pin.new')}
        inputMode="numeric"
        autoComplete="off"
        maxLength={6}
        hint={t('pin.hint')}
        error={errors.pin?.message}
        {...register('pin')}
      />
      <PasswordField
        label={t('pin.confirm')}
        inputMode="numeric"
        autoComplete="off"
        maxLength={6}
        error={errors.confirm?.message}
        {...register('confirm')}
      />
      <PasswordField
        label={t('pin.password')}
        autoComplete="current-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <Button type="submit" loading={isSubmitting}>
        {submitLabel}
      </Button>
    </form>
  );
}
