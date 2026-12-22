import { Monkey } from './Monkey';
import { seasonOf } from './season';
import { useProgress } from './store';

/** Mina as the child dressed her; on a holiday she adds something of her own. */
export function Mina({ className }: { className?: string }) {
  const { hat, face } = useProgress();
  const season = seasonOf(new Date());
  return <Monkey hat={hat ?? season?.hat} face={face} prop={season?.prop} className={className} />;
}
