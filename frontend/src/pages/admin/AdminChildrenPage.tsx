import { useMutation, useQuery } from '@tanstack/react-query';
import { Eye, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Alert,
  Badge,
  Button,
  CardListSkeleton,
  EmptyState,
  ErrorState,
  Modal,
  PageHeader,
  Pager,
  SelectField,
  TextAreaField,
  TextField,
} from '@/design-system';
import { useAdminAccess } from '@/features/admin/admin-utils';
import { ApiErrorAlert } from '@/features/admin/AdminUi';
import { formatDateTime } from '@/lib/format';
import { adminApi } from '@/services/api/endpoints';
import type { AdminChildRow } from '@/services/api/types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** S-83: children at the minimum (no names); details only through a logged, reasoned request. */
export function AdminChildrenPage() {
  const { t } = useTranslation();
  const { isSuper } = useAdminAccess();
  const [status, setStatus] = useState('');
  const [text, setText] = useState('');
  const [idFilter, setIdFilter] = useState('');
  const [idError, setIdError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [opening, setOpening] = useState<AdminChildRow | null>(null);
  const children = useQuery({
    queryKey: ['admin', 'children', status, idFilter, page],
    queryFn: () =>
      adminApi.children({ status: status || undefined, id: idFilter || undefined, page }),
  });
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const value = text.trim();
    if (value && !UUID.test(value)) return setIdError(t('adminChildren.badId'));
    setIdError(null);
    setPage(1);
    setIdFilter(value);
  };

  return (
    <>
      <PageHeader title={t('adminChildren.title')} description={t('adminChildren.description')} />
      <form
        role="search"
        onSubmit={onSubmit}
        className="mb-5 grid gap-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end"
      >
        <SelectField
          label={t('adminChildren.status')}
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value);
          }}
          placeholder={t('adminUsers.allStates')}
          options={['active', 'paused', 'deleted'].map((s) => ({
            value: s,
            label: t(`adminChildren.state.${s}`),
          }))}
        />
        <TextField
          label={t('adminChildren.id')}
          value={text}
          error={idError ?? undefined}
          onChange={(e) => setText(e.target.value)}
        />
        <Button type="submit" variant="secondary" icon={<Search className="size-4" />}>
          {t('homeAct.searchButton')}
        </Button>
      </form>
      {!isSuper && (
        <Alert tone="info" className="mb-4">
          {t('adminChildren.superOnly')}
        </Alert>
      )}
      {children.isPending && <CardListSkeleton />}
      {children.isError && <ErrorState error={children.error} onRetry={() => children.refetch()} />}
      {children.isSuccess && children.data.results.length === 0 && (
        <EmptyState title={t('adminChildren.emptyTitle')} />
      )}
      {children.isSuccess && children.data.results.length > 0 && (
        <>
          <div className="relative overflow-x-auto rounded-adult border border-line bg-white">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead className="bg-mist">
                <tr>
                  <th className="p-3">{t('adminChildren.id')}</th>
                  <th className="p-3">{t('adminChildren.ageGroup')}</th>
                  <th className="p-3">{t('adminChildren.status')}</th>
                  <th className="p-3">
                    <span className="sr-only">{t('adminChildren.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {children.data.results.map((c) => (
                  <tr key={c.id}>
                    <td className="p-3 font-mono text-xs">{c.id}</td>
                    <td className="p-3">{t('ageGroup.label', { group: c.age_group })}</td>
                    <td className="p-3">
                      <span className="flex flex-wrap gap-1">
                        <Badge>
                          {t(`adminChildren.state.${c.status}`, { defaultValue: c.status })}
                        </Badge>
                        {c.deleted && <Badge tone="danger">{t('adminChildren.deleted')}</Badge>}
                        {c.is_demo && <Badge tone="warning">{t('adminChildren.demo')}</Badge>}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      {isSuper && (
                        <Button
                          variant="ghost"
                          icon={<Eye className="size-4" />}
                          onClick={() => setOpening(c)}
                        >
                          {t('adminChildren.open')}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4">
            <Pager
              page={page}
              hasPrevious={!!children.data.previous}
              hasNext={!!children.data.next}
              onChange={setPage}
            />
          </div>
        </>
      )}
      {opening && (
        <AccessDialog key={opening.id} child={opening} onClose={() => setOpening(null)} />
      )}
    </>
  );
}

function AccessDialog({ child, onClose }: { child: AdminChildRow; onClose: () => void }) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const [tooShort, setTooShort] = useState(false);
  const access = useMutation({ mutationFn: () => adminApi.childAccess(child.id, reason.trim()) });
  const d = access.data;
  return (
    <Modal open onClose={onClose} title={t('adminChildren.accessTitle')}>
      {d ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-ink-soft">{t('adminChildren.name')}</dt>
          <dd className="font-semibold">{d.display_name}</dd>
          <dt className="text-ink-soft">{t('adminChildren.ageGroup')}</dt>
          <dd>{t('ageGroup.label', { group: d.age_group })}</dd>
          <dt className="text-ink-soft">{t('adminChildren.parent')}</dt>
          <dd>{d.parent.email}</dd>
          <dt className="text-ink-soft">{t('adminChildren.createdAt')}</dt>
          <dd>{formatDateTime(d.created_at)}</dd>
          <dt className="text-ink-soft">{t('adminChildren.results')}</dt>
          <dd>{d.results}</dd>
          <dt className="text-ink-soft">{t('adminChildren.teachers')}</dt>
          <dd>{d.teacher_permissions}</dd>
        </dl>
      ) : (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (reason.trim().length < 10) return setTooShort(true);
            access.mutate();
          }}
        >
          <Alert tone="warning">{t('adminChildren.accessWarning')}</Alert>
          <TextAreaField
            label={t('adminChildren.reason')}
            hint={t('adminChildren.reasonHint')}
            rows={3}
            maxLength={300}
            value={reason}
            error={tooShort ? t('adminChildren.reasonShort') : undefined}
            onChange={(e) => {
              setTooShort(false);
              setReason(e.target.value);
            }}
          />
          <ApiErrorAlert error={access.error} />
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={access.isPending}>
              {t('adminChildren.openConfirm')}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
