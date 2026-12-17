import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, Trash2, Upload } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Badge,
  Button,
  Card,
  CardListSkeleton,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Modal,
  PageHeader,
  Pager,
  SelectField,
  TextField,
  useToast,
} from '@/design-system';
import { ApiErrorAlert } from '@/features/admin/AdminUi';
import { useAdminAccess } from '@/features/admin/admin-utils';
import { formatDateTime } from '@/lib/format';
import { adminApi } from '@/services/api/endpoints';
import type { AdminMedia } from '@/services/api/types';

const MAX_BYTES = 5 * 1024 * 1024;
const kb = (n: number) => `${Math.max(1, Math.round(n / 1024))} KB`;

/** S-90: media library (upload with licence, preview, where used, delete unused). */
export function AdminMediaPage() {
  const { t } = useTranslation();
  const { can } = useAdminAccess();
  const [kind, setKind] = useState('');
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [uploading, setUploading] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  const list = useQuery({
    queryKey: ['admin', 'media', kind, search, page],
    queryFn: () => adminApi.media({ kind: kind || undefined, search: search || undefined, page }),
  });
  return (
    <>
      <PageHeader
        title={t('media.title')}
        description={t('media.description')}
        actions={
          can('content_editor') && (
            <Button icon={<Upload className="size-4" />} onClick={() => setUploading(true)}>
              {t('media.upload')}
            </Button>
          )
        }
      />
      <form
        role="search"
        className="mb-5 grid gap-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          setPage(1);
          setSearch(text.trim());
        }}
      >
        <SelectField
          label={t('media.kind')}
          value={kind}
          onChange={(e) => {
            setPage(1);
            setKind(e.target.value);
          }}
          placeholder={t('media.allKinds')}
          options={[
            { value: 'image', label: t('media.image') },
            { value: 'audio', label: t('media.audio') },
          ]}
        />
        <TextField
          label={t('media.search')}
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <Button type="submit" variant="secondary" icon={<Search className="size-4" />}>
          {t('homeAct.searchButton')}
        </Button>
      </form>
      {list.isPending && <CardListSkeleton className="sm:grid-cols-3" />}
      {list.isError && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
      {list.isSuccess && list.data.results.length === 0 && (
        <EmptyState title={t('media.emptyTitle')} description={t('media.empty')} />
      )}
      {list.isSuccess && list.data.results.length > 0 && (
        <>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.data.results.map((m) => (
              <li key={m.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => setOpened(m.id)}
                  className="block h-full w-full rounded-adult text-left focus-visible:ring-3 focus-visible:ring-brand/30"
                >
                  <Card className="h-full space-y-2 p-3 hover:shadow-md sm:p-4">
                    {m.kind === 'image' ? (
                      <img
                        src={m.url}
                        alt={m.alt_text}
                        className="h-32 w-full rounded bg-mist object-contain"
                      />
                    ) : (
                      <span className="flex h-32 items-center justify-center rounded bg-mist text-ink-soft">
                        {t('media.audio')} ·{' '}
                        {m.duration_ms ? `${(m.duration_ms / 1000).toFixed(1)} s` : ''}
                      </span>
                    )}
                    <span className="block truncate font-semibold">
                      {m.alt_text || t('media.noAlt')}
                    </span>
                    <span className="block truncate text-xs text-ink-soft">
                      {m.mime_type} · {kb(m.size_bytes)}
                    </span>
                    {m.is_demo && <Badge tone="warning">{t('adminChildren.demo')}</Badge>}
                  </Card>
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-4">
            <Pager
              page={page}
              hasPrevious={!!list.data.previous}
              hasNext={!!list.data.next}
              onChange={setPage}
            />
          </div>
        </>
      )}
      {uploading && (
        <UploadDialog
          onClose={(existingId) => {
            setUploading(false);
            if (existingId) setOpened(existingId);
          }}
        />
      )}
      {opened && (
        <MediaDetailDialog
          id={opened}
          canDelete={can('content_editor')}
          onClose={() => setOpened(null)}
        />
      )}
    </>
  );
}

function UploadDialog({ onClose }: { onClose: (existingId?: string) => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [kind, setKind] = useState<'image' | 'audio'>('image');
  const [license, setLicense] = useState('');
  const [alt, setAlt] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const upload = useMutation({
    mutationFn: async () => {
      const form = new FormData();
      form.append('file', file!);
      form.append('kind', kind);
      form.append('license_note', license.trim());
      if (alt.trim()) form.append('alt_text', alt.trim());
      if (kind === 'audio') {
        const ms = await audioDuration(file!);
        if (ms) form.append('duration_ms', String(ms));
      }
      return adminApi.uploadMedia(form);
    },
    onSuccess: (asset) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'media'] });
      if (asset.reused) {
        // The same file is already in the library: the server keeps the existing
        // asset (and its description), so show that one instead of a "new" upload.
        toast({ message: t('media.reused'), tone: 'info' });
        onClose(asset.id);
        return;
      }
      toast({ message: t('media.uploaded'), tone: 'success' });
      onClose();
    },
  });
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!file) next.file = t('media.pickFile');
    else if (file.size > MAX_BYTES) next.file = t('media.tooBig');
    if (!license.trim()) next.license = t('media.licenseRequired');
    if (kind === 'image' && !alt.trim()) next.alt = t('media.altRequired');
    setErrors(next);
    if (Object.keys(next).length === 0) upload.mutate();
  };
  return (
    <Modal open onClose={onClose} title={t('media.upload')}>
      <form className="space-y-4" onSubmit={onSubmit} noValidate>
        <ApiErrorAlert error={upload.error} />
        <SelectField
          label={t('media.kind')}
          value={kind}
          onChange={(e) => setKind(e.target.value as 'image' | 'audio')}
          options={[
            { value: 'image', label: t('media.image') },
            { value: 'audio', label: t('media.audio') },
          ]}
        />
        <div className="space-y-1.5">
          <label htmlFor="media-file" className="block text-sm font-semibold">
            {t('media.file')}
          </label>
          <input
            id="media-file"
            type="file"
            accept={
              kind === 'image' ? 'image/png,image/webp,image/svg+xml' : 'audio/mpeg,audio/ogg'
            }
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full text-sm file:mr-3 file:min-h-11 file:rounded-adult file:border-0 file:bg-brand-50 file:px-4 file:font-semibold file:text-brand"
            aria-describedby="media-file-hint"
          />
          <p id="media-file-hint" className="text-sm text-ink-soft">
            {t('media.fileHint')}
          </p>
          {errors.file && <p className="text-sm text-danger">{errors.file}</p>}
        </div>
        <TextField
          label={t('media.license')}
          hint={t('media.licenseHint')}
          maxLength={255}
          value={license}
          error={errors.license}
          onChange={(e) => setLicense(e.target.value)}
        />
        <TextField
          label={t('media.alt')}
          hint={t('media.altHint')}
          maxLength={200}
          value={alt}
          error={errors.alt}
          onChange={(e) => setAlt(e.target.value)}
        />
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => onClose()}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" loading={upload.isPending} icon={<Upload className="size-4" />}>
            {t('media.uploadButton')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** Reads an audio file's length in the browser (the server stores it for the player). */
function audioDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    const done = (value: number | null) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    audio.onloadedmetadata = () =>
      done(Number.isFinite(audio.duration) ? Math.round(audio.duration * 1000) : null);
    audio.onerror = () => done(null);
    audio.src = url;
  });
}

function MediaDetailDialog({
  id,
  canDelete,
  onClose,
}: {
  id: string;
  canDelete: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const media = useQuery({
    queryKey: ['admin', 'media-detail', id],
    queryFn: () => adminApi.mediaDetail(id),
  });
  const remove = useMutation({
    mutationFn: () => adminApi.deleteMedia(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'media'] });
      toast({ message: t('media.deleted'), tone: 'success' });
      onClose();
    },
  });
  const m: AdminMedia | undefined = media.data;
  const used = m?.used_by ?? [];
  return (
    <Modal open onClose={onClose} title={m?.alt_text || t('media.detail')}>
      {media.isError && <ErrorState error={media.error} onRetry={() => media.refetch()} />}
      {m && (
        <div className="space-y-4">
          {m.kind === 'image' ? (
            <img
              src={m.url}
              alt={m.alt_text}
              className="max-h-72 w-full rounded bg-mist object-contain"
            />
          ) : (
            <audio controls src={m.url} className="w-full" />
          )}
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-ink-soft">{t('media.license')}</dt>
            <dd>{m.license_note}</dd>
            <dt className="text-ink-soft">{t('media.format')}</dt>
            <dd>
              {m.mime_type} · {kb(m.size_bytes)}
            </dd>
            <dt className="text-ink-soft">{t('media.uploadedAt')}</dt>
            <dd>{formatDateTime(m.created_at)}</dd>
            <dt className="text-ink-soft">{t('media.id')}</dt>
            <dd className="font-mono text-xs break-all">{m.id}</dd>
          </dl>
          <div>
            <p className="font-semibold">{t('media.usedBy', { count: used.length })}</p>
            {used.length > 0 && (
              <ul className="list-disc pl-5 text-sm">
                {used.map((u) => (
                  <li key={`${u.type}-${u.id}`}>
                    {t(`media.useType.${u.type}`, { defaultValue: u.type })}: {u.title}
                  </li>
                ))}
              </ul>
            )}
          </div>
          {canDelete && used.length === 0 && (
            <Button
              variant="ghost"
              className="text-danger"
              icon={<Trash2 className="size-4" />}
              onClick={() => setConfirming(true)}
            >
              {t('common.delete')}
            </Button>
          )}
          {canDelete && used.length > 0 && (
            <p className="text-sm text-ink-soft">{t('media.inUse')}</p>
          )}
        </div>
      )}
      <ConfirmDialog
        open={confirming}
        title={t('media.deleteTitle')}
        confirmLabel={t('common.delete')}
        danger
        loading={remove.isPending}
        onConfirm={() => remove.mutate()}
        onClose={() => setConfirming(false)}
      >
        <div className="space-y-3">
          <p>{t('media.deleteBody')}</p>
          <ApiErrorAlert error={remove.error} />
        </div>
      </ConfirmDialog>
    </Modal>
  );
}
