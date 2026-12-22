import { cn } from './cn';
import { Picture } from './Picture';

/** The little monkey, head to toe, wearing what the child gave it. */
export function Monkey({
  hat,
  face,
  prop,
  className,
}: {
  hat?: string | null;
  face?: string | null;
  /** Held in the raised hand. */
  prop?: string;
  className?: string;
}) {
  return (
    <span className={cn('relative block aspect-[5/7]', className)}>
      <svg viewBox="0 0 100 140" className="absolute inset-0 size-full" aria-hidden>
        <g fill="none" stroke="#7d4533" strokeWidth="9" strokeLinecap="round">
          <path d="M70 116q24 6 22-14t-10-12" />
          <path d="M30 88Q12 98 15 112" />
          <g className="origin-[70px_88px] animate-[wave_1.6s_ease-in-out_infinite]">
            <path d="M70 88Q90 82 91 66" />
            <circle cx="91" cy="64" r="3.5" fill="#e39d89" stroke="#e39d89" />
          </g>
        </g>
        <circle cx="15" cy="113" r="5.5" fill="#e39d89" />
        <ellipse cx="50" cy="104" rx="26" ry="29" fill="#7d4533" />
        <ellipse cx="50" cy="107" rx="16" ry="19" fill="#f3c3a6" />
        <ellipse cx="35" cy="132" rx="13" ry="7" fill="#e39d89" />
        <ellipse cx="65" cy="132" rx="13" ry="7" fill="#e39d89" />
      </svg>
      <span className="absolute left-[7%] top-[8%] block aspect-square w-[86%]">
        <Picture id="monkey-face" className="size-full" />
        {face && <Picture id={face} className="absolute left-[20%] top-[14%] size-[60%]" />}
        {hat && (
          <Picture
            id={hat}
            className={cn(
              'absolute',
              hat === 'non-la'
                ? '-top-[58%] left-0 size-full max-w-none'
                : hat === 'khan-dong'
                  ? '-top-[22%] left-[18%] size-[64%]'
                  : ['graduation-cap', 'billed-cap'].includes(hat)
                    ? '-top-[30%] left-[18%] size-[64%]'
                    : '-top-[36%] left-[18%] size-[64%]',
            )}
          />
        )}
      </span>
      {prop && (
        <Picture id={prop} className="absolute -right-[16%] top-[24%] size-[42%] max-w-none" />
      )}
    </span>
  );
}
