import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { Alert, Button, Modal, SelectField, TextField, useToast } from '@/design-system';
import { applyServerErrors } from '@/lib/forms';
import { teacherApi } from '@/services/api/endpoints';
import type { AgeGroup, Classroom } from '@/services/api/types';

import { currentSchoolYear } from './teacher-utils';

/** Create (no `classroom`) or edit a classroom (S-62). */
export function ClassroomFormDialog({
  open,
  classroom,
  onClose,
  onSaved,
}: {
  open: boolean;
  classroom?: Classroom;
  onClose: () => void;
  onSaved?: (classroom: Classroom) => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const schema = z.object({
    name: z.string().trim().min(1, t('form.required')).max(80, t('classForm.nameMax')),
    school_year: z
      .string()
      .trim()
      .refine((v) => v === '' || /^\d{4}-\d{4}$/.test(v), t('classForm.yearFormat')),
    age_group: z.enum(['', '3-4', '4-5', '5-6']),
  });
  type Values = z.infer<typeof schema>;
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: classroom?.name ?? '',
      school_year: classroom?.school_year ?? currentSchoolYear(),
      age_group: (classroom?.age_group || '') as Values['age_group'],
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const input = { ...values, age_group: values.age_group as AgeGroup | '' };
    try {
      const saved = classroom
        ? await teacherApi.updateClassroom(classroom.id, input)
        : await teacherApi.createClassroom(input);
      await queryClient.invalidateQueries({ queryKey: ['teacher', 'classrooms'] });
      queryClient.setQueryData(['teacher', 'classroom', saved.id], saved);
      toast({
        message: classroom ? t('common.saved') : t('classForm.created'),
        tone: 'success',
      });
      onSaved?.(saved);
      onClose();
    } catch (error) {
      setFormError(applyServerErrors(error, setError, ['name', 'school_year', 'age_group']));
    }
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={classroom ? t('classForm.editTitle') : t('classForm.newTitle')}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {formError && <Alert tone="danger">{formError}</Alert>}
        <TextField
          label={t('classForm.name')}
          placeholder={t('classForm.namePlaceholder')}
          maxLength={80}
          error={errors.name?.message}
          {...register('name')}
        />
        <TextField
          label={t('classForm.schoolYear')}
          hint={t('classForm.schoolYearHint')}
          inputMode="numeric"
          error={errors.school_year?.message}
          {...register('school_year')}
        />
        <SelectField
          label={t('classForm.ageGroup')}
          placeholder={t('classForm.mixedAges')}
          options={(['3-4', '4-5', '5-6'] as const).map((g) => ({
            value: g,
            label: t('ageGroup.label', { group: g }),
          }))}
          error={errors.age_group?.message}
          {...register('age_group')}
        />
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {classroom ? t('common.save') : t('classForm.create')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
