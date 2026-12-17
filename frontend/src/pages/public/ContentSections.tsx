import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

export interface ContentSection {
  title: string;
  paragraphs?: string[];
  items?: string[];
}

/** Long-form text kept in the i18n files (both languages), rendered as plain text. */
export function ContentSections({ i18nKey }: { i18nKey: string }) {
  const { t } = useTranslation();
  const sections = t(i18nKey, { returnObjects: true }) as ContentSection[] | string;
  if (!Array.isArray(sections)) return null;
  return (
    <div className="space-y-8">
      {sections.map((section) => (
        <section key={section.title} className="space-y-3">
          <h2 className="text-xl font-bold sm:text-2xl">{section.title}</h2>
          {section.paragraphs?.map((paragraph) => (
            <p key={paragraph} className="leading-7 text-ink-soft">
              {paragraph}
            </p>
          ))}
          {section.items && (
            <ul className="list-disc space-y-2 pl-6 leading-7 text-ink-soft marker:text-brand">
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}

export function ArticlePage({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-3xl font-extrabold sm:text-4xl">{title}</h1>
      {intro && <div className="mt-4 text-lg text-ink-soft">{intro}</div>}
      <div className="mt-8">{children}</div>
    </article>
  );
}
