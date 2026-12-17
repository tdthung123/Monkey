import { useQuery } from '@tanstack/react-query';
import { ImageIcon, Music, Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Alert,
  Badge,
  Button,
  CardListSkeleton,
  EmptyState,
  ErrorState,
  Modal,
  Pager,
  TextField,
} from '@/design-system';
import { toApiError } from '@/services/api/errors';
import { adminApi } from '@/services/api/endpoints';
import type { AdminMedia, ContentStatus } from '@/services/api/types';

import { STATUS_TONE, flattenDetails } from './admin-utils';

export function StatusBadge({ status }: { status: ContentStatus }) {
  const { t } = useTranslation();
  return <Badge tone={STATUS_TONE[status]}>{t(`contentStatus.${status}`)}</Badge>;
}

/** An API error with every validation message the server sent (configs can have several). */
export function ApiErrorAlert({ error }: { error: unknown }) {
  const ref = useRef<HTMLDivElement>(null);
  // Long editor forms put the alert above the fold: bring it into view when it appears.
  useEffect(() => {
    if (error) ref.current?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  }, [error]);
  if (!error) return null;
  const apiError = toApiError(error);
  const lines = flattenDetails(apiError.details);
  return (
    <div ref={ref}>
      <Alert tone="danger">
        <p className="font-semibold">{apiError.message}</p>
        {lines.length > 0 && (
          <ul className="mt-1 list-disc pl-5">
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}
      </Alert>
    </div>
  );
}

function MediaPreview({ media }: { media: AdminMedia }) {
  return media.kind === 'image' ? (
    <img
      src={media.url}
      alt={media.alt_text}
      className="h-20 w-28 rounded bg-mist object-contain"
    />
  ) : (
    <audio controls src={media.url} className="w-56" preload="none" />
  );
}

/** Choose a file from the media library (S-90) for a field that stores a media id. */
export function MediaPicker({
  open,
  kind,
  onClose,
  onPick,
}: {
  open: boolean;
  kind: 'image' | 'audio';
  onClose: () => void;
  onPick: (media: AdminMedia) => void;
}) {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const list = useQuery({
    queryKey: ['admin', 'media', kind, search, page],
    queryFn: () => adminApi.media({ kind, search: search || undefined, page }),
    enabled: open,
  });
  return (
    <Modal open={open} onClose={onClose} size="xl" title={t('media.pickTitle')}>
      <form
        role="search"
        className="mb-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setSearch(text.trim());
        }}
      >
        <TextField
          label={t('media.search')}
          className="flex-1"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <Button
          type="submit"
          variant="secondary"
          className="self-end"
          icon={<Search className="size-4" />}
        >
          {t('homeAct.searchButton')}
        </Button>
      </form>
      {list.isPending && <CardListSkeleton />}
      {list.isError && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
      {list.isSuccess && list.data.results.length === 0 && (
        <EmptyState title={t('media.emptyTitle')} description={t('media.pickEmpty')} />
      )}
      {list.isSuccess && list.data.results.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {list.data.results.map((m) => (
            <li key={m.id} className="min-w-0">
              <button
                type="button"
                onClick={() => onPick(m)}
                className="flex w-full items-center gap-3 rounded-adult border border-line p-3 text-left hover:border-brand focus-visible:ring-3 focus-visible:ring-brand/30"
              >
                <MediaPreview media={m} />
                <span className="min-w-0 text-sm">
                  <span className="block font-semibold">{m.alt_text || t('media.noAlt')}</span>
                  <span className="block truncate text-ink-soft">{m.license_note}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {list.isSuccess && (
        <div className="mt-4">
          <Pager
            page={page}
            hasPrevious={!!list.data.previous}
            hasNext={!!list.data.next}
            onChange={setPage}
          />
        </div>
      )}
    </Modal>
  );
}

/** A form field holding a media id: shows the file, lets the editor choose or clear it. */
export function MediaField({
  label,
  kind,
  value,
  onChange,
}: {
  label: string;
  kind: 'image' | 'audio';
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const { t } = useTranslation();
  const [picking, setPicking] = useState(false);
  const media = useQuery({
    queryKey: ['admin', 'media-detail', value],
    queryFn: () => adminApi.mediaDetail(value!),
    enabled: !!value,
  });
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold">{label}</p>
      <div className="flex flex-wrap items-center gap-3">
        {value && media.data ? (
          <MediaPreview media={media.data} />
        ) : (
          <span className="flex h-20 w-28 items-center justify-center rounded bg-mist text-ink-soft">
            {kind === 'image' ? <ImageIcon className="size-6" /> : <Music className="size-6" />}
          </span>
        )}
        <Button variant="secondary" onClick={() => setPicking(true)}>
          {value ? t('media.change') : t('media.choose')}
        </Button>
        {value && (
          <Button variant="ghost" icon={<X className="size-4" />} onClick={() => onChange(null)}>
            {t('media.clear')}
          </Button>
        )}
      </div>
      <MediaPicker
        open={picking}
        kind={kind}
        onClose={() => setPicking(false)}
        onPick={(m) => {
          onChange(m.id);
          setPicking(false);
        }}
      />
    </div>
  );
}
