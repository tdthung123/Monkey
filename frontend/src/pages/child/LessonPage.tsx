import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router';

import { ChildError, ChildLoading } from '@/features/child/ChildUi';
import { PlayRun } from '@/features/child/PlayRun';
import { RestScreen } from '@/features/child/RestScreen';
import { StartCard } from '@/features/child/StartCard';
import { childKeys, isOverDailyLimit, useChildMe } from '@/features/child/child-hooks';
import { lessonActivities } from '@/features/learning/activities';
import { childApi } from '@/services/api/endpoints';

/** S-44: one lesson. `?giao=<assignment id>` when opened from "Bài cô giao". */
export function LessonPage() {
  const { id = '' } = useParams();
  // A new lesson id (e.g. "Chơi tiếp") starts from a clean state.
  return <Lesson key={id} id={id} />;
}

function Lesson({ id }: { id: string }) {
  const [params] = useSearchParams();
  const assignmentId = params.get('giao') ?? undefined;
  const lesson = useQuery({ queryKey: childKeys.lesson(id), queryFn: () => childApi.lesson(id) });
  const me = useChildMe();
  const [started, setStarted] = useState(false);
  const activities = useMemo(
    () => (lesson.data ? lessonActivities(lesson.data) : []),
    [lesson.data],
  );

  if (lesson.isPending || me.isPending) return <ChildLoading />;
  if (lesson.isError) return <ChildError onRetry={() => void lesson.refetch()} />;
  // The limit check needs /child/me; when it fails (offline) the child may still play.
  if (!started && me.data && isOverDailyLimit(me.data)) return <RestScreen />;

  const data = lesson.data;
  if (!started) {
    return (
      <StartCard
        title={data.title}
        instruction={data.instruction_text}
        instructionAudioId={data.instruction_audio_id}
        coverImageId={data.cover_image_id}
        media={data.media}
        onStart={() => setStarted(true)}
      />
    );
  }
  return (
    <PlayRun
      activities={activities}
      media={data.media}
      target={{ lesson_id: data.id, assignment_id: assignmentId }}
      exitTo="/be"
    />
  );
}
