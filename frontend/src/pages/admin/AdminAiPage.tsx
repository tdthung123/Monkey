import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CirclePlay, Pencil, Plus, Save, Trash2, XCircle } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Alert,
  Badge,
  Button,
  Card,
  CardListSkeleton,
  ConfirmDialog,
  ErrorState,
  Modal,
  PageHeader,
  SelectField,
  Tabs,
  TextAreaField,
  TextField,
  useToast,
} from '@/design-system';
import { ApiErrorAlert } from '@/features/admin/AdminUi';
import { useAdminAccess } from '@/features/admin/admin-utils';
import { adminApi } from '@/services/api/endpoints';
import { toApiError } from '@/services/api/errors';
import type {
  AIAudience,
  AIPreview,
  AISetting,
  AITemplate,
  AITemplateList,
  ReasonCode,
} from '@/services/api/types';

type Tab = 'templates' | 'settings' | 'preview';
const TEMPLATES_KEY = ['admin', 'ai', 'templates'];
const SETTINGS_KEY = ['admin', 'ai', 'settings'];
const STATUS_TONE = { draft: 'warning', approved: 'success', retired: 'neutral' } as const;

/** S-91: explanation templates, rule thresholds and banned words, and a scenario run. */
export function AdminAiPage() {
  const { t } = useTranslation();
  const { isSuper } = useAdminAccess();
  const [tab, setTab] = useState<Tab>('templates');
  const [previewTemplate, setPreviewTemplate] = useState<AITemplate | null>(null);
  const tabs = [
    { key: 'templates' as const, label: t('aiAdmin.tabTemplates') },
    ...(isSuper
      ? [
          { key: 'settings' as const, label: t('aiAdmin.tabSettings') },
          { key: 'preview' as const, label: t('aiAdmin.tabPreview') },
        ]
      : []),
  ];
  return (
    <>
      <PageHeader title={t('aiAdmin.title')} description={t('aiAdmin.description')} />
      <Tabs tabs={tabs} value={tab} onChange={setTab} label={t('aiAdmin.title')}>
        {tab === 'templates' && (
          <TemplatesTab
            onPreview={
              isSuper
                ? (template) => {
                    setPreviewTemplate(template);
                    setTab('preview');
                  }
                : undefined
            }
          />
        )}
        {tab === 'settings' && isSuper && <SettingsTab />}
        {tab === 'preview' && isSuper && (
          <PreviewTab template={previewTemplate} onClearTemplate={() => setPreviewTemplate(null)} />
        )}
      </Tabs>
    </>
  );
}

// --- Templates ----------------------------------------------------------------------------
function TemplatesTab({ onPreview }: { onPreview?: (template: AITemplate) => void }) {
  const { t } = useTranslation();
  const { can } = useAdminAccess();
  const canEdit = can('content_editor');
  const canReview = can('content_reviewer');
  const toast = useToast();
  const queryClient = useQueryClient();
  const [audience, setAudience] = useState<AIAudience>('parent');
  const [showRetired, setShowRetired] = useState(false);
  const [editing, setEditing] = useState<{ base?: AITemplate; draft?: AITemplate } | null>(null);
  const [deleting, setDeleting] = useState<AITemplate | null>(null);
  const list = useQuery({ queryKey: TEMPLATES_KEY, queryFn: adminApi.aiTemplates });
  const refresh = () => queryClient.invalidateQueries({ queryKey: TEMPLATES_KEY });
  const action = useMutation({
    mutationFn: ({ tpl, act }: { tpl: AITemplate; act: 'approve' | 'retire' }) =>
      adminApi.aiTemplateAction(tpl.id, act),
    onSuccess: (_d, { act }) => {
      void refresh();
      toast({
        message: t(act === 'approve' ? 'aiAdmin.approved' : 'aiAdmin.retired'),
        tone: 'success',
      });
    },
  });
  const remove = useMutation({
    mutationFn: (tpl: AITemplate) => adminApi.deleteAiTemplate(tpl.id),
    onSuccess: () => {
      setDeleting(null);
      void refresh();
      toast({ message: t('aiAdmin.deleted'), tone: 'success' });
    },
  });

  if (list.isPending) return <CardListSkeleton />;
  if (list.isError) return <ErrorState error={list.error} onRetry={() => list.refetch()} />;
  const { reasons, variables, results } = list.data;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        <SelectField
          label={t('aiAdmin.audience')}
          value={audience}
          onChange={(e) => setAudience(e.target.value as AIAudience)}
          options={[
            { value: 'parent', label: t('aiAdmin.audienceParent') },
            { value: 'child', label: t('aiAdmin.audienceChild') },
          ]}
        />
        <label className="flex items-center gap-2 pb-3 text-sm">
          <input
            type="checkbox"
            checked={showRetired}
            onChange={(e) => setShowRetired(e.target.checked)}
          />
          {t('aiAdmin.showRetired')}
        </label>
      </div>
      <ApiErrorAlert error={action.error} />
      <ul className="space-y-4">
        {reasons.map((reason) => {
          const rows = results.filter(
            (r) =>
              r.reason_code === reason.code &&
              r.audience === audience &&
              (showRetired || r.status !== 'retired'),
          );
          const current = rows.find((r) => r.status === 'approved');
          return (
            <li key={reason.code}>
              <Card className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="font-bold">{reason.label}</h2>
                    <p className="text-xs text-ink-soft">{reason.code}</p>
                  </div>
                  {canEdit && (
                    <Button
                      variant="secondary"
                      icon={<Plus className="size-4" />}
                      onClick={() =>
                        setEditing({ base: current ?? rows[0] ?? undefined, draft: undefined })
                      }
                      aria-label={t('aiAdmin.newVersionFor', { reason: reason.label })}
                    >
                      {t('aiAdmin.newVersion')}
                    </Button>
                  )}
                </div>
                {!current && <Alert tone="warning">{t('aiAdmin.noApproved')}</Alert>}
                {rows.map((row) => (
                  <div key={row.id} className="rounded-adult border border-line p-3">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <Badge tone={STATUS_TONE[row.status]}>
                        {t(`aiAdmin.status.${row.status}`)}
                      </Badge>
                      <span className="text-xs text-ink-soft">
                        {t('aiAdmin.version', { n: row.version })}
                      </span>
                    </div>
                    <p className="break-words whitespace-pre-wrap">{row.template_text}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {row.status === 'draft' && canEdit && (
                        <>
                          <Button
                            variant="ghost"
                            icon={<Pencil className="size-4" />}
                            onClick={() => setEditing({ draft: row })}
                          >
                            {t('common.edit')}
                          </Button>
                          <Button
                            variant="ghost"
                            className="text-danger"
                            icon={<Trash2 className="size-4" />}
                            onClick={() => setDeleting(row)}
                          >
                            {t('common.delete')}
                          </Button>
                        </>
                      )}
                      {row.status === 'draft' && onPreview && (
                        <Button
                          variant="ghost"
                          icon={<CirclePlay className="size-4" />}
                          onClick={() => onPreview(row)}
                        >
                          {t('aiAdmin.tryDraft')}
                        </Button>
                      )}
                      {row.status === 'draft' && canReview && (
                        <Button
                          variant="secondary"
                          icon={<Check className="size-4" />}
                          loading={action.isPending && action.variables?.tpl.id === row.id}
                          onClick={() => action.mutate({ tpl: row, act: 'approve' })}
                        >
                          {t('aiAdmin.approve')}
                        </Button>
                      )}
                      {row.status === 'approved' && canReview && (
                        <Button
                          variant="ghost"
                          icon={<XCircle className="size-4" />}
                          loading={action.isPending && action.variables?.tpl.id === row.id}
                          onClick={() => action.mutate({ tpl: row, act: 'retire' })}
                        >
                          {t('aiAdmin.retire')}
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </Card>
            </li>
          );
        })}
      </ul>
      {editing && (
        <TemplateDialog
          audience={audience}
          base={editing.base}
          draft={editing.draft}
          reasons={reasons}
          variables={variables}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void refresh();
          }}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        title={t('aiAdmin.deleteTitle')}
        confirmLabel={t('common.delete')}
        danger
        loading={remove.isPending}
        error={remove.error ? toApiError(remove.error).message : null}
        onConfirm={() => deleting && remove.mutate(deleting)}
        onClose={() => setDeleting(null)}
      >
        {t('aiAdmin.deleteBody')}
      </ConfirmDialog>
    </div>
  );
}

function TemplateDialog({
  audience,
  base,
  draft,
  reasons,
  variables,
  onClose,
  onSaved,
}: {
  audience: AIAudience;
  base?: AITemplate;
  draft?: AITemplate;
  reasons: AITemplateList['reasons'];
  variables: AITemplateList['variables'];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const source = draft ?? base;
  const [reason, setReason] = useState<ReasonCode>(source?.reason_code ?? reasons[0].code);
  const [text, setText] = useState(source?.template_text ?? '');
  const [error, setError] = useState('');
  const save = useMutation({
    mutationFn: () =>
      draft
        ? adminApi.updateAiTemplate(draft.id, text.trim())
        : adminApi.createAiTemplate({ reason_code: reason, audience, template_text: text.trim() }),
    onSuccess: () => {
      toast({ message: t('aiAdmin.savedDraft'), tone: 'success' });
      onSaved();
    },
  });
  const insert = (name: string) => setText((v) => `${v}{${name}}`);
  return (
    <Modal open onClose={onClose} title={draft ? t('aiAdmin.editDraft') : t('aiAdmin.newVersion')}>
      <form
        className="space-y-4"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          if (!text.trim()) {
            setError(t('aiAdmin.textRequired'));
            return;
          }
          setError('');
          save.mutate();
        }}
      >
        <ApiErrorAlert error={save.error} />
        <SelectField
          label={t('aiAdmin.reason')}
          value={reason}
          disabled={!!source}
          onChange={(e) => setReason(e.target.value as ReasonCode)}
          options={reasons.map((r) => ({ value: r.code, label: r.label }))}
        />
        <TextAreaField
          label={t('aiAdmin.text')}
          hint={t('aiAdmin.textHint')}
          rows={4}
          maxLength={600}
          value={text}
          error={error}
          onChange={(e) => setText(e.target.value)}
        />
        <div>
          <p className="mb-2 text-sm font-semibold">{t('aiAdmin.variables')}</p>
          <ul className="flex flex-wrap gap-2">
            {variables.map((v) => (
              <li key={v.name}>
                <button
                  type="button"
                  title={v.label}
                  onClick={() => insert(v.name)}
                  className="rounded-full bg-mist px-3 py-1 font-mono text-xs hover:bg-sky-50"
                >
                  {`{${v.name}}`}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-ink-soft">{t('aiAdmin.reviewNote')}</p>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" loading={save.isPending} icon={<Save className="size-4" />}>
            {t('aiAdmin.saveDraft')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// --- Settings -----------------------------------------------------------------------------
function withoutKey(record: Record<string, string>, key: string) {
  const next = { ...record };
  delete next[key];
  return next;
}

function asText(value: unknown): string {
  if (Array.isArray(value)) return value.join('\n');
  if (value && typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function parseValue(setting: AISetting, text: string): unknown {
  if (Array.isArray(setting.default)) {
    return text
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (setting.default && typeof setting.default === 'object') {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return text;
    }
  }
  return text.trim() === '' ? text : Number(text);
}

function SettingsTab() {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const settings = useQuery({ queryKey: SETTINGS_KEY, queryFn: adminApi.aiSettings });
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<{ key: string; result: AIPreview } | null>(null);
  const save = useMutation({
    mutationFn: (s: AISetting) => adminApi.setAiSetting(s.key, parseValue(s, drafts[s.key])),
    onSuccess: (data, s) => {
      queryClient.setQueryData(SETTINGS_KEY, data);
      setDrafts((d) => withoutKey(d, s.key));
      toast({ message: t('aiAdmin.settingSaved'), tone: 'success' });
    },
  });
  const tryIt = useMutation({
    mutationFn: (s: AISetting) =>
      adminApi.aiPreview({ settings: { [s.key]: parseValue(s, drafts[s.key]) } }),
    onSuccess: (result, s) => setPreview({ key: s.key, result }),
  });

  if (settings.isPending) return <CardListSkeleton />;
  if (settings.isError)
    return <ErrorState error={settings.error} onRetry={() => settings.refetch()} />;
  return (
    <div className="space-y-4">
      <Alert tone="info">{t('aiAdmin.settingsNote')}</Alert>
      <ApiErrorAlert error={save.error ?? tryIt.error} />
      <ul className="space-y-3">
        {settings.data.results.map((s) => {
          const changed = s.key in drafts;
          const value = changed ? drafts[s.key] : asText(s.value);
          const multiline = Array.isArray(s.default);
          const field = {
            label: s.label,
            hint: t('aiAdmin.settingMeta', {
              version: s.version,
              defaultValue: Array.isArray(s.default)
                ? t('aiAdmin.defaultTerms', { count: s.default.length })
                : asText(s.default),
            }),
            value,
            onChange: (e: { target: { value: string } }) =>
              setDrafts((d) => ({ ...d, [s.key]: e.target.value })),
          };
          return (
            <li key={s.key}>
              <Card className="space-y-3 p-4 sm:p-4">
                {multiline ? (
                  <TextAreaField rows={6} {...field} />
                ) : (
                  <TextField
                    {...field}
                    inputMode={typeof s.default === 'number' ? 'decimal' : undefined}
                    className="max-w-md"
                  />
                )}
                {changed && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      icon={<CirclePlay className="size-4" />}
                      loading={tryIt.isPending && tryIt.variables?.key === s.key}
                      onClick={() => tryIt.mutate(s)}
                    >
                      {t('aiAdmin.tryFirst')}
                    </Button>
                    <Button
                      icon={<Save className="size-4" />}
                      loading={save.isPending && save.variables?.key === s.key}
                      onClick={() => save.mutate(s)}
                    >
                      {t('aiAdmin.applySetting')}
                    </Button>
                    <Button variant="ghost" onClick={() => setDrafts((d) => withoutKey(d, s.key))}>
                      {t('common.cancel')}
                    </Button>
                  </div>
                )}
                {preview?.key === s.key && <PreviewSummary result={preview.result} />}
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// --- Preview ------------------------------------------------------------------------------
function PreviewSummary({ result }: { result: AIPreview }) {
  const { t } = useTranslation();
  const failed = result.scenarios.filter((s) => !s.passed);
  return (
    <Alert tone={result.passed ? 'success' : 'danger'}>
      <p className="font-semibold">
        {result.passed
          ? t('aiAdmin.allPassed', { count: result.scenarios.length })
          : t('aiAdmin.someFailed', { count: failed.length })}
      </p>
      {failed.length > 0 && (
        <ul className="mt-1 list-disc pl-5">
          {failed.map((s) => (
            <li key={s.key}>
              {s.title}: {s.problems.join(' ')}
            </li>
          ))}
        </ul>
      )}
    </Alert>
  );
}

function PreviewTab({
  template,
  onClearTemplate,
}: {
  template: AITemplate | null;
  onClearTemplate: () => void;
}) {
  const { t } = useTranslation();
  const run = useMutation({
    mutationFn: () => adminApi.aiPreview(template ? { template_id: template.id } : {}),
  });
  return (
    <div className="space-y-4">
      <p className="text-ink-soft">{t('aiAdmin.previewIntro')}</p>
      {template && (
        <Alert tone="info">
          <p>{t('aiAdmin.previewWithDraft', { text: template.template_text })}</p>
          <button type="button" className="font-semibold underline" onClick={onClearTemplate}>
            {t('aiAdmin.previewWithoutDraft')}
          </button>
        </Alert>
      )}
      <Button
        icon={<CirclePlay className="size-4" />}
        loading={run.isPending}
        onClick={() => run.mutate()}
      >
        {t('aiAdmin.runPreview')}
      </Button>
      <ApiErrorAlert error={run.error} />
      {run.data && (
        <>
          <PreviewSummary result={run.data} />
          <ul className="space-y-4">
            {run.data.scenarios.map((s) => (
              <li key={s.key}>
                <Card className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={s.passed ? 'success' : 'danger'}>
                      {s.passed ? t('aiAdmin.pass') : t('aiAdmin.fail')}
                    </Badge>
                    <h3 className="font-bold">{s.title}</h3>
                  </div>
                  {s.problems.length > 0 && (
                    <ul className="list-disc pl-5 text-sm text-danger">
                      {s.problems.map((p) => (
                        <li key={p}>{p}</li>
                      ))}
                    </ul>
                  )}
                  <div className="relative overflow-x-auto">
                    <table className="w-full min-w-[36rem] text-left text-sm">
                      <caption className="sr-only">
                        {t('aiAdmin.parentList', { title: s.title })}
                      </caption>
                      <thead className="text-ink-soft">
                        <tr>
                          <th className="py-1 pr-3">{t('aiAdmin.colReason')}</th>
                          <th className="py-1 pr-3">{t('aiAdmin.colTarget')}</th>
                          <th className="py-1 pr-3">{t('aiAdmin.colExplanation')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {s.parent.map((r) => (
                          <tr key={r.target_id} className="border-t border-line align-top">
                            <td className="py-2 pr-3 font-mono text-xs">{r.reason_code}</td>
                            <td className="py-2 pr-3">{r.target_title}</td>
                            <td className="py-2 pr-3">
                              {r.explanation}
                              {r.explanation_source === 'fallback' && (
                                <Badge tone="warning">{t('aiAdmin.fallback')}</Badge>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="text-sm text-ink-soft">
                    {t('aiAdmin.childList')}: {s.child.map((r) => r.target_title).join(', ')}
                  </p>
                </Card>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
