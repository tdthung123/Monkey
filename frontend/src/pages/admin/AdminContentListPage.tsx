import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Plus, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import {
  Badge,
  ButtonLink,
  Button,
  CardListSkeleton,
  EmptyState,
  ErrorState,
  PageHeader,
  Pager,
  SelectField,
  TextField,
} from '@/design-system';
import { StatusBadge } from '@/features/admin/AdminUi';
import { CONTENT_PATHS, ageText, useAdminAccess } from '@/features/admin/admin-utils';
import { adminApi, type ContentKind } from '@/services/api/endpoints';
import type { ContentStatus } from '@/services/api/types';

interface Row {
  id: string;
  title: string;
  skill: string;
  status: ContentStatus;
  version?: number;
  is_demo: boolean;
  min_age_months: number;
  max_age_months: number;
}

/** S-85 / S-86 / S-88 lists: filter by status, skill and title. */
export function AdminContentListPage({ kind }: { kind: ContentKind }) {
  const { t } = useTranslation();
  const { can } = useAdminAccess();
  const [status, setStatus] = useState('');
  const [skill, setSkill] = useState('');
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const skills = useQuery({ queryKey: ['admin', 'skills'], queryFn: adminApi.skills });
  const list = useQuery({
    queryKey: ['admin', kind, status, skill, search, page],
    queryFn: () =>
      adminApi.contentList<Row>(kind, {
        status: status || undefined,
        skill: skill || undefined,
        search: search || undefined,
        page,
      }),
  });
  const skillName = (code: string) => skills.data?.find((s) => s.code === code)?.name ?? code;
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setSearch(text.trim());
  };

  return (
    <>
      <PageHeader
        title={t(`contentKind.${kind}.title`)}
        description={t(`contentKind.${kind}.description`)}
        actions={
          can('content_editor') && (
            <ButtonLink to={`${CONTENT_PATHS[kind]}/moi`} icon={<Plus className="size-4" />}>
              {t(`contentKind.${kind}.new`)}
            </ButtonLink>
          )
        }
      />
      <form
        role="search"
        onSubmit={onSubmit}
        className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_2fr_auto] lg:items-end"
      >
        <SelectField
          label={t('adminContent.status')}
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value);
          }}
          placeholder={t('adminContent.allStatuses')}
          options={(['draft', 'in_review', 'published', 'archived'] as const).map((s) => ({
            value: s,
            label: t(`contentStatus.${s}`),
          }))}
        />
        <SelectField
          label={t('adminContent.skill')}
          value={skill}
          onChange={(e) => {
            setPage(1);
            setSkill(e.target.value);
          }}
          placeholder={t('adminContent.allSkills')}
          options={(skills.data ?? []).map((s) => ({ value: s.code, label: s.name }))}
        />
        <TextField
          label={t('homeAct.search')}
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <Button type="submit" variant="secondary" icon={<Search className="size-4" />}>
          {t('homeAct.searchButton')}
        </Button>
      </form>
      {list.isPending && <CardListSkeleton />}
      {list.isError && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
      {list.isSuccess && list.data.results.length === 0 && (
        <EmptyState title={t('adminContent.emptyTitle')} description={t('adminContent.empty')} />
      )}
      {list.isSuccess && list.data.results.length > 0 && (
        <>
          <ul className="divide-y divide-line rounded-adult border border-line bg-white">
            {list.data.results.map((row) => (
              <li key={row.id}>
                <Link
                  to={`${CONTENT_PATHS[kind]}/${row.id}`}
                  className="flex flex-col gap-2 p-4 hover:bg-mist/60 focus-visible:ring-3 focus-visible:ring-brand/30 sm:flex-row sm:items-center"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{row.title}</span>
                    <span className="block text-sm text-ink-soft">
                      {skillName(row.skill)} ·{' '}
                      {t('homeAct.ages', {
                        range: ageText(row.min_age_months, row.max_age_months),
                      })}
                      {row.version !== undefined &&
                        ` · ${t('adminContent.version', { n: row.version })}`}
                    </span>
                  </span>
                  <span className="flex flex-wrap items-center gap-2">
                    {row.is_demo && <Badge tone="warning">{t('adminChildren.demo')}</Badge>}
                    <StatusBadge status={row.status} />
                    <ChevronRight className="size-4 text-ink-soft" aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-4">
            <Pager
              page={page}
              hasPrevious={!!list.data.previous}
              hasNext={!!list.data.next}
              onChange={setPage}
            />
          </div>
        </>
      )}
    </>
  );
}

export function AdminLessonsPage() {
  return <AdminContentListPage kind="lessons" />;
}
export function AdminGamesPage() {
  return <AdminContentListPage kind="games" />;
}
export function AdminHomeActivitiesPage() {
  return <AdminContentListPage kind="home-activities" />;
}
