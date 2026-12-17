import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import {
  Button,
  CardListSkeleton,
  ConfirmDialog,
  ErrorState,
  Modal,
  PageHeader,
  SelectField,
  TextAreaField,
  TextField,
  useToast,
} from '@/design-system';
import { ApiErrorAlert, MediaField } from '@/features/admin/AdminUi';
import { useAdminAccess } from '@/features/admin/admin-utils';
import { adminApi } from '@/services/api/endpoints';
import type { AdminEmotion, AdminEmotionActivity, AdminLesson } from '@/services/api/types';

const KINDS = ['story', 'situation', 'recognition', 'behavior_tip'] as const;

/** S-87: emotions (fixed list from the curriculum; texts and media editable) and the
 * emotion details of lessons in the Emotions area. */
export function AdminEmotionsPage() {
  const { t } = useTranslation();
  const { can } = useAdminAccess();
  const canEdit = can('content_editor');
  const toast = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<AdminEmotion | null>(null);
  const [linking, setLinking] = useState<AdminEmotionActivity | 'new' | null>(null);
  const [unlinking, setUnlinking] = useState<AdminEmotionActivity | null>(null);
  const emotions = useQuery({ queryKey: ['admin', 'emotions'], queryFn: adminApi.emotions });
  const links = useQuery({
    queryKey: ['admin', 'emotion-activities'],
    queryFn: adminApi.emotionActivities,
  });
  const lessons = useQuery({
    queryKey: ['admin', 'lessons', 'emotions-area'],
    queryFn: () => adminApi.contentList<AdminLesson>('lessons', { page_size: 100 }),
  });
  const skills = useQuery({ queryKey: ['admin', 'skills'], queryFn: adminApi.skills });
  // Only non-assessed skills of the Emotions area can carry emotion details (model rule).
  const emotionSkills = new Set(
    (skills.data ?? [])
      .filter((s) => s.category === 'emotions' && !s.is_assessable)
      .map((s) => s.code),
  );
  const unlink = useMutation({
    mutationFn: (a: AdminEmotionActivity) => adminApi.deleteEmotionActivity(a.lesson),
    onSuccess: () => {
      setUnlinking(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'emotion-activities'] });
      toast({ message: t('emotionsAdmin.unlinked'), tone: 'success' });
    },
  });
  const lessonTitle = (id: string) => lessons.data?.results.find((l) => l.id === id)?.title ?? id;
  const emotionName = (code: string) => emotions.data?.find((e) => e.code === code)?.name ?? code;

  return (
    <>
      <PageHeader title={t('emotionsAdmin.title')} description={t('emotionsAdmin.description')} />
      <section aria-labelledby="emotions-list" className="mb-8 space-y-3">
        <h2 id="emotions-list" className="text-lg font-bold">
          {t('emotionsAdmin.emotions')}
        </h2>
        {emotions.isPending && <CardListSkeleton />}
        {emotions.isError && (
          <ErrorState error={emotions.error} onRetry={() => emotions.refetch()} />
        )}
        {emotions.isSuccess && (
          <ul className="divide-y divide-line rounded-adult border border-line bg-white">
            {[...emotions.data]
              .sort((a, b) => a.sort_order - b.sort_order)
              .map((e) => (
                <li key={e.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {e.name} <span className="font-mono text-sm text-ink-soft">({e.code})</span>
                    </p>
                    <p className="text-sm text-ink-soft">{e.description}</p>
                  </div>
                  {canEdit && (
                    <Button
                      variant="ghost"
                      icon={<Pencil className="size-4" />}
                      onClick={() => setEditing(e)}
                    >
                      {t('common.edit')}
                    </Button>
                  )}
                </li>
              ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="emotion-links" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="emotion-links" className="text-lg font-bold">
            {t('emotionsAdmin.links')}
          </h2>
          {canEdit && (
            <Button icon={<Plus className="size-4" />} onClick={() => setLinking('new')}>
              {t('emotionsAdmin.addLink')}
            </Button>
          )}
        </div>
        <p className="text-sm text-ink-soft">{t('emotionsAdmin.linksHint')}</p>
        {links.isPending && <CardListSkeleton />}
        {links.isError && <ErrorState error={links.error} onRetry={() => links.refetch()} />}
        {links.isSuccess && links.data.length === 0 && (
          <p className="text-ink-soft">{t('emotionsAdmin.noLinks')}</p>
        )}
        {links.isSuccess && links.data.length > 0 && (
          <ul className="divide-y divide-line rounded-adult border border-line bg-white">
            {links.data.map((a) => (
              <li key={a.lesson} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <Link
                    to={`/quan-tri/bai-hoc/${a.lesson}`}
                    className="font-semibold text-brand hover:underline"
                  >
                    {lessonTitle(a.lesson)}
                  </Link>
                  <p className="text-sm text-ink-soft">
                    {emotionName(a.emotion)} · {t(`emotionsAdmin.kind.${a.activity_kind}`)}
                  </p>
                  {a.positive_behavior_tip && <p className="text-sm">{a.positive_behavior_tip}</p>}
                </div>
                {canEdit && (
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      icon={<Pencil className="size-4" />}
                      onClick={() => setLinking(a)}
                    >
                      {t('common.edit')}
                    </Button>
                    <Button
                      variant="ghost"
                      className="text-danger"
                      icon={<Trash2 className="size-4" />}
                      onClick={() => {
                        unlink.reset();
                        setUnlinking(a);
                      }}
                    >
                      {t('common.delete')}
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {editing && <EmotionDialog emotion={editing} onClose={() => setEditing(null)} />}
      {linking && (
        <LinkDialog
          link={linking === 'new' ? undefined : linking}
          emotions={emotions.data ?? []}
          lessons={(lessons.data?.results ?? []).filter((l) => emotionSkills.has(l.skill))}
          taken={new Set((links.data ?? []).map((l) => l.lesson))}
          onClose={() => setLinking(null)}
        />
      )}
      <ConfirmDialog
        open={unlinking !== null}
        title={t('emotionsAdmin.unlinkTitle')}
        confirmLabel={t('common.delete')}
        danger
        loading={unlink.isPending}
        onConfirm={() => unlinking && unlink.mutate(unlinking)}
        onClose={() => setUnlinking(null)}
      >
        <div className="space-y-3">
          <p>{t('emotionsAdmin.unlinkBody')}</p>
          <ApiErrorAlert error={unlink.error} />
        </div>
      </ConfirmDialog>
    </>
  );
}

function EmotionDialog({ emotion, onClose }: { emotion: AdminEmotion; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    name: emotion.name,
    description: emotion.description,
    image: emotion.image,
    audio: emotion.audio,
    sort_order: emotion.sort_order,
  });
  const save = useMutation({
    mutationFn: () => adminApi.saveEmotion(emotion.id, form),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'emotions'] });
      toast({ message: t('common.saved'), tone: 'success' });
      onClose();
    },
  });
  return (
    <Modal open onClose={onClose} title={t('emotionsAdmin.editEmotion', { name: emotion.name })}>
      <form
        className="space-y-4"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <ApiErrorAlert error={save.error} />
        <p className="text-sm text-ink-soft">{t('emotionsAdmin.codeFixed')}</p>
        <TextField
          label={t('catalog.name')}
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
        />
        <TextAreaField
          label={t('catalog.descriptionField')}
          rows={2}
          value={form.description}
          onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
        />
        <TextField
          label={t('catalog.order')}
          type="number"
          min={0}
          value={String(form.sort_order)}
          onChange={(e) => setForm((f) => ({ ...f, sort_order: Number(e.target.value) }))}
        />
        <MediaField
          label={t('editor.image')}
          kind="image"
          value={form.image}
          onChange={(v) => setForm((f) => ({ ...f, image: v }))}
        />
        <MediaField
          label={t('editor.audio')}
          kind="audio"
          value={form.audio}
          onChange={(v) => setForm((f) => ({ ...f, audio: v }))}
        />
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>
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

function LinkDialog({
  link,
  emotions,
  lessons,
  taken,
  onClose,
}: {
  link?: AdminEmotionActivity;
  emotions: AdminEmotion[];
  lessons: AdminLesson[];
  taken: Set<string>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<AdminEmotionActivity>(
    link ?? {
      lesson: '',
      emotion: emotions[0]?.code ?? '',
      activity_kind: 'story',
      positive_behavior_tip: '',
    },
  );
  const save = useMutation({
    mutationFn: () => adminApi.saveEmotionActivity(form, !!link),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'emotion-activities'] });
      toast({ message: t('common.saved'), tone: 'success' });
      onClose();
    },
  });
  const options = lessons.filter((l) => link?.lesson === l.id || !taken.has(l.id));
  return (
    <Modal
      open
      onClose={onClose}
      title={link ? t('emotionsAdmin.editLink') : t('emotionsAdmin.addLink')}
    >
      <form
        className="space-y-4"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <ApiErrorAlert error={save.error} />
        <SelectField
          label={t('emotionsAdmin.lesson')}
          hint={t('emotionsAdmin.lessonHint')}
          disabled={!!link}
          value={form.lesson}
          placeholder={t('emotionsAdmin.pickLesson')}
          onChange={(e) => setForm((f) => ({ ...f, lesson: e.target.value }))}
          options={options.map((l) => ({ value: l.id, label: `${l.title} (${l.skill})` }))}
        />
        <SelectField
          label={t('emotionsAdmin.emotion')}
          value={form.emotion}
          onChange={(e) => setForm((f) => ({ ...f, emotion: e.target.value }))}
          options={emotions.map((e) => ({ value: e.code, label: e.name }))}
        />
        <SelectField
          label={t('emotionsAdmin.kindLabel')}
          value={form.activity_kind}
          onChange={(e) =>
            setForm((f) => ({
              ...f,
              activity_kind: e.target.value as AdminEmotionActivity['activity_kind'],
            }))
          }
          options={KINDS.map((k) => ({ value: k, label: t(`emotionsAdmin.kind.${k}`) }))}
        />
        <TextAreaField
          label={t('emotionsAdmin.tip')}
          rows={3}
          value={form.positive_behavior_tip}
          onChange={(e) => setForm((f) => ({ ...f, positive_behavior_tip: e.target.value }))}
        />
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>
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
