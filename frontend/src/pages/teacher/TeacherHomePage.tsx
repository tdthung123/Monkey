import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Plus, School } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import {
  Badge,
  Button,
  Card,
  CardListSkeleton,
  EmptyState,
  ErrorState,
  PageHeader,
} from '@/design-system';
import { ClassroomFormDialog } from '@/features/teacher/ClassroomFormDialog';
import { teacherApi } from '@/services/api/endpoints';
import { teacherProfileQuery } from '@/services/api/queries';
import type { Classroom } from '@/services/api/types';

/** S-60: the teacher's classes, with a way to create one (S-62). */
export function TeacherHomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const profile = useQuery(teacherProfileQuery);
  const classrooms = useQuery({
    queryKey: ['teacher', 'classrooms'],
    queryFn: teacherApi.classrooms,
  });
  const active = classrooms.data?.filter((c) => c.status === 'active') ?? [];
  const archived = classrooms.data?.filter((c) => c.status !== 'active') ?? [];
  const children = active.reduce((sum, c) => sum + c.active_members, 0);

  return (
    <>
      <PageHeader
        title={t('teacher.title')}
        description={
          profile.data
            ? [profile.data.school_name, profile.data.province].filter(Boolean).join(' · ')
            : undefined
        }
        actions={
          <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
            {t('classForm.newTitle')}
          </Button>
        }
      />
      {classrooms.isSuccess && active.length > 0 && (
        <p className="mb-4 text-ink-soft">
          {t('teacher.summary', { classes: active.length, children })}
        </p>
      )}
      <h2 className="mb-3 text-lg font-bold">{t('teacher.classrooms')}</h2>
      {classrooms.isPending && <CardListSkeleton className="sm:grid-cols-2" />}
      {classrooms.isError && (
        <ErrorState error={classrooms.error} onRetry={() => classrooms.refetch()} />
      )}
      {classrooms.isSuccess && active.length === 0 && (
        <EmptyState
          icon={<School className="size-7" />}
          title={t('teacher.noClassroomsTitle')}
          description={t('teacher.noClassroomsDescription')}
          action={
            <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
              {t('classForm.newTitle')}
            </Button>
          }
        />
      )}
      {active.length > 0 && <ClassroomGrid rooms={active} />}
      {archived.length > 0 && (
        <div className="mt-8">
          <Button variant="ghost" onClick={() => setShowArchived((v) => !v)}>
            {showArchived
              ? t('teacher.hideArchived')
              : t('teacher.showArchived', { count: archived.length })}
          </Button>
          {showArchived && (
            <div className="mt-3">
              <ClassroomGrid rooms={archived} />
            </div>
          )}
        </div>
      )}
      {creating && (
        <ClassroomFormDialog
          open
          onClose={() => setCreating(false)}
          onSaved={(room) => navigate(`/giao-vien/lop/${room.id}?tab=invite`)}
        />
      )}
    </>
  );
}

function ClassroomGrid({ rooms }: { rooms: Classroom[] }) {
  const { t } = useTranslation();
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {rooms.map((room) => (
        <li key={room.id}>
          <Link
            to={`/giao-vien/lop/${room.id}`}
            className="block h-full rounded-adult focus-visible:ring-3 focus-visible:ring-brand/30"
          >
            <Card className="h-full space-y-2 transition-shadow hover:shadow-md">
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
              <p className="flex items-center gap-1 font-semibold text-brand">
                {t('teacher.open')}
                <ChevronRight className="size-4" aria-hidden />
              </p>
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  );
}
