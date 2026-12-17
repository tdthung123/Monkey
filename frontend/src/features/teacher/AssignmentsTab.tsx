import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, BookOpen, ClipboardList, Gamepad2, Pencil, Plus, Lock } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  CardListSkeleton,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Modal,
  TextAreaField,
  TextField,
  useToast,
} from '@/design-system';
import { formatDate } from '@/lib/format';
import { toApiError } from '@/services/api/errors';
import { teacherApi } from '@/services/api/endpoints';
import type { TeacherAssignment } from '@/services/api/types';

import { assignmentsKey } from './teacher-utils';

/** Assignments of a class: open results (S-67), edit note / due date, close. */
export function AssignmentsTab({
  classroomId,
  archived,
}: {
  classroomId: string;
  archived: boolean;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<TeacherAssignment | null>(null);
  const [closing, setClosing] = useState<TeacherAssignment | null>(null);
  const assignments = useQuery({
    queryKey: assignmentsKey(classroomId),
    queryFn: () => teacherApi.assignments(classroomId),
  });
  const close = useMutation({
    mutationFn: (a: TeacherAssignment) => teacherApi.updateAssignment(a.id, { status: 'closed' }),
    onSuccess: () => {
      setClosing(null);
      void queryClient.invalidateQueries({ queryKey: ['teacher'] });
      toast({ message: t('assignments.closed'), tone: 'success' });
    },
  });

  const list = [...(assignments.data ?? [])].sort(
    (a, b) =>
      Number(a.status === 'closed') - Number(b.status === 'closed') ||
      b.created_at.localeCompare(a.created_at),
  );

  return (
    <div className="space-y-4">
      {!archived && (
        <ButtonLink
          to={`/giao-vien/lop/${classroomId}/giao-bai`}
          icon={<Plus className="size-4" />}
        >
          {t('assignments.new')}
        </ButtonLink>
      )}
      {assignments.isPending && <CardListSkeleton />}
      {assignments.isError && (
        <ErrorState error={assignments.error} onRetry={() => assignments.refetch()} />
      )}
      {assignments.isSuccess && list.length === 0 && (
        <EmptyState
          icon={<ClipboardList className="size-7" />}
          title={t('assignments.emptyTitle')}
          description={t('assignments.empty')}
        />
      )}
      {list.length > 0 && (
        <ul className="divide-y divide-line rounded-adult border border-line bg-white">
          {list.map((a) => (
            <li key={a.id} className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
              <div className="min-w-0 flex-1 space-y-1">
                <p className="flex items-center gap-2 font-semibold">
                  {a.target.type === 'lesson' ? (
                    <BookOpen className="size-4 shrink-0 text-brand" aria-hidden />
                  ) : (
                    <Gamepad2 className="size-4 shrink-0 text-brand" aria-hidden />
                  )}
                  <span className="truncate">{a.target.title}</span>
                  <Badge tone={a.status === 'active' ? 'success' : 'neutral'}>
                    {t(`assignments.status.${a.status}`)}
                  </Badge>
                </p>
                <p className="text-sm text-ink-soft">
                  {[
                    a.child_ids.length === 0
                      ? t('assignments.wholeClass')
                      : t('assignments.someChildren', { count: a.child_ids.length }),
                    t('assignments.from', { date: formatDate(a.available_from) }),
                    a.due_date
                      ? t('assignments.due', { date: formatDate(a.due_date) })
                      : t('assignments.noDue'),
                  ].join(' · ')}
                </p>
                {a.note && <p className="text-sm">“{a.note}”</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                <ButtonLink
                  variant="secondary"
                  to={`/giao-vien/lop/${classroomId}/bai-giao/${a.id}`}
                  icon={<BarChart3 className="size-4" />}
                >
                  {t('assignments.results')}
                </ButtonLink>
                {a.status === 'active' && (
                  <>
                    <Button
                      variant="ghost"
                      icon={<Pencil className="size-4" />}
                      onClick={() => setEditing(a)}
                    >
                      {t('common.edit')}
                    </Button>
                    <Button
                      variant="ghost"
                      className="text-danger"
                      icon={<Lock className="size-4" />}
                      onClick={() => {
                        close.reset();
                        setClosing(a);
                      }}
                    >
                      {t('assignments.close')}
                    </Button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <EditAssignmentDialog
          key={editing.id}
          assignment={editing}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDialog
        open={closing !== null}
        title={t('assignments.closeTitle', { title: closing?.target.title ?? '' })}
        confirmLabel={t('assignments.close')}
        danger
        loading={close.isPending}
        error={close.error ? toApiError(close.error).message : null}
        onConfirm={() => closing && close.mutate(closing)}
        onClose={() => setClosing(null)}
      >
        <p>{t('assignments.closeBody')}</p>
      </ConfirmDialog>
    </div>
  );
}

function EditAssignmentDialog({
  assignment,
  onClose,
}: {
  assignment: TeacherAssignment;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [note, setNote] = useState(assignment.note);
  const [due, setDue] = useState(assignment.due_date ?? '');
  const save = useMutation({
    mutationFn: () =>
      teacherApi.updateAssignment(assignment.id, { note: note.trim(), due_date: due || null }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: assignmentsKey(assignment.classroom_id) });
      toast({ message: t('common.saved'), tone: 'success' });
      onClose();
    },
  });
  const error = save.error ? toApiError(save.error) : null;
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };
  return (
    <Modal open onClose={onClose} title={t('assignments.editTitle')}>
      <form className="space-y-4" onSubmit={onSubmit} noValidate>
        {error && !error.fieldErrors().due_date && <Alert tone="danger">{error.message}</Alert>}
        <p className="font-semibold">{assignment.target.title}</p>
        <TextAreaField
          label={t('assign.note')}
          hint={t('assign.noteHint')}
          maxLength={200}
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <TextField
          label={t('assign.due')}
          type="date"
          min={assignment.available_from}
          value={due}
          error={error?.fieldErrors().due_date}
          onChange={(e) => setDue(e.target.value)}
        />
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" loading={save.isPending}>
            {t('common.save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
