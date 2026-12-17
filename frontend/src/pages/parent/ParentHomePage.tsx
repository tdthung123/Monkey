import { useQuery } from '@tanstack/react-query';
import { Baby, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import {
  Badge,
  ButtonLink,
  Card,
  CardListSkeleton,
  EmptyState,
  ErrorState,
  PageHeader,
} from '@/design-system';
import { useCurrentUser } from '@/features/auth/auth-context';
import { Avatar } from '@/lib/visuals';
import { childrenQuery } from '@/services/api/queries';

/** S-21 (frame): the parent's children. Weekly stats and AI suggestions are Sprint 6/7. */
export function ParentHomePage() {
  const { t } = useTranslation();
  const user = useCurrentUser();
  const children = useQuery(childrenQuery);

  return (
    <>
      <PageHeader
        title={t('parent.greeting', { name: user.full_name })}
        description={t('parent.overviewDescription')}
        actions={
          children.data && children.data.length > 0 ? (
            <ButtonLink to="/phu-huynh/cho-be-hoc" icon={<Baby className="size-5" />}>
              {t('parentNav.childMode')}
            </ButtonLink>
          ) : undefined
        }
      />
      {children.isPending && <CardListSkeleton className="sm:grid-cols-2 lg:grid-cols-3" />}
      {children.isError && <ErrorState error={children.error} onRetry={() => children.refetch()} />}
      {children.isSuccess && children.data.length === 0 && (
        <EmptyState
          icon={<Users className="size-7" />}
          title={t('parent.noChildrenTitle')}
          description={t('parent.noChildrenDescription')}
        />
      )}
      {children.isSuccess && children.data.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {children.data.map((child) => (
            <li key={child.id}>
              <Card className="flex items-center gap-4">
                <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-sun-50 text-4xl">
                  <Avatar avatarKey={child.avatar_key} />
                </span>
                <div className="min-w-0 space-y-1">
                  <p className="truncate text-lg font-bold">{child.display_name}</p>
                  <p className="text-sm text-ink-soft">
                    {child.effective_age_group
                      ? t('ageGroup.label', { group: child.effective_age_group })
                      : t('ageGroup.unknown')}
                  </p>
                  {child.status === 'paused' && <Badge tone="warning">{t('parent.paused')}</Badge>}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
