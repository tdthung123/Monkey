import { Navigate, Outlet, useLocation } from 'react-router';

import { FullPageSpinner } from '@/design-system';
import type { Role } from '@/services/api/types';

import { CHILD_HOME, HOME_BY_ROLE, useAuth } from './auth-context';

/** Signed-in adult area for the given roles. */
export function RequireRole({ roles }: { roles: Role[] }) {
  const { state } = useAuth();
  const location = useLocation();
  switch (state.status) {
    case 'loading':
      return <FullPageSpinner />;
    case 'anonymous': {
      const next = encodeURIComponent(location.pathname + location.search);
      return <Navigate to={`/dang-nhap?next=${next}`} replace />;
    }
    case 'child':
    case 'child-locked':
      return <Navigate to={CHILD_HOME} replace />;
    case 'authenticated':
      return roles.includes(state.user.role) ? (
        <Outlet />
      ) : (
        <Navigate to={HOME_BY_ROLE[state.user.role]} replace />
      );
  }
}

/** Child area: only with an open child session (or the PIN gate when it is locked). */
export function RequireChildMode() {
  const { state } = useAuth();
  if (state.status === 'loading') return <FullPageSpinner />;
  if (state.status === 'child' || state.status === 'child-locked') return <Outlet />;
  if (state.status === 'authenticated')
    return <Navigate to={HOME_BY_ROLE[state.user.role]} replace />;
  return <Navigate to="/dang-nhap" replace />;
}

/** Login / signup pages: a signed-in user goes to their own area instead. */
export function GuestOnly() {
  const { state } = useAuth();
  if (state.status === 'loading') return <FullPageSpinner />;
  if (state.status === 'authenticated')
    return <Navigate to={HOME_BY_ROLE[state.user.role]} replace />;
  if (state.status === 'child' || state.status === 'child-locked') {
    return <Navigate to={CHILD_HOME} replace />;
  }
  return <Outlet />;
}
