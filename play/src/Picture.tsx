import { art } from './art';
import { cn } from './cn';

export function Picture({ id, className }: { id: string; className?: string }) {
  return (
    <img
      src={art(id)?.url}
      alt=""
      draggable={false}
      className={cn('select-none object-contain', className)}
    />
  );
}
