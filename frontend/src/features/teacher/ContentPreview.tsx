import { useQuery } from '@tanstack/react-query';
import { Play, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Button, ErrorState, SelectField, Skeleton } from '@/design-system';
import { ActivityPlayer } from '@/features/learning/ActivityPlayer';
import { SoundProvider } from '@/features/learning/SoundProvider';
import { lessonActivities, levelActivities } from '@/features/learning/activities';
import type { Activity, GameDetail, LessonDetail, MediaMap } from '@/features/learning/types';
import { teacherApi } from '@/services/api/endpoints';

const ageRange = (min: number, max: number) => `${Math.floor(min / 12)}–${Math.ceil(max / 12)}`;

/**
 * Preview of a lesson or game before assigning it (S-66): what it contains, and a test run
 * with the same player the child uses. A test run sends nothing to the server.
 */
export function ContentPreview({ type, id }: { type: 'lesson' | 'game'; id: string }) {
  const lesson = useQuery({
    queryKey: ['teacher', 'preview', 'lesson', id],
    queryFn: () => teacherApi.lessonPreview(id),
    enabled: type === 'lesson',
  });
  const game = useQuery({
    queryKey: ['teacher', 'preview', 'game', id],
    queryFn: () => teacherApi.gamePreview(id),
    enabled: type === 'game',
  });
  const query = type === 'lesson' ? lesson : game;
  if (query.isPending) return <Skeleton className="h-64" />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  return type === 'lesson' ? (
    <LessonPreview lesson={lesson.data!} />
  ) : (
    <GamePreview game={game.data!} />
  );
}

function Header({ item }: { item: LessonDetail | GameDetail }) {
  const { t } = useTranslation();
  const cover = item.cover_image_id ? item.media[item.cover_image_id] : null;
  return (
    <div className="flex flex-col gap-4 sm:flex-row">
      {cover && (
        <img
          src={cover.url}
          alt={cover.alt_text}
          className="h-32 w-full rounded-adult bg-mist object-contain sm:w-48"
        />
      )}
      <div className="space-y-1">
        <p className="text-sm text-ink-soft">
          {item.skill.name} ·{' '}
          {t('homeAct.ages', { range: ageRange(item.min_age_months, item.max_age_months) })}
        </p>
        {item.description && <p>{item.description}</p>}
        {item.instruction_text && (
          <p className="text-sm">
            <span className="font-semibold">{t('preview.instruction')}: </span>
            {item.instruction_text}
          </p>
        )}
      </div>
    </div>
  );
}

function TryRun({ activities, media }: { activities: Activity[]; media: MediaMap }) {
  const { t } = useTranslation();
  const [run, setRun] = useState(0);
  const [state, setState] = useState<'idle' | 'playing' | 'done'>('idle');
  if (state === 'idle') {
    return (
      <Button icon={<Play className="size-4" />} onClick={() => setState('playing')}>
        {t('preview.try')}
      </Button>
    );
  }
  if (state === 'done') {
    return (
      <div className="space-y-3">
        <Alert tone="success">{t('preview.done')}</Alert>
        <Button
          variant="secondary"
          icon={<RotateCcw className="size-4" />}
          onClick={() => {
            setRun((n) => n + 1);
            setState('playing');
          }}
        >
          {t('preview.again')}
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-soft">{t('preview.tryNote')}</p>
      <div className="touch-manipulation rounded-adult bg-cream p-3 sm:p-5">
        <SoundProvider>
          <ActivityPlayer
            key={run}
            activities={activities}
            media={media}
            onFinish={() => setState('done')}
          />
        </SoundProvider>
      </div>
      <Button variant="ghost" onClick={() => setState('idle')}>
        {t('preview.stop')}
      </Button>
    </div>
  );
}

function LessonPreview({ lesson }: { lesson: LessonDetail }) {
  const { t } = useTranslation();
  const activities = useMemo(() => lessonActivities(lesson), [lesson]);
  return (
    <div className="space-y-5">
      <Header item={lesson} />
      <div>
        <h3 className="mb-2 font-bold">
          {t('preview.activities', { count: lesson.activities.length })}
        </h3>
        <ol className="space-y-1">
          {lesson.activities.map((a) => (
            <li key={a.id} className="flex gap-2 text-sm">
              <span className="font-semibold">{a.position}.</span>
              <span>
                {a.prompt_text}{' '}
                <span className="text-ink-soft">({t(`interaction.${a.interaction_type}`)})</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
      {activities.length > 0 && <TryRun activities={activities} media={lesson.media} />}
    </div>
  );
}

function GamePreview({ game }: { game: GameDetail }) {
  const { t } = useTranslation();
  const [levelId, setLevelId] = useState(game.levels[0]?.id ?? '');
  const level = game.levels.find((l) => l.id === levelId);
  const activities = useMemo(() => (level ? levelActivities(game, level) : []), [game, level]);
  return (
    <div className="space-y-5">
      <Header item={game} />
      <p className="text-sm">
        <span className="font-semibold">{t('preview.gameKind')}: </span>
        {t(`interaction.${game.interaction_type}`)} ·{' '}
        {t('preview.levels', { count: game.levels.length })}
      </p>
      {game.levels.length > 0 && (
        <>
          <SelectField
            className="max-w-xs"
            label={t('preview.level')}
            value={levelId}
            onChange={(e) => setLevelId(e.target.value)}
            options={game.levels.map((l) => ({
              value: l.id,
              label: t('preview.levelOption', { n: l.level_number, count: l.items_count }),
            }))}
          />
          {activities.length > 0 && (
            <TryRun key={levelId} activities={activities} media={game.media} />
          )}
        </>
      )}
    </div>
  );
}
