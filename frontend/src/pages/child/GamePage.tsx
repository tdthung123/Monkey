import { useMutation, useQuery } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router';

import { ChildError, ChildLoading, ChildTitle } from '@/features/child/ChildUi';
import { PlayRun } from '@/features/child/PlayRun';
import { RestScreen } from '@/features/child/RestScreen';
import { StartCard } from '@/features/child/StartCard';
import { childKeys, isOverDailyLimit, useChildMe } from '@/features/child/child-hooks';
import { levelActivities } from '@/features/learning/activities';
import type { GameDetail, GameLevel } from '@/features/learning/types';
import { cn } from '@/lib/cn';
import { childApi } from '@/services/api/endpoints';

/** S-45: a game. `?man=<level id>` opens a level directly ("Chơi tiếp"), `?giao=` an assignment. */
export function GamePage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const levelId = params.get('man');
  return <Game key={`${id}:${levelId ?? ''}`} id={id} initialLevelId={levelId} />;
}

function Game({ id, initialLevelId }: { id: string; initialLevelId: string | null }) {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const assignmentId = params.get('giao') ?? undefined;
  const game = useQuery({ queryKey: childKeys.game(id), queryFn: () => childApi.game(id) });
  const me = useChildMe();
  const [chosenLevelId, setChosenLevelId] = useState<string | null>(initialLevelId);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const start = useMutation({
    mutationFn: (level: GameLevel) => childApi.startGameSession(id, level.id),
    onSuccess: (session) => setSessionId(session.id),
  });

  if (game.isPending || me.isPending) return <ChildLoading />;
  if (game.isError) return <ChildError onRetry={() => void game.refetch()} />;
  if (!sessionId && me.data && isOverDailyLimit(me.data)) return <RestScreen />;

  const data = game.data;
  const level = data.levels.find((l) => l.id === chosenLevelId) ?? null;

  const backToLevels = () => {
    setSessionId(null);
    setChosenLevelId(null);
    start.reset();
  };

  if (level && sessionId) {
    return (
      <GameRun
        game={data}
        level={level}
        target={{ game_id: data.id, game_session_id: sessionId, assignment_id: assignmentId }}
        onExit={backToLevels}
        onAbandonEmpty={() => {
          void childApi.abandonGameSession(sessionId).catch(() => undefined);
        }}
      />
    );
  }

  if (level) {
    if (start.isError) return <ChildError onRetry={() => start.mutate(level)} />;
    return (
      <StartCard
        title={`${data.title} · ${t('child.level', { n: level.level_number })}`}
        instruction={data.instruction_text}
        instructionAudioId={data.instruction_audio_id}
        coverImageId={data.cover_image_id}
        media={data.media}
        onStart={() => {
          if (!start.isPending) start.mutate(level);
        }}
      />
    );
  }

  // Level picker: big numbered buttons, a star on finished levels, no timer (doc 11 S-45).
  return (
    <div className="mx-auto max-w-4xl">
      <ChildTitle back="/be/chu-de">{data.title}</ChildTitle>
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3" aria-label={t('child.levels')}>
        {data.levels.map((l) => (
          <li key={l.id}>
            <button
              type="button"
              onClick={() => setChosenLevelId(l.id)}
              className={cn(
                'relative flex min-h-36 w-full flex-col items-center justify-center gap-2 rounded-child p-4 shadow-sm active:scale-95',
                l.completed ? 'bg-mint' : 'bg-white',
              )}
            >
              <span className="text-5xl font-extrabold">{l.level_number}</span>
              <span className="text-xl font-bold">{t('child.level', { n: l.level_number })}</span>
              {l.completed && (
                <span className="absolute right-3 top-3">
                  <Star className="size-8 fill-sun text-warning" aria-hidden />
                  <span className="sr-only">{t('child.done')}</span>
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function GameRun({
  game,
  level,
  target,
  onExit,
  onAbandonEmpty,
}: {
  game: GameDetail;
  level: GameLevel;
  target: { game_id: string; game_session_id: string; assignment_id?: string };
  onExit: () => void;
  onAbandonEmpty: () => void;
}) {
  const activities = useMemo(() => levelActivities(game, level), [game, level]);
  return (
    <PlayRun
      activities={activities}
      media={game.media}
      target={target}
      onExit={onExit}
      onAbandonEmpty={onAbandonEmpty}
    />
  );
}
