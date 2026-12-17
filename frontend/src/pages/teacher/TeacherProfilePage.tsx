import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { z } from 'zod';

import {
  Alert,
  Badge,
  Button,
  Card,
  ErrorState,
  FullPageSpinner,
  PageHeader,
  TextField,
  useToast,
} from '@/design-system';
import { applyServerErrors } from '@/lib/forms';
import { formatDate } from '@/lib/format';
import { teacherApi } from '@/services/api/endpoints';
import { teacherProfileQuery } from '@/services/api/queries';
import type { TeacherProfile } from '@/services/api/types';

/** S-61: school and province. Changing the school sends the account back to verification. */
export function TeacherProfilePage() {
  const { t } = useTranslation();
  const profile = useQuery(teacherProfileQuery);
  if (profile.isPending) return <FullPageSpinner />;
  if (profile.isError)
    return <ErrorState error={profile.error} onRetry={() => profile.refetch()} />;
  return (
    <>
      <PageHeader title={t('teacherProfile.title')} description={t('teacherProfile.description')} />
      <ProfileForm profile={profile.data} />
    </>
  );
}

function ProfileForm({ profile }: { profile: TeacherProfile }) {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const schema = z.object({
    school_name: z.string().trim().min(2, t('form.required')).max(150),
    province: z.string().trim().max(60),
  });
  type Values = z.infer<typeof schema>;
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { school_name: profile.school_name, province: profile.province },
  });
  const school = useWatch({ control, name: 'school_name' });
  const schoolChanged = (school ?? '').trim() !== profile.school_name;

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const saved = await teacherApi.updateProfile(values);
      queryClient.setQueryData(teacherProfileQuery.queryKey, saved);
      if (saved.verification_status !== 'verified') {
        navigate('/giao-vien/cho-xac-minh', { replace: true });
        return;
      }
      toast({ message: t('common.saved'), tone: 'success' });
    } catch (error) {
      setFormError(applyServerErrors(error, setError, ['school_name', 'province']));
    }
  });

  return (
    <Card className="max-w-xl">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <dl className="grid gap-2 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-6">
          <dt className="text-ink-soft">{t('teacherProfile.name')}</dt>
          <dd className="font-semibold">{profile.full_name}</dd>
          <dt className="text-ink-soft">{t('teacherProfile.email')}</dt>
          <dd className="font-semibold">{profile.email}</dd>
          <dt className="text-ink-soft">{t('teacherProfile.status')}</dt>
          <dd>
            <Badge tone="success">{t('teacherProfile.verified')}</Badge>
            {profile.verified_at && (
              <span className="ml-2 text-ink-soft">{formatDate(profile.verified_at)}</span>
            )}
          </dd>
        </dl>
        <p className="text-sm text-ink-soft">{t('teacherProfile.nameHint')}</p>
        {formError && <Alert tone="danger">{formError}</Alert>}
        <TextField
          label={t('teacherProfile.school')}
          maxLength={150}
          error={errors.school_name?.message}
          {...register('school_name')}
        />
        {schoolChanged && <Alert tone="warning">{t('teacherProfile.reverify')}</Alert>}
        <TextField
          label={t('teacherProfile.province')}
          maxLength={60}
          error={errors.province?.message}
          {...register('province')}
        />
        <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
          {t('common.save')}
        </Button>
      </form>
    </Card>
  );
}
