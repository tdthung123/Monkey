import { useQuery } from '@tanstack/react-query';
import { School } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Badge, Card, CardListSkeleton, EmptyState, ErrorState, PageHeader } from '@/design-system';
import { teacherApi } from '@/services/api/endpoints';
import { teacherProfileQuery } from '@/services/api/queries';

/** S-60 (frame): profile and classrooms. Classroom management screens are Sprint 6. */
export function TeacherHomePage() {
  const { t } = useTranslation();
  const profile = useQuery(teacherProfileQuery);
  const classrooms = useQuery({
    queryKey: ['teacher', 'classrooms'],
    queryFn: teacherApi.classrooms,
  });

  return (
    <>
      <PageHeader
        title={t('teacher.title')}
        description={
          profile.data
            ? [profile.data.school_name, profile.data.province].filter(Boolean).join(' · ')
            : undefined
        }
      />
      <h2 className="mb-3 text-lg font-bold">{t('teacher.classrooms')}</h2>
      {classrooms.isPending && <CardListSkeleton className="sm:grid-cols-2" />}
      {classrooms.isError && (
        <ErrorState error={classrooms.error} onRetry={() => classrooms.refetch()} />
      )}
      {classrooms.isSuccess && classrooms.data.length === 0 && (
        <EmptyState
          icon={<School className="size-7" />}
          title={t('teacher.noClassroomsTitle')}
          description={t('teacher.noClassroomsDescription')}
        />
      )}
      {classrooms.isSuccess && classrooms.data.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2">
          {classrooms.data.map((room) => (
            <li key={room.id}>
              <Card className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-lg font-bold">{room.name}</p>
                  <Badge tone={room.status === 'active' ? 'success' : 'neutral'}>
                    {t(`teacher.classroomStatus.${room.status}`, { defaultValue: room.status })}
                  </Badge>
                </div>
                <p className="text-sm text-ink-soft">
                  {[
                    room.school_year,
                    room.age_group ? t('ageGroup.label', { group: room.age_group }) : null,
                    t('teacher.members', { count: room.active_members }),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
