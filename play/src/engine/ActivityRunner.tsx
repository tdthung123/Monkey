import type { Activity } from '../types';
import { ChooseCorrect } from './ChooseCorrect';
import { Counting } from './Counting';
import { DragMatch } from './DragMatch';
import { Explore } from './Explore';
import { Jigsaw } from './Jigsaw';
import { MemoryFlip } from './MemoryFlip';
import type { RunnerProps } from './shared';
import { Sorting } from './Sorting';
import { SpotDifference } from './SpotDifference';

/** One component per interaction type; lessons and games share them. */
export function ActivityRunner({
  activity,
  ...rest
}: { activity: Activity } & Omit<RunnerProps<never>, 'config'>) {
  switch (activity.type) {
    case 'explore':
      return <Explore config={activity.config} {...rest} />;
    case 'choose_correct':
      return <ChooseCorrect config={activity.config} {...rest} />;
    case 'drag_match':
      return <DragMatch config={activity.config} {...rest} />;
    case 'counting':
      return <Counting config={activity.config} {...rest} />;
    case 'sorting':
      return <Sorting config={activity.config} {...rest} />;
    case 'memory_flip':
      return <MemoryFlip config={activity.config} {...rest} />;
    case 'spot_difference':
      return <SpotDifference config={activity.config} {...rest} />;
    case 'jigsaw':
      return <Jigsaw config={activity.config} {...rest} />;
  }
}
