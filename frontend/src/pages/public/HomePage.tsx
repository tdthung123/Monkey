import { useQuery } from '@tanstack/react-query';
import { BadgeCheck, ExternalLink, HeartHandshake, ShieldCheck, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ButtonLink, ErrorState, Skeleton } from '@/design-system';
import { cn } from '@/lib/cn';
import { CATEGORY_BG } from '@/lib/category-colors';
import { CategoryIcon } from '@/lib/visuals';
import { publicApi } from '@/services/api/endpoints';

/** S-01 */
export function HomePage() {
  const { t } = useTranslation();
  const categories = useQuery({
    queryKey: ['public', 'categories'],
    queryFn: publicApi.categories,
  });
  const stats = useQuery({ queryKey: ['public', 'stats'], queryFn: publicApi.stats });
  const curriculum = useQuery({
    queryKey: ['public', 'curriculum'],
    queryFn: publicApi.curriculum,
  });

  const promises = [
    { icon: HeartHandshake, title: t('home.promiseFreeTitle'), body: t('home.promiseFreeBody') },
    { icon: BadgeCheck, title: t('home.promiseNoAdsTitle'), body: t('home.promiseNoAdsBody') },
    { icon: ShieldCheck, title: t('home.promiseSafeTitle'), body: t('home.promiseSafeBody') },
  ];
  const statItems = stats.data
    ? [
        { label: t('home.statLessons'), value: stats.data.lessons },
        { label: t('home.statGames'), value: stats.data.games },
        { label: t('home.statHomeActivities'), value: stats.data.home_activities },
      ].filter((item) => item.value > 0)
    : [];

  return (
    <>
      {/* Hero */}
      <section className="bg-gradient-to-b from-sky-50 to-cream">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 md:py-20">
          <div className="space-y-6">
            <p className="inline-flex items-center gap-2 rounded-full bg-sun px-3 py-1 text-sm font-semibold">
              <Sparkles className="size-4" aria-hidden /> {t('home.badge')}
            </p>
            <h1 className="text-4xl font-extrabold leading-tight sm:text-5xl">{t('home.title')}</h1>
            <p className="text-lg text-ink-soft">{t('home.subtitle')}</p>
            <div className="flex flex-wrap gap-3">
              <ButtonLink to="/dang-ky" size="lg">
                {t('home.ctaParent')}
              </ButtonLink>
              <ButtonLink to="/danh-cho-giao-vien" size="lg" variant="secondary">
                {t('home.ctaTeacher')}
              </ButtonLink>
            </div>
          </div>
          <div aria-hidden className="grid grid-cols-3 gap-3 font-child sm:gap-4">
            {['sky', 'mint', 'sun', 'peach', 'lavender', 'rose'].map((color, i) => (
              <div
                key={color}
                className={cn(
                  'flex aspect-square items-center justify-center rounded-child text-4xl font-extrabold text-ink sm:text-5xl',
                  CATEGORY_BG[color],
                  i % 2 === 1 && 'translate-y-4',
                )}
              >
                {['A', '1', '▲', '🌱', '🧩', '😊'][i]}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Promises */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <ul className="grid gap-4 md:grid-cols-3">
          {promises.map(({ icon: Icon, title, body }) => (
            <li key={title} className="rounded-adult border border-line bg-white p-6">
              <Icon className="size-8 text-brand" aria-hidden />
              <h2 className="mt-3 text-lg font-bold">{title}</h2>
              <p className="mt-1 text-ink-soft">{body}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Six learning areas */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6" aria-labelledby="areas-title">
        <h2 id="areas-title" className="text-3xl font-extrabold">
          {t('home.areasTitle')}
        </h2>
        <p className="mt-2 max-w-2xl text-ink-soft">{t('home.areasSubtitle')}</p>
        <div className="mt-6">
          {categories.isPending && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-36" />
              ))}
            </div>
          )}
          {categories.isError && (
            <ErrorState error={categories.error} onRetry={() => categories.refetch()} />
          )}
          {categories.isSuccess && (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {categories.data.map((category) => (
                <li
                  key={category.code}
                  className={cn('rounded-adult p-6', CATEGORY_BG[category.color_token] ?? 'bg-sky')}
                >
                  <span className="flex size-12 items-center justify-center rounded-full bg-white/70">
                    <CategoryIcon iconKey={category.icon_key} className="size-6 text-ink" />
                  </span>
                  <h3 className="mt-3 text-lg font-bold">{category.name}</h3>
                  <p className="mt-1 text-ink">{category.description}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
        {statItems.length > 0 && (
          <dl className="mt-8 grid grid-cols-3 gap-4 rounded-adult border border-line bg-white p-6 text-center">
            {statItems.map((item) => (
              <div key={item.label}>
                <dt className="text-sm text-ink-soft">{item.label}</dt>
                <dd className="text-3xl font-extrabold tabular-nums">{item.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      {/* Curriculum sources */}
      <section className="bg-white" aria-labelledby="sources-title">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <h2 id="sources-title" className="text-3xl font-extrabold">
            {t('home.sourcesTitle')}
          </h2>
          <p className="mt-2 max-w-3xl text-ink-soft">{t('home.sourcesSubtitle')}</p>
          <div className="mt-6">
            {curriculum.isPending && <Skeleton className="h-28" />}
            {curriculum.isError && (
              <ErrorState error={curriculum.error} onRetry={() => curriculum.refetch()} />
            )}
            {curriculum.isSuccess && (
              <ul className="space-y-4">
                {curriculum.data.map((source) => (
                  <li key={source.code} className="rounded-adult border border-line p-5">
                    <p className="font-bold">
                      {source.document_number} – {source.title}
                    </p>
                    <p className="mt-1 text-sm text-ink-soft">
                      {t('home.sourceMeta', {
                        issuer: source.issuer,
                        date: new Date(source.issued_on).toLocaleDateString(),
                        count: source.items.length,
                      })}
                    </p>
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex min-h-11 items-center gap-1 font-semibold text-brand hover:underline"
                    >
                      {t('home.sourceLink')} <ExternalLink className="size-4" aria-hidden />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Audiences */}
      <section className="mx-auto grid max-w-6xl gap-4 px-4 py-12 sm:px-6 md:grid-cols-2">
        <div className="rounded-adult bg-mint-50 p-6 sm:p-8">
          <h2 className="text-2xl font-bold">{t('home.forParentsTitle')}</h2>
          <p className="mt-2 text-ink-soft">{t('home.forParentsBody')}</p>
          <Link
            to="/danh-cho-phu-huynh"
            className="mt-4 inline-flex min-h-11 items-center font-semibold text-brand hover:underline"
          >
            {t('home.learnMore')}
          </Link>
        </div>
        <div className="rounded-adult bg-peach-50 p-6 sm:p-8">
          <h2 className="text-2xl font-bold">{t('home.forTeachersTitle')}</h2>
          <p className="mt-2 text-ink-soft">{t('home.forTeachersBody')}</p>
          <Link
            to="/danh-cho-giao-vien"
            className="mt-4 inline-flex min-h-11 items-center font-semibold text-brand hover:underline"
          >
            {t('home.learnMore')}
          </Link>
        </div>
      </section>
    </>
  );
}
