import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Eye, Gamepad2, Search, Send } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';

import {
  Alert,
  Button,
  Card,
  CardListSkeleton,
  Checkbox,
  EmptyState,
  ErrorState,
  FullPageSpinner,
  Modal,
  PageHeader,
  SelectField,
  TextAreaField,
  TextField,
  useToast,
} from '@/design-system';
import { ContentPreview } from '@/features/teacher/ContentPreview';
import { useClassroom } from '@/features/teacher/teacher-utils';
import { cn } from '@/lib/cn';
import { isoDate } from '@/lib/format';
import { toApiError } from '@/services/api/errors';
import { publicApi, teacherApi } from '@/services/api/endpoints';
import type { TeacherContentItem } from '@/services/api/types';

import { BackLink } from './ClassroomPage';

const ageRange = (min: number, max: number) => `${Math.floor(min / 12)}–${Math.ceil(max / 12)}`;

/** S-66: pick a published lesson or game, then the whole class or some children. */
export function AssignPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { classroomId = '' } = useParams();
  const classroom = useClassroom(classroomId);
  const [type, setType] = useState('');
  const [category, setCategory] = useState('');
  const [ageGroup, setAgeGroup] = useState<string | null>(null);
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<TeacherContentItem | null>(null);
  const [previewing, setPreviewing] = useState<TeacherContentItem | null>(null);
  const [whole, setWhole] = useState(true);
  const [childIds, setChildIds] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [from, setFrom] = useState(isoDate(new Date()));
  const [due, setDue] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // The class age group is the default filter; the teacher can clear it.
  const age = ageGroup ?? classroom.data?.age_group ?? '';
  const categories = useQuery({
    queryKey: ['public', 'categories'],
    queryFn: publicApi.categories,
  });
  const content = useQuery({
    queryKey: ['teacher', 'content', type, category, age, search],
    queryFn: () =>
      teacherApi.content({
        type: type || undefined,
        category: category || undefined,
        age_group: age || undefined,
        search: search || undefined,
      }),
    enabled: classroom.isSuccess,
  });
  const members = useQuery({
    queryKey: ['teacher', 'members', classroomId],
    queryFn: () => teacherApi.members(classroomId),
  });
  const assignable = (members.data ?? []).filter((m) => m.scopes.can_assign);
  const create = useMutation({
    mutationFn: () =>
      teacherApi.createAssignment(classroomId, {
        ...(selected!.type === 'lesson' ? { lesson_id: selected!.id } : { game_id: selected!.id }),
        note: note.trim(),
        available_from: from,
        due_date: due || null,
        child_ids: whole ? [] : childIds,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['teacher'] });
      toast({ message: t('assign.created'), tone: 'success' });
      navigate(`/giao-vien/lop/${classroomId}?tab=assignments`);
    },
    onError: (error) => {
      const apiError = toApiError(error);
      const fields = apiError.fieldErrors();
      setFormError(Object.values(fields)[0] ?? apiError.message);
    },
  });

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    if (!selected) return setFormError(t('assign.pickContent'));
    if (!whole && childIds.length === 0) return setFormError(t('assign.pickChildren'));
    if (due && due < from) return setFormError(t('assign.dueAfterStart'));
    create.mutate();
  };

  if (classroom.isPending) return <FullPageSpinner />;
  if (classroom.isError)
    return <ErrorState error={classroom.error} onRetry={() => classroom.refetch()} />;
  const back = `/giao-vien/lop/${classroomId}?tab=assignments`;
  if (classroom.data.status !== 'active') {
    return (
      <>
        <BackLink to={back} label={t('classroom.backToClass')} />
        <Alert tone="warning">{t('invite.archived')}</Alert>
      </>
    );
  }

  return (
    <>
      <BackLink to={back} label={t('classroom.backToClass')} />
      <PageHeader
        title={t('assign.title')}
        description={t('assign.description', { name: classroom.data.name })}
      />
      {members.isSuccess && assignable.length === 0 && (
        <Alert tone="warning" className="mb-5">
          {t('assign.noAssignable')}
        </Alert>
      )}
      <form onSubmit={onSubmit} noValidate className="space-y-6">
        <section aria-labelledby="assign-step1" className="space-y-4">
          <h2 id="assign-step1" className="text-lg font-bold">
            {t('assign.step1')}
          </h2>
          <div
            role="search"
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_2fr_auto] lg:items-end"
          >
            <SelectField
              label={t('assign.type')}
              value={type}
              onChange={(e) => setType(e.target.value)}
              placeholder={t('assign.allTypes')}
              options={[
                { value: 'lesson', label: t('assign.lessons') },
                { value: 'game', label: t('assign.games') },
              ]}
            />
            <SelectField
              label={t('homeAct.area')}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder={t('homeAct.allAreas')}
              options={(categories.data ?? []).map((c) => ({ value: c.code, label: c.name }))}
            />
            <SelectField
              label={t('homeAct.age')}
              value={age}
              onChange={(e) => setAgeGroup(e.target.value)}
              placeholder={t('homeAct.allAges')}
              options={['3-4', '4-5', '5-6'].map((g) => ({
                value: g,
                label: t('ageGroup.label', { group: g }),
              }))}
            />
            <TextField
              label={t('homeAct.search')}
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  setSearch(searchText.trim());
                }
              }}
            />
            <Button
              variant="secondary"
              icon={<Search className="size-4" />}
              onClick={() => setSearch(searchText.trim())}
            >
              {t('homeAct.searchButton')}
            </Button>
          </div>
          {content.isPending && <CardListSkeleton className="sm:grid-cols-2" />}
          {content.isError && (
            <ErrorState error={content.error} onRetry={() => content.refetch()} />
          )}
          {content.isSuccess && content.data.items.length === 0 && (
            <EmptyState title={t('assign.noContentTitle')} description={t('assign.noContent')} />
          )}
          {content.isSuccess && content.data.items.length > 0 && (
            <fieldset>
              <legend className="sr-only">{t('assign.step1')}</legend>
              <ul className="grid gap-3 sm:grid-cols-2">
                {content.data.items.map((item) => {
                  const cover = item.cover_image_id
                    ? content.data.media[item.cover_image_id]
                    : null;
                  const checked = selected?.id === item.id;
                  return (
                    <li key={`${item.type}-${item.id}`}>
                      <Card
                        className={cn(
                          'flex h-full flex-col gap-2 p-3 sm:flex-row sm:gap-3 sm:p-4',
                          checked && 'border-brand ring-2 ring-brand/30',
                        )}
                      >
                        <label className="flex min-w-0 flex-1 cursor-pointer gap-3">
                          <input
                            type="radio"
                            name="content"
                            className="mt-1 size-5 shrink-0 accent-brand"
                            checked={checked}
                            onChange={() => setSelected(item)}
                          />
                          {cover && (
                            <img
                              src={cover.url}
                              alt=""
                              className="size-16 shrink-0 rounded-adult bg-mist object-contain"
                            />
                          )}
                          <span className="min-w-0">
                            <span className="flex items-center gap-1 font-semibold">
                              {item.type === 'lesson' ? (
                                <BookOpen className="size-4 shrink-0 text-brand" aria-hidden />
                              ) : (
                                <Gamepad2 className="size-4 shrink-0 text-brand" aria-hidden />
                              )}
                              {item.title}
                            </span>
                            <span className="block text-sm text-ink-soft">
                              {item.skill.name} ·{' '}
                              {t('homeAct.ages', {
                                range: ageRange(item.min_age_months, item.max_age_months),
                              })}
                            </span>
                          </span>
                        </label>
                        <Button
                          variant="ghost"
                          className="self-end sm:self-start"
                          icon={<Eye className="size-4" />}
                          onClick={() => setPreviewing(item)}
                          aria-label={t('assign.previewOf', { title: item.title })}
                        >
                          {t('assign.preview')}
                        </Button>
                      </Card>
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          )}
        </section>

        <section aria-labelledby="assign-step2" className="space-y-3">
          <h2 id="assign-step2" className="text-lg font-bold">
            {t('assign.step2')}
          </h2>
          <fieldset className="space-y-2">
            <legend className="sr-only">{t('assign.step2')}</legend>
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="radio"
                name="who"
                className="size-5 accent-brand"
                checked={whole}
                onChange={() => setWhole(true)}
              />
              {t('assign.wholeClass', { count: assignable.length })}
            </label>
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="radio"
                name="who"
                className="size-5 accent-brand"
                checked={!whole}
                onChange={() => setWhole(false)}
              />
              {t('assign.someChildren')}
            </label>
          </fieldset>
          {!whole && (
            <div className="grid gap-1 rounded-adult border border-line bg-white p-3 sm:grid-cols-2">
              {assignable.map((m) => (
                <Checkbox
                  key={m.child_id}
                  label={m.display_name}
                  checked={childIds.includes(m.child_id)}
                  onChange={(e) =>
                    setChildIds((ids) =>
                      e.target.checked ? [...ids, m.child_id] : ids.filter((x) => x !== m.child_id),
                    )
                  }
                />
              ))}
            </div>
          )}
          {members.isSuccess && assignable.length < members.data.length && (
            <p className="text-sm text-ink-soft">
              {t('assign.notAllowed', { count: members.data.length - assignable.length })}
            </p>
          )}
        </section>

        <section aria-labelledby="assign-step3" className="space-y-4">
          <h2 id="assign-step3" className="text-lg font-bold">
            {t('assign.step3')}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label={t('assign.from')}
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
            <TextField
              label={t('assign.due')}
              hint={t('assign.dueHint')}
              type="date"
              min={from}
              value={due}
              onChange={(e) => setDue(e.target.value)}
            />
          </div>
          <TextAreaField
            label={t('assign.note')}
            hint={t('assign.noteHint')}
            maxLength={200}
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </section>

        {formError && <Alert tone="danger">{formError}</Alert>}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="submit"
            loading={create.isPending}
            disabled={assignable.length === 0}
            icon={<Send className="size-4" />}
          >
            {t('assign.submit')}
          </Button>
          {selected && (
            <p className="text-ink-soft">{t('assign.selected', { title: selected.title })}</p>
          )}
        </div>
      </form>

      <Modal
        size="xl"
        open={previewing !== null}
        onClose={() => setPreviewing(null)}
        title={previewing?.title ?? ''}
        footer={
          previewing && (
            <Button
              onClick={() => {
                setSelected(previewing);
                setPreviewing(null);
              }}
            >
              {t('assign.choose')}
            </Button>
          )
        }
      >
        {previewing && <ContentPreview type={previewing.type} id={previewing.id} />}
      </Modal>
    </>
  );
}
