import { useMemo } from 'react';

import type { Activity } from '../types';
import { Balloons } from './Balloons';
import { Breathe } from './Breathe';
import { Catch } from './Catch';
import { Dots } from './Dots';
import { Feed } from './Feed';
import { OAnQuan } from './OAnQuan';
import { Rhyme } from './Rhyme';
import { Maze } from './Maze';
import { Order } from './Order';
import { Paint } from './Paint';
import { Peekaboo } from './Peekaboo';
import { Simon } from './Simon';
import { Trace } from './Trace';
import { Run } from './Run';
import { Stack } from './Stack';
import { Rhythm } from './Rhythm';
import { Fish } from './Fish';
import { Cook } from './Cook';
import { Dress } from './Dress';
import { Vanish } from './Vanish';
import { ChooseCorrect } from './ChooseCorrect';
import { Counting } from './Counting';
import { DragMatch } from './DragMatch';
import { Explore } from './Explore';
import { Jigsaw } from './Jigsaw';
import { MemoryFlip } from './MemoryFlip';
import type { RunnerProps } from './shared';
import { Sorting } from './Sorting';
import { SpotDifference } from './SpotDifference';

/** Everything that moves has a `speed`. */
const paced = (activity: Activity, pace: number): Activity =>
  'speed' in activity.config
    ? ({
        ...activity,
        config: { ...activity.config, speed: activity.config.speed * pace },
      } as Activity)
    : activity;

/** One component per interaction type; lessons and games share them. */
export function ActivityRunner({
  activity: given,
  pace = 1,
  ...rest
}: {
  activity: Activity;
  /** Slower or faster than usual, for this child. */
  pace?: number;
} & Omit<RunnerProps<never>, 'config'>) {
  const activity = useMemo(() => paced(given, pace), [given, pace]);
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
    case 'balloons':
      return <Balloons config={activity.config} {...rest} />;
    case 'breathe':
      return <Breathe config={activity.config} {...rest} />;
    case 'catch':
      return <Catch config={activity.config} {...rest} />;
    case 'dots':
      return <Dots config={activity.config} {...rest} />;
    case 'feed':
      return <Feed config={activity.config} {...rest} />;
    case 'maze':
      return <Maze config={activity.config} {...rest} />;
    case 'order':
      return <Order config={activity.config} {...rest} />;
    case 'paint':
      return <Paint config={activity.config} {...rest} />;
    case 'peekaboo':
      return <Peekaboo config={activity.config} {...rest} />;
    case 'simon':
      return <Simon config={activity.config} {...rest} />;
    case 'trace':
      return <Trace config={activity.config} {...rest} />;
    case 'rhyme':
      return <Rhyme config={activity.config} {...rest} />;
    case 'o_an_quan':
      return <OAnQuan config={activity.config} {...rest} />;
    case 'run':
      return <Run config={activity.config} {...rest} />;
    case 'stack':
      return <Stack config={activity.config} {...rest} />;
    case 'rhythm':
      return <Rhythm config={activity.config} {...rest} />;
    case 'fish':
      return <Fish config={activity.config} {...rest} />;
    case 'cook':
      return <Cook config={activity.config} {...rest} />;
    case 'dress':
      return <Dress config={activity.config} {...rest} />;
    case 'vanish':
      return <Vanish config={activity.config} {...rest} />;
  }
}
