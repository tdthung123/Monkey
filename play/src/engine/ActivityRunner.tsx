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
    case 'vanish':
      return <Vanish config={activity.config} {...rest} />;
  }
}
