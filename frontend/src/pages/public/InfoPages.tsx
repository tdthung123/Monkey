import { useQuery } from '@tanstack/react-query';
import { Mail } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Alert, ButtonLink, Skeleton } from '@/design-system';
import { config } from '@/lib/config';
import { policiesQuery } from '@/services/api/queries';

import { ArticlePage, ContentSections } from './ContentSections';

/** S-02 */
export function ForParentsPage() {
  const { t } = useTranslation();
  return (
    <ArticlePage title={t('forParents.title')} intro={t('forParents.intro')}>
      <ContentSections i18nKey="forParents.sections" />
      <ButtonLink to="/dang-ky" size="lg" className="mt-10">
        {t('home.ctaParent')}
      </ButtonLink>
    </ArticlePage>
  );
}

/** S-03 */
export function ForTeachersPage() {
  const { t } = useTranslation();
  return (
    <ArticlePage title={t('forTeachers.title')} intro={t('forTeachers.intro')}>
      <ContentSections i18nKey="forTeachers.sections" />
      <ButtonLink to="/dang-ky-giao-vien" size="lg" className="mt-10">
        {t('forTeachers.cta')}
      </ButtonLink>
    </ArticlePage>
  );
}

function PolicyVersion({ doc }: { doc: 'terms' | 'privacy_policy' }) {
  const { t } = useTranslation();
  const policies = useQuery(policiesQuery);
  if (policies.isPending) return <Skeleton className="h-6 w-40" />;
  if (policies.isError) return null;
  return (
    <p className="text-sm font-semibold">
      {t('legal.version', { version: policies.data[doc].version })}
    </p>
  );
}

/** S-04 / S-05: summary of what the approved design commits to. The full legal text is
 * written and reviewed by a lawyer before public launch (SRS §6). */
function LegalPage({
  doc,
  titleKey,
  sectionsKey,
}: {
  doc: 'terms' | 'privacy_policy';
  titleKey: string;
  sectionsKey: string;
}) {
  const { t } = useTranslation();
  return (
    <ArticlePage
      title={t(titleKey)}
      intro={
        <div className="space-y-4">
          <PolicyVersion doc={doc} />
          <Alert tone="warning">{t('legal.draftNotice')}</Alert>
        </div>
      }
    >
      <ContentSections i18nKey={sectionsKey} />
    </ArticlePage>
  );
}

export function PrivacyPage() {
  return <LegalPage doc="privacy_policy" titleKey="privacy.title" sectionsKey="privacy.sections" />;
}

export function TermsPage() {
  return <LegalPage doc="terms" titleKey="terms.title" sectionsKey="terms.sections" />;
}

/** S-06: questions and the support mailbox (no chat form, doc 11). */
export function FaqPage() {
  const { t } = useTranslation();
  const faqs = t('faq.items', { returnObjects: true }) as Array<{ q: string; a: string }> | string;
  return (
    <ArticlePage title={t('faq.title')}>
      <div className="space-y-3">
        {Array.isArray(faqs) &&
          faqs.map((item) => (
            <details key={item.q} className="group rounded-adult border border-line bg-white">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 p-4 font-semibold">
                {item.q}
                <span aria-hidden className="text-brand transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="px-4 pb-4 leading-7 text-ink-soft">{item.a}</p>
            </details>
          ))}
      </div>
      <section className="mt-10 rounded-adult bg-sky-50 p-6">
        <h2 className="text-xl font-bold">{t('faq.contactTitle')}</h2>
        {config.supportEmail ? (
          <a
            href={`mailto:${config.supportEmail}`}
            className="mt-2 inline-flex min-h-11 items-center gap-2 font-semibold text-brand hover:underline"
          >
            <Mail className="size-5" aria-hidden /> {config.supportEmail}
          </a>
        ) : (
          <p className="mt-2 text-ink-soft">{t('faq.contactNotConfigured')}</p>
        )}
      </section>
    </ArticlePage>
  );
}
