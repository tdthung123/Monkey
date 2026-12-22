import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';

import { roundButton, sign } from './styles';

export function Title({ back, children }: { back: string; children: ReactNode }) {
  return (
    <div className="mb-5 flex items-center gap-3">
      <a href={back} className={roundButton} aria-label="Quay lại">
        <ArrowLeft className="size-8" aria-hidden />
      </a>
      <h1 className={`${sign} text-2xl sm:text-4xl`}>{children}</h1>
    </div>
  );
}
