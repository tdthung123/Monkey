import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, ArrowLeft, Pencil, Printer } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams, useSearchParams } from 'react-router';

import {
  Alert,
  Badge,
  Button,
  ConfirmDialog,
  ErrorState,
  FullPageSpinner,
  Logo,
  PageHeader,
  Tabs,
  useToast,
} from '@/design-system';
import { AssignmentsTab } from '@/features/teacher/AssignmentsTab';
import { ClassroomFormDialog } from '@/features/teacher/ClassroomFormDialog';
import { InviteTab } from '@/features/teacher/InviteTab';
import { MembersTab } from '@/features/teacher/MembersTab';
import { ReportTab } from '@/features/teacher/ReportTab';
import { useClassroom } from '@/features/teacher/teacher-utils';
import { toApiError } from '@/services/api/errors';
import { teacherApi } from '@/services/api/endpoints';
import { teacherProfileQuery } from '@/services/api/queries';

const TABS = ['members', 'invite', 'assignments', 'report'] as const;
type Tab = (typeof TABS)[number];

export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className="mb-4 inline-flex min-h-11 items-center gap-2 font-semibold text-brand">
      <ArrowLeft className="size-4" aria-hidden />
      {label}
    </Link>
  );
}

/** One class: members (S-63), invitations (S-64/65), assignments (S-66/67), report (S-68). */
export function ClassroomPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { classroomId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const tab: Tab = TABS.includes(params.get('tab') as Tab) ? (params.get('tab') as Tab) : 'members';
  const [editing, setEditing] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const classroom = useClassroom(classroomId);
  const archive = useMutation({
    mutationFn: () => teacherApi.archiveClassroom(classroomId),
    onSuccess: () => {
      setArchiving(false);
      void queryClient.invalidateQueries({ queryKey: ['teacher'] });
      toast({ message: t('classroom.archivedToast'), tone: 'success' });
    },
  });

  if (classroom.isPending) return <FullPageSpinner />;
  if (classroom.isError)
    return <ErrorState error={classroom.error} onRetry={() => classroom.refetch()} />;
  const room = classroom.data;
  const archived = room.status !== 'active';

  return (
    <>
      <BackLink to="/giao-vien" label={t('classroom.back')} />
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {room.name}
            {archived && <Badge>{t('teacher.classroomStatus.archived')}</Badge>}
          </span>
        }
        description={[
          room.school_year,
          room.age_group ? t('ageGroup.label', { group: room.age_group }) : null,
          t('teacher.members', { count: room.active_members }),
        ]
          .filter(Boolean)
          .join(' · ')}
        actions={
          !archived && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                icon={<Pencil className="size-4" />}
                onClick={() => setEditing(true)}
              >
                {t('common.edit')}
              </Button>
              <Button
                variant="ghost"
                className="text-danger"
                icon={<Archive className="size-4" />}
                onClick={() => {
                  archive.reset();
                  setArchiving(true);
                }}
              >
                {t('classroom.archive')}
              </Button>
            </div>
          )
        }
      />
      {archived && (
        <Alert tone="info" className="mb-4">
          {t('classroom.archivedNote')}
        </Alert>
      )}
      <Tabs
        label={t('classroom.tabsLabel')}
        tabs={TABS.map((key) => ({ key, label: t(`classroom.tab.${key}`) }))}
        value={tab}
        onChange={(key) => setParams({ tab: key }, { replace: true })}
      >
        {tab === 'members' && <MembersTab classroomId={room.id} archived={archived} />}
        {tab === 'invite' && <InviteTab classroom={room} />}
        {tab === 'assignments' && <AssignmentsTab classroomId={room.id} archived={archived} />}
        {tab === 'report' && <ReportTab classroomId={room.id} />}
      </Tabs>
      {editing && <ClassroomFormDialog open classroom={room} onClose={() => setEditing(false)} />}
      <ConfirmDialog
        open={archiving}
        title={t('classroom.archiveTitle', { name: room.name })}
        confirmLabel={t('classroom.archive')}
        danger
        loading={archive.isPending}
        error={archive.error ? toApiError(archive.error).message : null}
        onConfirm={() => archive.mutate()}
        onClose={() => setArchiving(false)}
      >
        <p>{t('classroom.archiveBody')}</p>
      </ConfirmDialog>
    </>
  );
}

/** Printable join-code sheet for the classroom door or the parents' group (S-64). */
export function PrintJoinCodePage() {
  const { t } = useTranslation();
  const { classroomId = '' } = useParams();
  const classroom = useClassroom(classroomId);
  const profile = useQuery(teacherProfileQuery);
  if (classroom.isPending) return <FullPageSpinner />;
  if (classroom.isError)
    return <ErrorState error={classroom.error} onRetry={() => classroom.refetch()} />;
  const room = classroom.data;
  const site = window.location.origin;
  return (
    <div className="mx-auto max-w-2xl p-6 print:p-0">
      <div className="mb-6 flex flex-wrap gap-3 print:hidden">
        <BackLink to={`/giao-vien/lop/${room.id}?tab=invite`} label={t('classroom.backToClass')} />
        <Button icon={<Printer className="size-4" />} onClick={() => window.print()}>
          {t('invite.printNow')}
        </Button>
      </div>
      <div className="space-y-6 rounded-adult border-2 border-dashed border-line bg-white p-8 text-center">
        <Logo />
        <h1 className="text-3xl font-bold">{room.name}</h1>
        {profile.data && (
          <p className="text-lg text-ink-soft">
            {[profile.data.full_name, profile.data.school_name].filter(Boolean).join(' · ')}
          </p>
        )}
        {room.join_code_enabled ? (
          <>
            <p className="text-lg">{t('invite.printCodeLabel')}</p>
            <p className="font-mono text-4xl font-bold tracking-[0.2em] break-all sm:text-5xl sm:tracking-[0.3em]">
              {room.join_code}
            </p>
          </>
        ) : (
          <Alert tone="warning">{t('invite.codeOff')}</Alert>
        )}
        <ol className="mx-auto max-w-md list-decimal space-y-2 pl-6 text-left text-lg">
          <li>{t('invite.printStep1', { site })}</li>
          <li>{t('invite.printStep2')}</li>
          <li>{t('invite.printStep3')}</li>
        </ol>
        <p className="text-sm text-ink-soft">{t('invite.printPrivacy')}</p>
      </div>
    </div>
  );
}
