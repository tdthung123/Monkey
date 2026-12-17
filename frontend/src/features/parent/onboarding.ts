import { useQuery } from '@tanstack/react-query';

import { useCurrentUser } from '@/features/auth/auth-context';
import { accountApi } from '@/services/api/endpoints';
import { childrenQuery } from '@/services/api/queries';

export const consentsQuery = {
  queryKey: ['me', 'consents'],
  queryFn: accountApi.consents,
} as const;

/** S-20 steps still to do: consent to child data, first child profile, parent PIN. */
export function useOnboarding() {
  const user = useCurrentUser();
  const consents = useQuery(consentsQuery);
  const children = useQuery(childrenQuery);
  const hasConsent = (consents.data ?? []).some(
    (c) => c.consent_type === 'child_data_processing' && c.status === 'granted',
  );
  const hasChild = (children.data?.length ?? 0) > 0;
  return {
    loading: consents.isPending || children.isPending,
    error: consents.error ?? children.error,
    hasConsent,
    hasChild,
    hasPin: user.has_parent_pin,
    done: hasConsent && hasChild && user.has_parent_pin,
  };
}
