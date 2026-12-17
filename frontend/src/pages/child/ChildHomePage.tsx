import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@/features/auth/auth-context';
import { BigTile } from '@/features/child/ChildUi';
import { childKeys } from '@/features/child/child-hooks';
import { childApi } from '@/services/api/endpoints';

/** S-41: few, big choices. "Hôm nay học gì" opens the AI suggestions; "Bài cô giao" only
 * shows when a teacher assigned something. */
export function ChildHomePage() {
  const { t } = useTranslation();
  const { state } = useAuth();
  const assignments = useQuery({ queryKey: childKeys.assignments, queryFn: childApi.assignments });
  const name = state.status === 'child' ? state.child.display_name : '';
  const hasAssignments = (assignments.data?.length ?? 0) > 0;

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="py-4 text-center text-3xl font-extrabold sm:text-4xl">
        {t('child.hello', { name })}
      </h1>
      <nav aria-label={t('child.menu')} className="grid gap-4 sm:grid-cols-2">
        <BigTile to="/be/hom-nay" emoji="🌟" label={t('child.today')} className="bg-mint" />
        <BigTile to="/be/chu-de" emoji="🧩" label={t('child.chooseTopic')} className="bg-sky" />
        {hasAssignments && (
          <BigTile
            to="/be/bai-duoc-giao"
            emoji="🎒"
            label={t('child.assigned')}
            className="bg-sun"
          />
        )}
        <BigTile
          to="/be/bo-suu-tap"
          emoji="🏆"
          label={t('child.collection')}
          className="bg-lavender"
        />
      </nav>
    </div>
  );
}
