import type { CSSProperties } from 'react';

import { art } from './art';
import { cn } from './cn';

export function Picture({
  id,
  className,
  style,
}: {
  id: string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <img
      src={art(id)?.url}
      alt=""
      draggable={false}
      style={style}
      className={cn('select-none object-contain', className)}
    />
  );
}
