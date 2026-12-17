import { useQueries } from '@tanstack/react-query';
import { Eye, EyeOff, ImagePlus, Music } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Button } from '@/design-system';
import { ActivityPlayer } from '@/features/learning/ActivityPlayer';
import { SoundProvider } from '@/features/learning/SoundProvider';
import type { Activity, MediaMap } from '@/features/learning/types';
import { cn } from '@/lib/cn';
import { adminApi } from '@/services/api/endpoints';

import { MediaPicker } from './AdminUi';
import { parseJson } from './admin-utils';
import { MEDIA_PLACEHOLDER, mediaIdsIn } from './config-templates';

/** Loads the media files a preview needs, keyed by id like the child API's `media` map. */
function usePreviewMedia(ids: string[]): MediaMap {
  const results = useQueries({
    queries: ids.map((id) => ({
      queryKey: ['admin', 'media-detail', id],
      queryFn: () => adminApi.mediaDetail(id),
    })),
  });
  const map: MediaMap = {};
  results.forEach((r) => {
    if (r.data) {
      map[r.data.id] = {
        kind: r.data.kind,
        url: r.data.url,
        mime_type: r.data.mime_type,
        alt_text: r.data.alt_text,
        duration_ms: r.data.duration_ms,
      };
    }
  });
  return map;
}

/** Runs activities with the child player; nothing is sent to the server. */
export function ActivityPreview({ activities }: { activities: Activity[] }) {
  const { t } = useTranslation();
  const [run, setRun] = useState(0);
  const [done, setDone] = useState(false);
  const media = usePreviewMedia(mediaIdsIn(activities));
  if (done) {
    return (
      <div className="space-y-3">
        <Alert tone="success">{t('preview.done')}</Alert>
        <Button
          variant="secondary"
          onClick={() => {
            setDone(false);
            setRun((n) => n + 1);
          }}
        >
          {t('preview.again')}
        </Button>
      </div>
    );
  }
  return (
    <div className="touch-manipulation rounded-adult bg-cream p-3 sm:p-5">
      <SoundProvider>
        <ActivityPlayer
          key={run}
          activities={activities}
          media={media}
          onFinish={() => setDone(true)}
        />
      </SoundProvider>
    </div>
  );
}

/**
 * JSON editor for an activity / level config. The server validates with the same JSON
 * Schema the child player relies on; this editor checks the syntax, inserts media ids from
 * the library and previews the result.
 */
export function ConfigEditor({
  label,
  hint,
  value,
  onChange,
  toActivities,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (text: string) => void;
  /** Turns the parsed config into playable activities for the preview. */
  toActivities: (config: unknown) => Activity[];
}) {
  const { t } = useTranslation();
  const area = useRef<HTMLTextAreaElement>(null);
  const [picking, setPicking] = useState<'image' | 'audio' | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const parsed = parseJson(value);
  const hasPlaceholder = value.includes(MEDIA_PLACEHOLDER);

  const insert = (id: string) => {
    const node = area.current;
    const start = node?.selectionStart ?? value.length;
    const end = node?.selectionEnd ?? value.length;
    let next: string;
    if (end > start) next = value.slice(0, start) + id + value.slice(end);
    // Nothing selected: fill the first placeholder, else insert at the cursor.
    else if (value.includes(MEDIA_PLACEHOLDER)) next = value.replace(MEDIA_PLACEHOLDER, id);
    else next = value.slice(0, start) + id + value.slice(start);
    onChange(next);
  };

  let activities: Activity[] = [];
  let previewError: string | null = null;
  if (previewing && parsed.value !== undefined) {
    try {
      activities = toActivities(parsed.value);
    } catch (error) {
      previewError = (error as Error).message;
    }
  }

  return (
    <div className="space-y-2">
      <label className="block text-sm font-semibold" htmlFor="config-editor">
        {label}
      </label>
      {hint && <p className="text-sm text-ink-soft">{hint}</p>}
      <textarea
        id="config-editor"
        ref={area}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={12}
        spellCheck={false}
        aria-invalid={!!parsed.error}
        className={cn(
          'w-full rounded-adult border bg-white p-3 font-mono text-sm',
          parsed.error ? 'border-danger' : 'border-line focus:border-brand',
        )}
      />
      {parsed.error && (
        <p className="text-sm text-danger">{t('editor.jsonError', { message: parsed.error })}</p>
      )}
      {hasPlaceholder && (
        <p className="text-sm text-warning">
          {t('editor.placeholderLeft', { placeholder: MEDIA_PLACEHOLDER })}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          icon={<ImagePlus className="size-4" />}
          onClick={() => setPicking('image')}
        >
          {t('editor.insertImage')}
        </Button>
        <Button
          variant="secondary"
          icon={<Music className="size-4" />}
          onClick={() => setPicking('audio')}
        >
          {t('editor.insertAudio')}
        </Button>
        <Button
          variant="ghost"
          icon={previewing ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          disabled={!!parsed.error}
          onClick={() => setPreviewing((v) => !v)}
        >
          {previewing ? t('editor.hidePreview') : t('editor.preview')}
        </Button>
      </div>
      <p className="text-xs text-ink-soft">
        {t('editor.insertHint', { placeholder: MEDIA_PLACEHOLDER })}
      </p>
      {previewing && previewError && <Alert tone="danger">{previewError}</Alert>}
      {previewing && !previewError && activities.length > 0 && (
        <ActivityPreview key={value} activities={activities} />
      )}
      <MediaPicker
        open={picking !== null}
        kind={picking ?? 'image'}
        onClose={() => setPicking(null)}
        onPick={(m) => {
          insert(m.id);
          setPicking(null);
        }}
      />
    </div>
  );
}
