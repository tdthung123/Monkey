import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import {
  Alert,
  Button,
  ButtonLink,
  Card,
  Checkbox,
  ErrorState,
  FullPageSpinner,
  PageHeader,
} from '@/design-system';
import { ChildForm } from '@/features/parent/ChildForm';
import { consentsQuery, useOnboarding } from '@/features/parent/onboarding';
import { PinForm } from '@/features/parent/PinForm';
import { cn } from '@/lib/cn';
import { accountApi } from '@/services/api/endpoints';
import { toApiError } from '@/services/api/errors';
import { childrenQuery, policiesQuery } from '@/services/api/queries';

/** S-20: consent to child data → first child profile → parent PIN. */
export function OnboardingPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const state = useOnboarding();
  const policies = useQuery(policiesQuery);
  const [agreed, setAgreed] = useState(false);
  const consent = useMutation({
    mutationFn: () =>
      accountApi.grantConsent('child_data_processing', policies.data!.privacy_policy.version),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: consentsQuery.queryKey }),
  });

  if (state.loading || policies.isPending) return <FullPageSpinner />;
  if (state.error) return <ErrorState error={state.error} />;

  const steps = [
    { key: 'consent', label: t('onboarding.stepConsent'), done: state.hasConsent },
    { key: 'child', label: t('onboarding.stepChild'), done: state.hasChild },
    { key: 'pin', label: t('onboarding.stepPin'), done: state.hasPin },
  ];
  const current = steps.find((s) => !s.done)?.key ?? 'done';

  return (
    <>
      <PageHeader title={t('onboarding.title')} description={t('onboarding.description')} />
      <ol className="mb-6 grid gap-2 sm:grid-cols-3" aria-label={t('onboarding.steps')}>
        {steps.map((step, index) => (
          <li
            key={step.key}
            aria-current={current === step.key ? 'step' : undefined}
            className={cn(
              'flex items-center gap-3 rounded-adult border p-3',
              current === step.key ? 'border-brand bg-brand-50' : 'border-line bg-white',
            )}
          >
            <span
              className={cn(
                'flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold',
                step.done ? 'bg-success text-white' : 'bg-mist text-ink',
              )}
            >
              {step.done ? (
                <Check className="size-4" aria-label={t('onboarding.done')} />
              ) : (
                index + 1
              )}
            </span>
            <span className="font-semibold">{step.label}</span>
          </li>
        ))}
      </ol>

      <Card className="max-w-2xl">
        {current === 'consent' && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold">{t('onboarding.consentTitle')}</h2>
            <p className="text-ink-soft">{t('onboarding.consentBody')}</p>
            <ul className="list-disc space-y-1 pl-5 text-ink-soft">
              <li>{t('onboarding.consentPoint1')}</li>
              <li>{t('onboarding.consentPoint2')}</li>
              <li>{t('onboarding.consentPoint3')}</li>
            </ul>
            {consent.isError && <Alert tone="danger">{toApiError(consent.error).message}</Alert>}
            {/* Not pre-checked (doc 05): the parent has to tick it. */}
            <Checkbox
              checked={agreed}
              onChange={(event) => setAgreed(event.target.checked)}
              label={
                <Trans
                  i18nKey="onboarding.consentCheckbox"
                  values={{ version: policies.data?.privacy_policy.version }}
                  components={{
                    policy: (
                      <Link
                        to="/chinh-sach-quyen-rieng-tu"
                        target="_blank"
                        className="font-semibold text-brand underline"
                      />
                    ),
                  }}
                />
              }
            />
            <Button disabled={!agreed} loading={consent.isPending} onClick={() => consent.mutate()}>
              {t('onboarding.consentSubmit')}
            </Button>
          </div>
        )}
        {current === 'child' && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold">{t('onboarding.childTitle')}</h2>
            <ChildForm
              submitLabel={t('onboarding.childSubmit')}
              onSaved={() => queryClient.invalidateQueries({ queryKey: childrenQuery.queryKey })}
            />
          </div>
        )}
        {current === 'pin' && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold">{t('onboarding.pinTitle')}</h2>
            <p className="text-ink-soft">{t('onboarding.pinBody')}</p>
            <PinForm submitLabel={t('onboarding.pinSubmit')} />
          </div>
        )}
        {current === 'done' && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold">{t('onboarding.allDoneTitle')}</h2>
            <p className="text-ink-soft">{t('onboarding.allDoneBody')}</p>
            <div className="flex flex-wrap gap-2">
              <ButtonLink to="/phu-huynh/cho-be-hoc">{t('parentNav.childMode')}</ButtonLink>
              <Button variant="secondary" onClick={() => navigate('/phu-huynh')}>
                {t('onboarding.toOverview')}
              </Button>
            </div>
          </div>
        )}
      </Card>
    </>
  );
}
