import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { setLanguage } from '@/i18n';
import { cn } from '@/lib/cn';

export function LanguageSwitcher({ className }: { className?: string }) {
  const { t, i18n } = useTranslation();
  const next = i18n.resolvedLanguage === 'en' ? 'vi' : 'en';
  return (
    <button
      type="button"
      onClick={() => setLanguage(next)}
      className={cn(
        'inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-adult px-3 text-sm font-semibold text-ink hover:bg-ink/5',
        className,
      )}
      aria-label={t('language.switchTo', { language: t(`language.${next}`) })}
    >
      <Languages className="size-4" aria-hidden />
      {next.toUpperCase()}
    </button>
  );
}
