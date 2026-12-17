import { useTranslation } from 'react-i18next';

import { Button } from './Button';

type PagerProps = {
  page: number;
  hasPrevious: boolean;
  hasNext: boolean;
  onChange: (page: number) => void;
};

/** Previous / next buttons for a DRF page; renders nothing when there is only one page. */
export function Pager({ page, hasPrevious, hasNext, onChange }: PagerProps) {
  const { t } = useTranslation();
  if (!hasPrevious && !hasNext) return null;
  return (
    <nav className="flex items-center justify-between gap-3" aria-label={t('common.pagination')}>
      <Button variant="secondary" disabled={!hasPrevious} onClick={() => onChange(page - 1)}>
        {t('common.previous')}
      </Button>
      <span className="text-sm text-ink-soft">{t('common.pageN', { page })}</span>
      <Button variant="secondary" disabled={!hasNext} onClick={() => onChange(page + 1)}>
        {t('common.next')}
      </Button>
    </nav>
  );
}
