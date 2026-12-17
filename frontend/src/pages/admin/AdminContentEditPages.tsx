import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';

import {
  Alert,
  Button,
  Card,
  ConfirmDialog,
  ErrorState,
  FullPageSpinner,
  Modal,
  PageHeader,
  SelectField,
  TextAreaField,
  TextField,
  useToast,
} from '@/design-system';
import { ApiErrorAlert, MediaField } from '@/features/admin/AdminUi';
import { ConfigEditor } from '@/features/admin/ConfigEditor';
import { CONTENT_PATHS, slugify, useAdminAccess } from '@/features/admin/admin-utils';
import {
  CONFIG_TEMPLATES,
  GAME_INTERACTION,
  GAME_TYPES,
  INTERACTION_TYPES,
  levelTemplate,
} from '@/features/admin/config-templates';
import { WorkflowBar } from '@/features/admin/WorkflowBar';
import type { Activity, ActivityConfig, InteractionType } from '@/features/learning/types';
import { adminApi, type ContentKind } from '@/services/api/endpoints';
import type {
  AdminGame,
  AdminGameLevel,
  AdminHomeActivity,
  AdminLesson,
  AdminLessonContent,
  ContentStatus,
} from '@/services/api/types';

import { BackLink } from '../teacher/ClassroomPage';

type Values = Record<string, unknown>;

function useContent<T>(kind: ContentKind, id: string | undefined) {
  return useQuery({
    queryKey: ['admin', kind, 'detail', id],
    queryFn: () => adminApi.content<T>(kind, id!),
    enabled: !!id,
  });
}

/** Shared page frame: header with workflow, the main form, and (once saved) extra sections. */
function EditorFrame({
  kind,
  item,
  children,
}: {
  kind: ContentKind;
  item?: {
    id: string;
    title: string;
    status: ContentStatus;
    created_by: string | null;
    version?: number;
  };
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <>
      <BackLink to={CONTENT_PATHS[kind]} label={t(`contentKind.${kind}.back`)} />
      <PageHeader
        title={item ? item.title : t(`contentKind.${kind}.new`)}
        description={
          item?.version !== undefined ? t('adminContent.version', { n: item.version }) : undefined
        }
      />
      {item && (
        <div className="mb-5">
          <WorkflowBar kind={kind} id={item.id} status={item.status} createdBy={item.created_by} />
        </div>
      )}
      {item?.status === 'published' && (
        <Alert tone="info" className="mb-4">
          {t('adminContent.editPublished')}
        </Alert>
      )}
      {item?.status === 'archived' && (
        <Alert tone="warning" className="mb-4">
          {t('adminContent.archivedReadOnly')}
        </Alert>
      )}
      {children}
    </>
  );
}

/** Saves the main record; on create, moves to the new record's page. */
function useSave<T extends { id: string }>(kind: ContentKind, id: string | undefined) {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: Values) => adminApi.saveContent<T>(kind, values, id),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast({ message: t('common.saved'), tone: 'success' });
      if (!id) navigate(`${CONTENT_PATHS[kind]}/${saved.id}`, { replace: true });
    },
  });
}

function useDeleteDraft(kind: ContentKind, id: string) {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const mutation = useMutation({
    mutationFn: () => adminApi.deleteContent(kind, id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast({ message: t('adminContent.deleted'), tone: 'success' });
      navigate(CONTENT_PATHS[kind], { replace: true });
    },
  });
  const dialog = (
    <ConfirmDialog
      open={open}
      title={t('adminContent.deleteTitle')}
      confirmLabel={t('common.delete')}
      danger
      loading={mutation.isPending}
      onConfirm={() => mutation.mutate()}
      onClose={() => setOpen(false)}
    >
      <div className="space-y-3">
        <p>{t('adminContent.deleteBody')}</p>
        <ApiErrorAlert error={mutation.error} />
      </div>
    </ConfirmDialog>
  );
  return { open: () => setOpen(true), dialog };
}

/** Title, slug, texts, skill and ages: the fields lessons, games and home activities share. */
function CommonFields({
  values,
  set,
  withSlug,
  withInstruction,
  disabled,
}: {
  values: Values;
  set: (key: string, value: unknown) => void;
  withSlug: boolean;
  withInstruction: boolean;
  disabled: boolean;
}) {
  const { t } = useTranslation();
  const skills = useQuery({ queryKey: ['admin', 'skills'], queryFn: adminApi.skills });
  const str = (key: string) => (values[key] as string | undefined) ?? '';
  return (
    <fieldset disabled={disabled} className="space-y-4">
      <TextField
        label={t('adminContent.titleField')}
        maxLength={120}
        value={str('title')}
        onChange={(e) => {
          set('title', e.target.value);
          if (withSlug && !values.id && !values.slugTouched) set('slug', slugify(e.target.value));
        }}
      />
      {withSlug && (
        <TextField
          label={t('adminContent.slug')}
          hint={t('adminContent.slugHint')}
          maxLength={80}
          value={str('slug')}
          onChange={(e) => {
            set('slugTouched', true);
            set('slug', e.target.value);
          }}
        />
      )}
      <TextAreaField
        label={t('adminContent.descriptionField')}
        rows={2}
        value={str('description')}
        onChange={(e) => set('description', e.target.value)}
      />
      {withInstruction && (
        <TextAreaField
          label={t('adminContent.instruction')}
          hint={t('adminContent.instructionHint')}
          rows={2}
          value={str('instruction_text')}
          onChange={(e) => set('instruction_text', e.target.value)}
        />
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <SelectField
          label={t('adminContent.skill')}
          value={str('skill')}
          placeholder={t('adminContent.pickSkill')}
          onChange={(e) => set('skill', e.target.value)}
          options={(skills.data ?? []).map((s) => ({
            value: s.code,
            label: `${s.name} (${s.code})`,
          }))}
        />
        <TextField
          label={t('catalog.minAge')}
          type="number"
          min={30}
          max={84}
          value={String(values.min_age_months ?? 36)}
          onChange={(e) => set('min_age_months', Number(e.target.value))}
        />
        <TextField
          label={t('catalog.maxAge')}
          type="number"
          min={30}
          max={84}
          value={String(values.max_age_months ?? 84)}
          onChange={(e) => set('max_age_months', Number(e.target.value))}
        />
      </div>
    </fieldset>
  );
}

function pick(values: Values, keys: string[]): Values {
  return Object.fromEntries(keys.filter((k) => k in values).map((k) => [k, values[k]]));
}

const LESSON_KEYS = [
  'title',
  'slug',
  'description',
  'instruction_text',
  'skill',
  'min_age_months',
  'max_age_months',
  'difficulty',
  'cover_image',
  'instruction_audio',
];
const GAME_KEYS = [
  'title',
  'slug',
  'description',
  'instruction_text',
  'skill',
  'min_age_months',
  'max_age_months',
  'game_type',
  'cover_image',
  'instruction_audio',
];
const HOME_KEYS = [
  'title',
  'description',
  'skill',
  'min_age_months',
  'max_age_months',
  'steps',
  'materials',
  'safety_note',
  'duration_minutes',
  'image',
];

// --------------------------------------------------------------------------------------
// Lessons (S-85)
// --------------------------------------------------------------------------------------
export function AdminLessonEditPage() {
  const { id } = useParams();
  const lesson = useContent<AdminLesson>('lessons', id);
  if (id && lesson.isPending) return <FullPageSpinner />;
  if (id && lesson.isError)
    return <ErrorState error={lesson.error} onRetry={() => lesson.refetch()} />;
  return <LessonEditor key={lesson.data?.id ?? 'new'} lesson={lesson.data} />;
}

function LessonEditor({ lesson }: { lesson?: AdminLesson }) {
  const { t } = useTranslation();
  const { can } = useAdminAccess();
  const readOnly = !can('content_editor') || lesson?.status === 'archived';
  const [values, setValues] = useState<Values>(
    lesson ? { ...lesson } : { min_age_months: 36, max_age_months: 84, difficulty: 1 },
  );
  const set = (key: string, value: unknown) => setValues((v) => ({ ...v, [key]: value }));
  const save = useSave<AdminLesson>('lessons', lesson?.id);
  const del = useDeleteDraft('lessons', lesson?.id ?? '');
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(pick(values, LESSON_KEYS));
  };
  return (
    <EditorFrame kind="lessons" item={lesson}>
      <div className="space-y-6">
        <Card>
          <form onSubmit={onSubmit} className="space-y-4">
            <ApiErrorAlert error={save.error} />
            <CommonFields values={values} set={set} withSlug withInstruction disabled={readOnly} />
            <fieldset disabled={readOnly} className="space-y-4">
              <SelectField
                className="max-w-xs"
                label={t('adminContent.difficulty')}
                value={String(values.difficulty ?? 1)}
                onChange={(e) => set('difficulty', Number(e.target.value))}
                options={[1, 2, 3].map((n) => ({
                  value: String(n),
                  label: t('adminContent.level', { n }),
                }))}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <MediaField
                  label={t('adminContent.cover')}
                  kind="image"
                  value={(values.cover_image as string) ?? null}
                  onChange={(v) => set('cover_image', v)}
                />
                <MediaField
                  label={t('adminContent.instructionAudio')}
                  kind="audio"
                  value={(values.instruction_audio as string) ?? null}
                  onChange={(v) => set('instruction_audio', v)}
                />
              </div>
            </fieldset>
            {!readOnly && (
              <div className="flex flex-wrap gap-2">
                <Button type="submit" loading={save.isPending} icon={<Save className="size-4" />}>
                  {lesson ? t('common.save') : t('adminContent.create')}
                </Button>
                {lesson?.status === 'draft' && (
                  <Button
                    variant="ghost"
                    className="text-danger"
                    icon={<Trash2 className="size-4" />}
                    onClick={del.open}
                  >
                    {t('adminContent.deleteDraft')}
                  </Button>
                )}
              </div>
            )}
          </form>
        </Card>
        {lesson && <LessonActivities lesson={lesson} readOnly={readOnly} />}
        {lesson && del.dialog}
      </div>
    </EditorFrame>
  );
}

const toLessonActivity = (
  c: { id?: string; interaction_type: string; prompt_text: string; prompt_audio: string | null },
  config: unknown,
): Activity => ({
  ref: c.id ?? 'preview',
  interactionType: c.interaction_type as InteractionType,
  promptText: c.prompt_text,
  promptAudioId: c.prompt_audio,
  config: config as ActivityConfig,
});

function LessonActivities({ lesson, readOnly }: { lesson: AdminLesson; readOnly: boolean }) {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<AdminLessonContent | 'new' | null>(null);
  const [removing, setRemoving] = useState<AdminLessonContent | null>(null);
  const remove = useMutation({
    mutationFn: (c: AdminLessonContent) => adminApi.deleteLessonContent(lesson.id, c.id),
    onSuccess: () => {
      setRemoving(null);
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast({ message: t('editor.activityDeleted'), tone: 'success' });
    },
  });
  const contents = [...lesson.contents].sort((a, b) => a.position - b.position);
  return (
    <section aria-labelledby="lesson-activities" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="lesson-activities" className="text-lg font-bold">
          {t('editor.activities', { count: contents.length })}
        </h2>
        {!readOnly && (
          <Button icon={<Plus className="size-4" />} onClick={() => setEditing('new')}>
            {t('editor.addActivity')}
          </Button>
        )}
      </div>
      {lesson.status === 'published' && !readOnly && (
        <p className="text-sm text-ink-soft">{t('adminContent.editPublished')}</p>
      )}
      {contents.length === 0 ? (
        <p className="text-ink-soft">{t('editor.noActivities')}</p>
      ) : (
        <ol className="divide-y divide-line rounded-adult border border-line bg-white">
          {contents.map((c) => (
            <li key={c.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {c.position}. {c.prompt_text}
                </p>
                <p className="text-sm text-ink-soft">
                  {t(`interaction.${c.interaction_type}`)}
                  {c.skill && ` · ${c.skill}`}
                </p>
              </div>
              <div className="flex gap-1">
                <Button
                  variant="ghost"
                  icon={<Pencil className="size-4" />}
                  onClick={() => setEditing(c)}
                >
                  {readOnly ? t('editor.view') : t('common.edit')}
                </Button>
                {!readOnly && (
                  <Button
                    variant="ghost"
                    className="text-danger"
                    icon={<Trash2 className="size-4" />}
                    onClick={() => {
                      remove.reset();
                      setRemoving(c);
                    }}
                  >
                    {t('common.delete')}
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
      {editing && (
        <ActivityDialog
          lessonId={lesson.id}
          content={editing === 'new' ? undefined : editing}
          nextPosition={(contents.at(-1)?.position ?? 0) + 1}
          readOnly={readOnly}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDialog
        open={removing !== null}
        title={t('editor.deleteActivity')}
        confirmLabel={t('common.delete')}
        danger
        loading={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing)}
        onClose={() => setRemoving(null)}
      >
        <div className="space-y-3">
          <p>{t('editor.deleteActivityBody')}</p>
          <ApiErrorAlert error={remove.error} />
        </div>
      </ConfirmDialog>
    </section>
  );
}

function ActivityDialog({
  lessonId,
  content,
  nextPosition,
  readOnly,
  onClose,
}: {
  lessonId: string;
  content?: AdminLessonContent;
  nextPosition: number;
  readOnly: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [type, setType] = useState<string>(content?.interaction_type ?? 'choose_correct');
  const [position, setPosition] = useState(content?.position ?? nextPosition);
  const [prompt, setPrompt] = useState(content?.prompt_text ?? '');
  const [audio, setAudio] = useState<string | null>(content?.prompt_audio ?? null);
  const [config, setConfig] = useState(
    JSON.stringify(content?.config ?? CONFIG_TEMPLATES.choose_correct, null, 2),
  );
  const [jsonError, setJsonError] = useState(false);
  const save = useMutation({
    mutationFn: (parsed: Record<string, unknown>) =>
      adminApi.saveLessonContent(
        lessonId,
        {
          interaction_type: type,
          position,
          prompt_text: prompt,
          prompt_audio: audio,
          config: parsed,
        },
        content?.id,
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast({ message: t('common.saved'), tone: 'success' });
      onClose();
    },
  });
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    try {
      setJsonError(false);
      save.mutate(JSON.parse(config));
    } catch {
      setJsonError(true);
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title={content ? t('editor.editActivity') : t('editor.addActivity')}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <ApiErrorAlert error={save.error} />
        {jsonError && <Alert tone="danger">{t('editor.fixJson')}</Alert>}
        <fieldset disabled={readOnly} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
            <SelectField
              label={t('editor.type')}
              value={type}
              onChange={(e) => {
                setType(e.target.value);
                if (!content)
                  setConfig(
                    JSON.stringify(CONFIG_TEMPLATES[e.target.value as InteractionType], null, 2),
                  );
              }}
              options={INTERACTION_TYPES.map((k) => ({ value: k, label: t(`interaction.${k}`) }))}
            />
            <TextField
              label={t('editor.position')}
              type="number"
              min={1}
              value={String(position)}
              onChange={(e) => setPosition(Number(e.target.value))}
            />
          </div>
          <TextField
            label={t('editor.prompt')}
            hint={t('editor.promptHint')}
            maxLength={200}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
          <MediaField
            label={t('editor.promptAudio')}
            kind="audio"
            value={audio}
            onChange={setAudio}
          />
          {content && type !== content.interaction_type && (
            <Button
              variant="ghost"
              onClick={() =>
                setConfig(JSON.stringify(CONFIG_TEMPLATES[type as InteractionType], null, 2))
              }
            >
              {t('editor.useTemplate')}
            </Button>
          )}
        </fieldset>
        <ConfigEditor
          label={t('editor.config')}
          hint={t('editor.configHint')}
          value={config}
          onChange={readOnly ? () => {} : setConfig}
          toActivities={(parsed) => [
            toLessonActivity(
              {
                id: content?.id,
                interaction_type: type,
                prompt_text: prompt || '…',
                prompt_audio: audio,
              },
              parsed,
            ),
          ]}
        />
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>
            {readOnly ? t('common.close') : t('common.cancel')}
          </Button>
          {!readOnly && (
            <Button type="submit" loading={save.isPending}>
              {t('common.save')}
            </Button>
          )}
        </div>
      </form>
    </Modal>
  );
}

// --------------------------------------------------------------------------------------
// Games (S-86)
// --------------------------------------------------------------------------------------
export function AdminGameEditPage() {
  const { id } = useParams();
  const game = useContent<AdminGame>('games', id);
  if (id && game.isPending) return <FullPageSpinner />;
  if (id && game.isError) return <ErrorState error={game.error} onRetry={() => game.refetch()} />;
  return <GameEditor key={game.data?.id ?? 'new'} game={game.data} />;
}

function GameEditor({ game }: { game?: AdminGame }) {
  const { t } = useTranslation();
  const { can } = useAdminAccess();
  const readOnly = !can('content_editor') || game?.status === 'archived';
  const [values, setValues] = useState<Values>(
    game ? { ...game } : { min_age_months: 36, max_age_months: 84, game_type: 'find_correct' },
  );
  const set = (key: string, value: unknown) => setValues((v) => ({ ...v, [key]: value }));
  const save = useSave<AdminGame>('games', game?.id);
  const del = useDeleteDraft('games', game?.id ?? '');
  const hasLevels = (game?.levels.length ?? 0) > 0;
  return (
    <EditorFrame kind="games" item={game}>
      <div className="space-y-6">
        <Card>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate(pick(values, GAME_KEYS));
            }}
            className="space-y-4"
          >
            <ApiErrorAlert error={save.error} />
            <CommonFields values={values} set={set} withSlug withInstruction disabled={readOnly} />
            <fieldset disabled={readOnly} className="space-y-4">
              <SelectField
                className="max-w-md"
                label={t('editor.gameType')}
                hint={hasLevels ? t('editor.gameTypeLocked') : undefined}
                disabled={hasLevels}
                value={String(values.game_type)}
                onChange={(e) => set('game_type', e.target.value)}
                options={GAME_TYPES.map((g) => ({ value: g, label: t(`gameType.${g}`) }))}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <MediaField
                  label={t('adminContent.cover')}
                  kind="image"
                  value={(values.cover_image as string) ?? null}
                  onChange={(v) => set('cover_image', v)}
                />
                <MediaField
                  label={t('adminContent.instructionAudio')}
                  kind="audio"
                  value={(values.instruction_audio as string) ?? null}
                  onChange={(v) => set('instruction_audio', v)}
                />
              </div>
            </fieldset>
            {!readOnly && (
              <div className="flex flex-wrap gap-2">
                <Button type="submit" loading={save.isPending} icon={<Save className="size-4" />}>
                  {game ? t('common.save') : t('adminContent.create')}
                </Button>
                {game?.status === 'draft' && (
                  <Button
                    variant="ghost"
                    className="text-danger"
                    icon={<Trash2 className="size-4" />}
                    onClick={del.open}
                  >
                    {t('adminContent.deleteDraft')}
                  </Button>
                )}
              </div>
            )}
          </form>
        </Card>
        {game && <GameLevels game={game} readOnly={readOnly} />}
        {game && del.dialog}
      </div>
    </EditorFrame>
  );
}

function GameLevels({ game, readOnly }: { game: AdminGame; readOnly: boolean }) {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<AdminGameLevel | 'new' | null>(null);
  const [removing, setRemoving] = useState<AdminGameLevel | null>(null);
  const remove = useMutation({
    mutationFn: (l: AdminGameLevel) => adminApi.deleteGameLevel(game.id, l.id),
    onSuccess: () => {
      setRemoving(null);
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast({ message: t('editor.levelDeleted'), tone: 'success' });
    },
  });
  const levels = [...game.levels].sort((a, b) => a.level_number - b.level_number);
  return (
    <section aria-labelledby="game-levels" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="game-levels" className="text-lg font-bold">
          {t('preview.levels', { count: levels.length })}
        </h2>
        {!readOnly && (
          <Button icon={<Plus className="size-4" />} onClick={() => setEditing('new')}>
            {t('editor.addLevel')}
          </Button>
        )}
      </div>
      {levels.length === 0 ? (
        <p className="text-ink-soft">{t('editor.noLevels')}</p>
      ) : (
        <ul className="divide-y divide-line rounded-adult border border-line bg-white">
          {levels.map((l) => (
            <li key={l.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
              <p className="min-w-0 flex-1 font-semibold">
                {t('preview.levelOption', { n: l.level_number, count: l.items_count })} ·{' '}
                {t('adminContent.level', { n: l.difficulty })}
              </p>
              <div className="flex gap-1">
                <Button
                  variant="ghost"
                  icon={<Pencil className="size-4" />}
                  onClick={() => setEditing(l)}
                >
                  {readOnly ? t('editor.view') : t('common.edit')}
                </Button>
                {!readOnly && (
                  <Button
                    variant="ghost"
                    className="text-danger"
                    icon={<Trash2 className="size-4" />}
                    onClick={() => {
                      remove.reset();
                      setRemoving(l);
                    }}
                  >
                    {t('common.delete')}
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <LevelDialog
          game={game}
          level={editing === 'new' ? undefined : editing}
          nextNumber={(levels.at(-1)?.level_number ?? 0) + 1}
          readOnly={readOnly}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDialog
        open={removing !== null}
        title={t('editor.deleteLevel')}
        confirmLabel={t('common.delete')}
        danger
        loading={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing)}
        onClose={() => setRemoving(null)}
      >
        <div className="space-y-3">
          <p>{t('editor.deleteActivityBody')}</p>
          <ApiErrorAlert error={remove.error} />
        </div>
      </ConfirmDialog>
    </section>
  );
}

function LevelDialog({
  game,
  level,
  nextNumber,
  readOnly,
  onClose,
}: {
  game: AdminGame;
  level?: AdminGameLevel;
  nextNumber: number;
  readOnly: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [number, setNumber] = useState(level?.level_number ?? nextNumber);
  const [difficulty, setDifficulty] = useState(level?.difficulty ?? 1);
  const [count, setCount] = useState(level?.items_count ?? 3);
  const [config, setConfig] = useState(
    JSON.stringify(level?.config ?? levelTemplate(game.game_type, 3), null, 2),
  );
  const [jsonError, setJsonError] = useState(false);
  const interaction = GAME_INTERACTION[game.game_type] ?? 'choose_correct';
  const save = useMutation({
    mutationFn: (parsed: Record<string, unknown>) =>
      adminApi.saveGameLevel(
        game.id,
        { level_number: number, difficulty, items_count: count, config: parsed },
        level?.id,
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast({ message: t('common.saved'), tone: 'success' });
      onClose();
    },
  });
  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title={level ? t('editor.editLevel') : t('editor.addLevel')}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          try {
            setJsonError(false);
            save.mutate(JSON.parse(config));
          } catch {
            setJsonError(true);
          }
        }}
      >
        <ApiErrorAlert error={save.error} />
        {jsonError && <Alert tone="danger">{t('editor.fixJson')}</Alert>}
        <fieldset disabled={readOnly} className="grid gap-4 sm:grid-cols-3">
          <TextField
            label={t('editor.levelNumber')}
            type="number"
            min={1}
            value={String(number)}
            onChange={(e) => setNumber(Number(e.target.value))}
          />
          <SelectField
            label={t('adminContent.difficulty')}
            value={String(difficulty)}
            onChange={(e) => setDifficulty(Number(e.target.value))}
            options={[1, 2, 3].map((n) => ({
              value: String(n),
              label: t('adminContent.level', { n }),
            }))}
          />
          <TextField
            label={t('editor.itemsCount')}
            type="number"
            min={1}
            max={20}
            value={String(count)}
            onChange={(e) => {
              const n = Number(e.target.value);
              setCount(n);
              if (!level && n > 0 && n <= 20)
                setConfig(JSON.stringify(levelTemplate(game.game_type, n), null, 2));
            }}
          />
        </fieldset>
        <ConfigEditor
          label={t('editor.levelConfig')}
          hint={t('editor.levelConfigHint', { type: t(`interaction.${interaction}`) })}
          value={config}
          onChange={readOnly ? () => {} : setConfig}
          toActivities={(parsed) => {
            const items = (parsed as { items?: Array<Record<string, unknown>> }).items ?? [];
            return items.map((item) => {
              const { id, prompt_text, prompt_audio_id, ...body } = item;
              return toLessonActivity(
                {
                  id: String(id),
                  interaction_type: interaction,
                  prompt_text: (prompt_text as string) ?? game.instruction_text,
                  prompt_audio: (prompt_audio_id as string) ?? null,
                },
                body,
              );
            });
          }}
        />
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>
            {readOnly ? t('common.close') : t('common.cancel')}
          </Button>
          {!readOnly && (
            <Button type="submit" loading={save.isPending}>
              {t('common.save')}
            </Button>
          )}
        </div>
      </form>
    </Modal>
  );
}

// --------------------------------------------------------------------------------------
// Home activities (S-88)
// --------------------------------------------------------------------------------------
export function AdminHomeActivityEditPage() {
  const { id } = useParams();
  const activity = useContent<AdminHomeActivity>('home-activities', id);
  if (id && activity.isPending) return <FullPageSpinner />;
  if (id && activity.isError)
    return <ErrorState error={activity.error} onRetry={() => activity.refetch()} />;
  return <HomeActivityEditor key={activity.data?.id ?? 'new'} activity={activity.data} />;
}

const lines = (text: string) =>
  text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

function HomeActivityEditor({ activity }: { activity?: AdminHomeActivity }) {
  const { t } = useTranslation();
  const { can } = useAdminAccess();
  const readOnly = !can('content_editor') || activity?.status === 'archived';
  const [values, setValues] = useState<Values>(
    activity
      ? { ...activity }
      : { min_age_months: 36, max_age_months: 84, duration_minutes: 10, steps: [], materials: [] },
  );
  const [steps, setSteps] = useState(((activity?.steps ?? []) as string[]).join('\n'));
  const [materials, setMaterials] = useState(((activity?.materials ?? []) as string[]).join('\n'));
  const set = (key: string, value: unknown) => setValues((v) => ({ ...v, [key]: value }));
  const save = useSave<AdminHomeActivity>('home-activities', activity?.id);
  const del = useDeleteDraft('home-activities', activity?.id ?? '');
  const [missing, setMissing] = useState<{ steps?: string; safety?: string }>({});
  const item = activity ? { ...activity, version: undefined } : undefined;
  return (
    <EditorFrame kind="home-activities" item={item}>
      <Card>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const next = {
              steps: lines(steps).length === 0 ? t('homeAct.stepsRequired') : undefined,
              safety: String(values.safety_note ?? '').trim()
                ? undefined
                : t('homeAct.safetyRequired'),
            };
            setMissing(next);
            if (next.steps || next.safety) return;
            save.mutate(
              pick({ ...values, steps: lines(steps), materials: lines(materials) }, HOME_KEYS),
            );
          }}
        >
          <ApiErrorAlert error={save.error} />
          <CommonFields
            values={values}
            set={set}
            withSlug={false}
            withInstruction={false}
            disabled={readOnly}
          />
          <fieldset disabled={readOnly} className="space-y-4">
            <TextAreaField
              label={t('homeAct.steps')}
              hint={t('editor.onePerLine')}
              rows={5}
              value={steps}
              error={missing.steps}
              onChange={(e) => setSteps(e.target.value)}
            />
            <TextAreaField
              label={t('homeAct.materials')}
              hint={t('editor.onePerLine')}
              rows={3}
              value={materials}
              onChange={(e) => setMaterials(e.target.value)}
            />
            <TextAreaField
              label={t('homeAct.safety')}
              hint={t('homeAct.safetyHint')}
              rows={2}
              value={String(values.safety_note ?? '')}
              error={missing.safety}
              onChange={(e) => set('safety_note', e.target.value)}
            />
            <TextField
              className="max-w-xs"
              label={t('editor.duration')}
              type="number"
              min={1}
              max={120}
              value={String(values.duration_minutes ?? 10)}
              onChange={(e) => set('duration_minutes', Number(e.target.value))}
            />
            <MediaField
              label={t('editor.image')}
              kind="image"
              value={(values.image as string) ?? null}
              onChange={(v) => set('image', v)}
            />
          </fieldset>
          {!readOnly && (
            <div className="flex flex-wrap gap-2">
              <Button type="submit" loading={save.isPending} icon={<Save className="size-4" />}>
                {activity ? t('common.save') : t('adminContent.create')}
              </Button>
              {activity?.status === 'draft' && (
                <Button
                  variant="ghost"
                  className="text-danger"
                  icon={<Trash2 className="size-4" />}
                  onClick={del.open}
                >
                  {t('adminContent.deleteDraft')}
                </Button>
              )}
            </div>
          )}
        </form>
      </Card>
      {activity && del.dialog}
    </EditorFrame>
  );
}
