import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { Alert, Button, Checkbox, SelectField, Switch, TextField } from '@/design-system';
import { cn } from '@/lib/cn';
import { applyServerErrors } from '@/lib/forms';
import { Avatar } from '@/lib/visuals';
import { parentApi, publicApi } from '@/services/api/endpoints';
import type { AgeGroup, ChildInput, ChildProfile } from '@/services/api/types';

const LIMITS = ['', '10', '15', '20', '30', '45', '60'];
const AGE_GROUPS: AgeGroup[] = ['3-4', '4-5', '5-6'];

/** S-23: create or edit a child profile. Only the nickname is personal; no full name. */
export function ChildForm({
  child,
  submitLabel,
  onSaved,
}: {
  child?: ChildProfile;
  submitLabel: string;
  onSaved: (child: ChildProfile) => void;
}) {
  const { t } = useTranslation();
  const [formError, setFormError] = useState<string | null>(null);
  const avatars = useQuery({ queryKey: ['parent', 'avatars'], queryFn: parentApi.avatars });
  const categories = useQuery({
    queryKey: ['public', 'categories'],
    queryFn: publicApi.categories,
  });

  const schema = z
    .object({
      display_name: z.string().trim().min(1, t('form.required')).max(30),
      age_mode: z.enum(['birth', 'group']),
      birth_month: z.string(),
      age_group: z.string(),
      avatar_key: z.string().min(1, t('childForm.pickAvatar')),
      daily_minutes_limit: z.string(),
      allow_adjacent_age: z.boolean(),
      goals: z.array(z.string()).max(6),
    })
    .superRefine((v, ctx) => {
      if (v.age_mode === 'birth' && !v.birth_month)
        ctx.addIssue({ code: 'custom', path: ['birth_month'], message: t('form.required') });
      if (v.age_mode === 'group' && !v.age_group)
        ctx.addIssue({ code: 'custom', path: ['age_group'], message: t('form.required') });
    });
  type Values = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      display_name: child?.display_name ?? '',
      age_mode: child && !child.birth_month && child.age_group ? 'group' : 'birth',
      birth_month: child?.birth_month?.slice(0, 7) ?? '',
      age_group: child?.age_group ?? '',
      avatar_key: child?.avatar_key ?? '',
      daily_minutes_limit: child?.daily_minutes_limit ? String(child.daily_minutes_limit) : '',
      allow_adjacent_age: child?.allow_adjacent_age ?? false,
      goals: child?.goals ?? [],
    },
  });
  const ageMode = useWatch({ control, name: 'age_mode' });

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null);
    const payload: ChildInput = {
      display_name: v.display_name.trim(),
      birth_month: v.age_mode === 'birth' ? `${v.birth_month}-01` : null,
      age_group: v.age_mode === 'group' ? (v.age_group as AgeGroup) : null,
      avatar_key: v.avatar_key,
      daily_minutes_limit: v.daily_minutes_limit ? Number(v.daily_minutes_limit) : null,
      allow_adjacent_age: v.allow_adjacent_age,
    };
    try {
      let saved: ChildProfile;
      if (child) {
        saved = await parentApi.updateChild(child.id, payload);
        const goalsChanged = [...v.goals].sort().join() !== [...(child.goals ?? [])].sort().join();
        if (goalsChanged) saved = await parentApi.setGoals(child.id, v.goals);
      } else {
        saved = await parentApi.createChild({ ...payload, goal_category_codes: v.goals });
      }
      onSaved(saved);
    } catch (error) {
      setFormError(
        applyServerErrors(
          error,
          setError,
          ['display_name', 'birth_month', 'age_group', 'avatar_key', 'daily_minutes_limit'],
          { goal_category_codes: 'goals', category_codes: 'goals' },
        ),
      );
    }
  });

  const thisMonth = new Date().toISOString().slice(0, 7);

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {formError && <Alert tone="danger">{formError}</Alert>}
      <TextField
        label={t('childForm.nickname')}
        hint={t('childForm.nicknameHint')}
        maxLength={30}
        autoComplete="off"
        error={errors.display_name?.message}
        {...register('display_name')}
      />

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">{t('childForm.age')}</legend>
        <div className="flex flex-wrap gap-4">
          <label className="flex min-h-11 items-center gap-2">
            <input
              type="radio"
              value="birth"
              className="size-5 accent-brand"
              {...register('age_mode')}
            />
            {t('childForm.byBirthMonth')}
          </label>
          <label className="flex min-h-11 items-center gap-2">
            <input
              type="radio"
              value="group"
              className="size-5 accent-brand"
              {...register('age_mode')}
            />
            {t('childForm.byAgeGroup')}
          </label>
        </div>
        {ageMode === 'birth' ? (
          <TextField
            type="month"
            label={t('childForm.birthMonth')}
            hint={t('childForm.birthMonthHint')}
            max={thisMonth}
            error={errors.birth_month?.message}
            {...register('birth_month')}
          />
        ) : (
          <SelectField
            label={t('childForm.ageGroup')}
            placeholder={t('childForm.choose')}
            options={AGE_GROUPS.map((g) => ({
              value: g,
              label: t('ageGroup.label', { group: g }),
            }))}
            error={errors.age_group?.message}
            {...register('age_group')}
          />
        )}
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">{t('childForm.avatar')}</legend>
        <Controller
          control={control}
          name="avatar_key"
          render={({ field }) => (
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6" role="radiogroup">
              {(avatars.data ?? []).map((avatar) => (
                <label
                  key={avatar.key}
                  className={cn(
                    'flex cursor-pointer flex-col items-center gap-1 rounded-adult border-2 p-2 text-xs',
                    field.value === avatar.key ? 'border-brand bg-brand-50' : 'border-line',
                  )}
                >
                  <input
                    type="radio"
                    name={field.name}
                    value={avatar.key}
                    checked={field.value === avatar.key}
                    onChange={() => field.onChange(avatar.key)}
                    className="sr-only"
                  />
                  <Avatar avatarKey={avatar.key} className="text-3xl" />
                  {avatar.label}
                </label>
              ))}
            </div>
          )}
        />
        {errors.avatar_key && (
          <p className="mt-1 text-sm text-danger">{errors.avatar_key.message}</p>
        )}
      </fieldset>

      <fieldset>
        <legend className="mb-1 text-sm font-semibold">{t('childForm.goals')}</legend>
        <p className="mb-2 text-sm text-ink-soft">{t('childForm.goalsHint')}</p>
        <Controller
          control={control}
          name="goals"
          render={({ field }) => (
            <div className="grid gap-x-4 sm:grid-cols-2">
              {(categories.data ?? []).map((category) => (
                <Checkbox
                  key={category.code}
                  className="py-2"
                  label={category.name}
                  checked={field.value.includes(category.code)}
                  onChange={(event) =>
                    field.onChange(
                      event.target.checked
                        ? [...field.value, category.code]
                        : field.value.filter((code) => code !== category.code),
                    )
                  }
                />
              ))}
            </div>
          )}
        />
      </fieldset>

      <SelectField
        label={t('childForm.dailyLimit')}
        hint={t('childForm.dailyLimitHint')}
        options={LIMITS.map((value) => ({
          value,
          label: value ? t('childForm.minutes', { count: Number(value) }) : t('childForm.noLimit'),
        }))}
        error={errors.daily_minutes_limit?.message}
        {...register('daily_minutes_limit')}
      />

      <Switch
        label={t('childForm.adjacentAge')}
        description={t('childForm.adjacentAgeHint')}
        {...register('allow_adjacent_age')}
      />

      <Button type="submit" size="lg" loading={isSubmitting}>
        {submitLabel}
      </Button>
    </form>
  );
}
