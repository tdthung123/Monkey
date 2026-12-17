import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import {
  Badge,
  Button,
  CardListSkeleton,
  Checkbox,
  ConfirmDialog,
  ErrorState,
  Modal,
  PageHeader,
  SelectField,
  Switch,
  Tabs,
  TextAreaField,
  TextField,
  useToast,
} from '@/design-system';
import { ageText, useAdminAccess } from '@/features/admin/admin-utils';
import { ApiErrorAlert } from '@/features/admin/AdminUi';
import { toApiError } from '@/services/api/errors';
import { adminApi, publicApi } from '@/services/api/endpoints';
import type { AdminCategory, AdminSkill } from '@/services/api/types';

type Tab = 'categories' | 'skills';

/** S-84: learning areas and skills (skills cite the official curriculum, doc 13). */
export function AdminCatalogPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('tab') === 'skills' ? 'skills' : 'categories';
  return (
    <>
      <PageHeader title={t('catalog.title')} description={t('catalog.description')} />
      <Tabs
        label={t('catalog.title')}
        tabs={[
          { key: 'categories' as const, label: t('catalog.categories') },
          { key: 'skills' as const, label: t('catalog.skills') },
        ]}
        value={tab}
        onChange={(key) => setParams({ tab: key }, { replace: true })}
      >
        {tab === 'categories' ? <Categories /> : <Skills />}
      </Tabs>
    </>
  );
}

function useDelete<T extends { id: string }>(
  fn: (id: string) => Promise<unknown>,
  doneMessage: string,
) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [target, setTarget] = useState<T | null>(null);
  const mutation = useMutation({
    mutationFn: (item: T) => fn(item.id),
    onSuccess: () => {
      setTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast({ message: doneMessage, tone: 'success' });
    },
  });
  return { target, setTarget, mutation };
}

function Categories() {
  const { t } = useTranslation();
  const { can } = useAdminAccess();
  const canEdit = can('content_editor');
  const [editing, setEditing] = useState<AdminCategory | 'new' | null>(null);
  const categories = useQuery({ queryKey: ['admin', 'categories'], queryFn: adminApi.categories });
  const del = useDelete<AdminCategory>(adminApi.deleteCategory, t('catalog.deleted'));
  if (categories.isPending) return <CardListSkeleton />;
  if (categories.isError)
    return <ErrorState error={categories.error} onRetry={() => categories.refetch()} />;
  return (
    <div className="space-y-4">
      {canEdit && (
        <Button icon={<Plus className="size-4" />} onClick={() => setEditing('new')}>
          {t('catalog.newCategory')}
        </Button>
      )}
      <ul className="divide-y divide-line rounded-adult border border-line bg-white">
        {[...categories.data]
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((c) => (
            <li key={c.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {c.name} <span className="font-mono text-sm text-ink-soft">({c.code})</span>
                </p>
                <p className="text-sm text-ink-soft">{c.description}</p>
              </div>
              <Badge tone={c.is_active ? 'success' : 'neutral'}>
                {c.is_active ? t('catalog.visible') : t('catalog.hidden')}
              </Badge>
              {canEdit && (
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    icon={<Pencil className="size-4" />}
                    onClick={() => setEditing(c)}
                  >
                    {t('common.edit')}
                  </Button>
                  <Button
                    variant="ghost"
                    className="text-danger"
                    icon={<Trash2 className="size-4" />}
                    onClick={() => {
                      del.mutation.reset();
                      del.setTarget(c);
                    }}
                  >
                    {t('common.delete')}
                  </Button>
                </div>
              )}
            </li>
          ))}
      </ul>
      {editing && (
        <CategoryDialog
          category={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDialog
        open={del.target !== null}
        title={t('catalog.deleteTitle', { name: del.target?.name ?? '' })}
        confirmLabel={t('common.delete')}
        danger
        loading={del.mutation.isPending}
        onConfirm={() => del.target && del.mutation.mutate(del.target)}
        onClose={() => del.setTarget(null)}
      >
        <div className="space-y-3">
          <p>{t('catalog.deleteBody')}</p>
          <ApiErrorAlert error={del.mutation.error} />
        </div>
      </ConfirmDialog>
    </div>
  );
}

function CategoryDialog({ category, onClose }: { category?: AdminCategory; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    code: category?.code ?? '',
    name: category?.name ?? '',
    description: category?.description ?? '',
    icon_key: category?.icon_key ?? '',
    color_token: category?.color_token ?? '',
    sort_order: category?.sort_order ?? 0,
    is_active: category?.is_active ?? true,
  });
  const save = useMutation({
    mutationFn: () => adminApi.saveCategory(form, category?.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] });
      toast({ message: t('common.saved'), tone: 'success' });
      onClose();
    },
  });
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));
  const err = (key: string) => (save.error ? toApiError(save.error).fieldErrors()[key] : undefined);
  return (
    <Modal
      open
      onClose={onClose}
      title={category ? t('catalog.editCategory') : t('catalog.newCategory')}
    >
      <form
        className="space-y-4"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <ApiErrorAlert error={save.error} />
        <TextField
          label={t('catalog.code')}
          hint={t('catalog.codeHint')}
          value={form.code}
          error={err('code')}
          onChange={set('code')}
        />
        <TextField
          label={t('catalog.name')}
          value={form.name}
          error={err('name')}
          onChange={set('name')}
        />
        <TextAreaField
          label={t('catalog.descriptionField')}
          rows={2}
          value={form.description}
          onChange={set('description')}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label={t('catalog.icon')} value={form.icon_key} onChange={set('icon_key')} />
          <TextField
            label={t('catalog.color')}
            value={form.color_token}
            onChange={set('color_token')}
          />
          <TextField
            label={t('catalog.order')}
            type="number"
            min={0}
            value={form.sort_order}
            onChange={(e) => setForm((f) => ({ ...f, sort_order: Number(e.target.value) }))}
          />
        </div>
        <Switch
          label={t('catalog.active')}
          description={t('catalog.activeHint')}
          checked={form.is_active}
          onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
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

function Skills() {
  const { t } = useTranslation();
  const { can } = useAdminAccess();
  const canEdit = can('content_editor');
  const [category, setCategory] = useState('');
  const [editing, setEditing] = useState<AdminSkill | 'new' | null>(null);
  const skills = useQuery({ queryKey: ['admin', 'skills'], queryFn: adminApi.skills });
  const categories = useQuery({ queryKey: ['admin', 'categories'], queryFn: adminApi.categories });
  const del = useDelete<AdminSkill>(adminApi.deleteSkill, t('catalog.deleted'));
  if (skills.isPending) return <CardListSkeleton />;
  if (skills.isError) return <ErrorState error={skills.error} onRetry={() => skills.refetch()} />;
  const catName = (code: string) => categories.data?.find((c) => c.code === code)?.name ?? code;
  const list = skills.data
    .filter((s) => !category || s.category === category)
    .sort((a, b) => a.category.localeCompare(b.category) || a.sort_order - b.sort_order);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <SelectField
          className="min-w-56"
          label={t('homeAct.area')}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          placeholder={t('homeAct.allAreas')}
          options={(categories.data ?? []).map((c) => ({ value: c.code, label: c.name }))}
        />
        {canEdit && (
          <Button icon={<Plus className="size-4" />} onClick={() => setEditing('new')}>
            {t('catalog.newSkill')}
          </Button>
        )}
      </div>
      <ul className="divide-y divide-line rounded-adult border border-line bg-white">
        {list.map((s) => (
          <li key={s.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {s.name} <span className="font-mono text-sm text-ink-soft">({s.code})</span>
              </p>
              <p className="text-sm text-ink-soft">
                {catName(s.category)} ·{' '}
                {t('homeAct.ages', { range: ageText(s.min_age_months, s.max_age_months) })} ·{' '}
                {s.curriculum_items.length > 0
                  ? t('catalog.sources', { count: s.curriculum_items.length })
                  : t('catalog.noSource')}
              </p>
            </div>
            <div className="flex flex-wrap gap-1">
              {!s.is_assessable && <Badge>{t('catalog.participation')}</Badge>}
              {s.is_demo && <Badge tone="warning">{t('adminChildren.demo')}</Badge>}
            </div>
            {canEdit && (
              <div className="flex gap-1">
                <Button
                  variant="ghost"
                  icon={<Pencil className="size-4" />}
                  onClick={() => setEditing(s)}
                >
                  {t('common.edit')}
                </Button>
                <Button
                  variant="ghost"
                  className="text-danger"
                  icon={<Trash2 className="size-4" />}
                  onClick={() => {
                    del.mutation.reset();
                    del.setTarget(s);
                  }}
                >
                  {t('common.delete')}
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {editing && (
        <SkillDialog
          skill={editing === 'new' ? undefined : editing}
          categories={categories.data ?? []}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDialog
        open={del.target !== null}
        title={t('catalog.deleteTitle', { name: del.target?.name ?? '' })}
        confirmLabel={t('common.delete')}
        danger
        loading={del.mutation.isPending}
        onConfirm={() => del.target && del.mutation.mutate(del.target)}
        onClose={() => del.setTarget(null)}
      >
        <div className="space-y-3">
          <p>{t('catalog.deleteBody')}</p>
          <ApiErrorAlert error={del.mutation.error} />
        </div>
      </ConfirmDialog>
    </div>
  );
}

function SkillDialog({
  skill,
  categories,
  onClose,
}: {
  skill?: AdminSkill;
  categories: AdminCategory[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const curriculum = useQuery({
    queryKey: ['public', 'curriculum'],
    queryFn: publicApi.curriculum,
  });
  const [form, setForm] = useState({
    category: skill?.category ?? categories[0]?.code ?? '',
    code: skill?.code ?? '',
    name: skill?.name ?? '',
    description: skill?.description ?? '',
    min_age_months: skill?.min_age_months ?? 36,
    max_age_months: skill?.max_age_months ?? 84,
    is_assessable: skill?.is_assessable ?? true,
    sort_order: skill?.sort_order ?? 0,
    curriculum_items: skill?.curriculum_items ?? [],
  });
  const save = useMutation({
    mutationFn: () => adminApi.saveSkill(form, skill?.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'skills'] });
      toast({ message: t('common.saved'), tone: 'success' });
      onClose();
    },
  });
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));
  const num =
    (key: 'min_age_months' | 'max_age_months' | 'sort_order') =>
    (e: { target: { value: string } }) =>
      setForm((f) => ({ ...f, [key]: Number(e.target.value) }));
  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title={skill ? t('catalog.editSkill') : t('catalog.newSkill')}
    >
      <form
        className="space-y-4"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <ApiErrorAlert error={save.error} />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label={t('homeAct.area')}
            value={form.category}
            onChange={set('category')}
            options={categories.map((c) => ({ value: c.code, label: c.name }))}
          />
          <TextField
            label={t('catalog.code')}
            hint={t('catalog.codeHint')}
            value={form.code}
            onChange={set('code')}
          />
        </div>
        <TextField label={t('catalog.name')} value={form.name} onChange={set('name')} />
        <TextAreaField
          label={t('catalog.descriptionField')}
          rows={2}
          value={form.description}
          onChange={set('description')}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField
            label={t('catalog.minAge')}
            type="number"
            min={30}
            max={84}
            value={form.min_age_months}
            onChange={num('min_age_months')}
          />
          <TextField
            label={t('catalog.maxAge')}
            type="number"
            min={30}
            max={84}
            value={form.max_age_months}
            onChange={num('max_age_months')}
          />
          <TextField
            label={t('catalog.order')}
            type="number"
            min={0}
            value={form.sort_order}
            onChange={num('sort_order')}
          />
        </div>
        <Switch
          label={t('catalog.assessable')}
          description={t('catalog.assessableHint')}
          checked={form.is_assessable}
          onChange={(e) => setForm((f) => ({ ...f, is_assessable: e.target.checked }))}
        />
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">{t('catalog.curriculum')}</legend>
          <p className="text-sm text-ink-soft">{t('catalog.curriculumHint')}</p>
          <div className="max-h-64 space-y-1 overflow-y-auto rounded-adult border border-line p-3">
            {(curriculum.data ?? []).flatMap((source) =>
              source.items.map((item) => (
                <Checkbox
                  key={item.code}
                  label={`${item.code} · ${item.title}`}
                  checked={form.curriculum_items.includes(item.code)}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      curriculum_items: e.target.checked
                        ? [...f.curriculum_items, item.code]
                        : f.curriculum_items.filter((c) => c !== item.code),
                    }))
                  }
                />
              )),
            )}
          </div>
        </fieldset>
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
