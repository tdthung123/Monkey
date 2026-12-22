import type { HTMLAttributes, ReactNode } from 'react';

import { cn } from '../cn';
import { t } from '../strings';

/** The big area the action games are played in. */
export function Playground({
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  return (
    <div
      role="group"
      tabIndex={0}
      aria-label={t('runner.playArea')}
      className={cn(
        'relative h-[58dvh] min-h-64 w-full touch-none select-none overflow-hidden rounded-child border-4 border-white shadow-lg shadow-black/10 short:h-[calc(100dvh-7rem)] short:min-h-0',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}
