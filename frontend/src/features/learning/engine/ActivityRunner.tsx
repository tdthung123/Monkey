import type { ComponentType } from 'react';

import type { ActivityConfig, InteractionType } from '../types';
import { ChooseCorrect } from './ChooseCorrect';
import { Counting } from './Counting';
import { DragMatch } from './DragMatch';
import { Jigsaw } from './Jigsaw';
import { MemoryFlip } from './MemoryFlip';
import type { RunnerProps } from './shared';
import { Sorting } from './Sorting';
import { SpotDifference } from './SpotDifference';

/** One component per interaction_type; lessons and the 10 game types share them. */
const RUNNERS: Record<InteractionType, ComponentType<RunnerProps<never>>> = {
  choose_correct: ChooseCorrect as ComponentType<RunnerProps<never>>,
  listen_choose: ChooseCorrect as ComponentType<RunnerProps<never>>,
  counting: Counting as ComponentType<RunnerProps<never>>,
  drag_match: DragMatch as ComponentType<RunnerProps<never>>,
  sorting: Sorting as ComponentType<RunnerProps<never>>,
  memory_flip: MemoryFlip as ComponentType<RunnerProps<never>>,
  spot_difference: SpotDifference as ComponentType<RunnerProps<never>>,
  jigsaw: Jigsaw as ComponentType<RunnerProps<never>>,
};

export function ActivityRunner({
  type,
  config,
  ...rest
}: Omit<RunnerProps<ActivityConfig>, 'config'> & {
  type: InteractionType;
  config: ActivityConfig;
}) {
  const Runner = RUNNERS[type] as ComponentType<RunnerProps<ActivityConfig>> | undefined;
  if (!Runner) return null;
  return <Runner config={config} {...rest} />;
}
