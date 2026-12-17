import { useMutation, useQuery } from '@tanstack/react-query';
import { Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import {
  Alert,
  ButtonLink,
  CardListSkeleton,
  EmptyState,
  ErrorState,
  PageHeader,
  Spinner,
} from '@/design-system';
import { CHILD_HOME, useAuth } from '@/features/auth/auth-context';
import { Avatar } from '@/lib/visuals';
import { toApiError } from '@/services/api/errors';
import { childrenQuery } from '@/services/api/queries';

/** S-33: pick a child, open child mode (child token, scope=child). */
export function ChooseChildPage() {
  const { t } = useTranslation();
  const { enterChildMode } = useAuth();
  const navigate = useNavigate();
  const children = useQuery(childrenQuery);
  const open = useMutation({
    mutationFn: enterChildMode,
    onSuccess: () => navigate(CHILD_HOME, { replace: true }),
  });

  const blocker = open.error ? toApiError(open.error) : null;
  const active = children.data?.filter((child) => child.status === 'active') ?? [];

  return (
    <>
      <PageHeader title={t('chooseChild.title')} description={t('chooseChild.description')} />
      {blocker && (
        <Alert tone="warning" className="mb-4" title={t('chooseChild.cannotOpen')}>
          {blocker.reason === 'pin_required'
            ? t('chooseChild.pinRequired')
            : blocker.reason === 'consent_required'
              ? t('chooseChild.consentRequired')
              : blocker.message}{' '}
          {(blocker.reason === 'pin_required' || blocker.reason === 'consent_required') && (
            <Link to="/phu-huynh/bat-dau" className="font-semibold underline">
              {t('parent.setupLink')}
            </Link>
          )}
        </Alert>
      )}
      {children.isPending && <CardListSkeleton count={4} className="grid-cols-2 md:grid-cols-4" />}
      {children.isError && <ErrorState error={children.error} onRetry={() => children.refetch()} />}
      {children.isSuccess && active.length === 0 && (
        <EmptyState
          icon={<Users className="size-7" />}
          title={t('parent.noChildrenTitle')}
          description={t('parent.noChildrenDescription')}
          action={<ButtonLink to="/phu-huynh/tre/them">{t('children.add')}</ButtonLink>}
        />
      )}
      {active.length > 0 && (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {active.map((child) => (
            <li key={child.id}>
              <button
                type="button"
                onClick={() => open.mutate(child.id)}
                disabled={open.isPending}
                className="flex w-full flex-col items-center gap-3 rounded-child border border-line bg-white p-5 font-child shadow-sm transition-transform duration-150 hover:-translate-y-0.5 hover:shadow-md disabled:opacity-60"
              >
                <span className="flex size-24 items-center justify-center rounded-full bg-sun-50 text-6xl">
                  {open.isPending && open.variables === child.id ? (
                    <Spinner size="lg" className="text-brand" />
                  ) : (
                    <Avatar avatarKey={child.avatar_key} />
                  )}
                </span>
                <span className="text-xl font-extrabold">{child.display_name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
