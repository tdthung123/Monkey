import { useQuery } from '@tanstack/react-query';
import { Clock, XCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate } from 'react-router';

import { Alert, Button, ErrorState, FullPageSpinner, Logo } from '@/design-system';
import { HOME_BY_ROLE, useAuth } from '@/features/auth/auth-context';
import { teacherProfileQuery } from '@/services/api/queries';

/** S-16: teacher account waiting for (or refused) admin verification. */
export function TeacherPendingPage() {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const profile = useQuery(teacherProfileQuery);

  if (profile.isPending) return <FullPageSpinner />;
  if (profile.isSuccess && profile.data.verification_status === 'verified') {
    return <Navigate to={HOME_BY_ROLE.teacher} replace />;
  }

  const rejected = profile.data?.verification_status === 'rejected';
  return (
    <div className="flex min-h-dvh flex-col items-center bg-gradient-to-b from-sky-50 to-cream px-4 py-10">
      <Logo />
      <div className="mt-8 w-full max-w-lg rounded-adult border border-line bg-white p-6 shadow-sm sm:p-8">
        {profile.isError ? (
          <ErrorState error={profile.error} onRetry={() => profile.refetch()} />
        ) : (
          <div className="space-y-4">
            <div className="flex size-14 items-center justify-center rounded-full bg-sun-50 text-warning">
              {rejected ? <XCircle className="size-7" /> : <Clock className="size-7" />}
            </div>
            <h1 className="text-2xl font-bold">
              {rejected ? t('teacherPending.rejectedTitle') : t('teacherPending.title')}
            </h1>
            <p className="text-ink-soft">
              {rejected ? t('teacherPending.rejectedBody') : t('teacherPending.body')}
            </p>
            <Alert tone="info">
              {[profile.data?.school_name, profile.data?.province].filter(Boolean).join(' · ')}
            </Alert>
            <div className="flex flex-wrap gap-3 pt-2">
              <Button
                variant="secondary"
                onClick={() => profile.refetch()}
                loading={profile.isFetching}
              >
                {t('teacherPending.check')}
              </Button>
              <Button
                variant="ghost"
                onClick={async () => {
                  await logout();
                  navigate('/', { replace: true });
                }}
              >
                {t('nav.logout')}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
