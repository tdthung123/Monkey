import { useTranslation } from 'react-i18next';

import { HomeButton } from './ChildUi';

/** S-49: the parent's daily limit is reached; friendly, no countdown, no pressure. */
export function RestScreen() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-6 rounded-child bg-lavender p-8 text-center">
      <span aria-hidden className="text-8xl">
        😴
      </span>
      <h1 className="text-3xl font-extrabold">{t('child.restTitle')}</h1>
      <p className="text-child">{t('child.restBody')}</p>
      <HomeButton />
    </div>
  );
}
