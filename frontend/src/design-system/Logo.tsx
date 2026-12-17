import { cn } from '@/lib/cn';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={cn('size-9', className)}>
      <rect width="64" height="64" rx="18" fill="#A7D8F0" />
      <circle cx="24" cy="28" r="5" fill="#1F2937" />
      <circle cx="40" cy="28" r="5" fill="#1F2937" />
      <path
        d="M22 42c5 5 15 5 20 0"
        stroke="#1F2937"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="50" cy="14" r="6" fill="#FFE8A3" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn('inline-flex items-center gap-2 text-xl font-extrabold text-ink', className)}
    >
      <LogoMark />
      <span>
        AI <span className="text-brand">Kids</span>
      </span>
    </span>
  );
}
