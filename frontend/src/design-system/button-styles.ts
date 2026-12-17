import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'lg' | 'child';

const base =
  'inline-flex items-center justify-center gap-2 font-semibold transition-colors duration-150 ' +
  'disabled:cursor-not-allowed disabled:opacity-60 select-none';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-dark',
  secondary: 'border border-brand/30 bg-white text-brand hover:bg-brand-50',
  ghost: 'text-ink hover:bg-ink/5',
  danger: 'bg-danger text-white hover:bg-danger/90',
};

const sizes: Record<ButtonSize, string> = {
  // >= 44x44 touch target for adults (doc 11).
  md: 'min-h-11 min-w-11 rounded-adult px-4 text-base',
  lg: 'min-h-12 min-w-12 rounded-adult px-6 text-lg',
  // >= 64x64 for children, rounded 28px, text >= 24px.
  child: 'min-h-16 min-w-16 rounded-child px-6 font-child text-child',
};

export function buttonClasses(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  extra?: string,
) {
  return cn(base, variants[variant], sizes[size], extra);
}
