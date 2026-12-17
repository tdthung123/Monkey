import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Play, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import {
  Badge,
  Button,
  Card,
  CardListSkeleton,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  PageHeader,
  Pager,
  SelectField,
  Skeleton,
  TextField,
  useToast,
} from '@/design-system';
import { ApiErrorAlert } from '@/features/admin/AdminUi';
import { formatDate, formatDateTime } from '@/lib/format';
import { adminApi } from '@/services/api/endpoints';
import type { AdminDataRequest } from '@/services/api/types';

const REQUEST_TONE = {
  pending: 'warning',
  processing: 'info',
  completed: 'success',
  cancelled: 'neutral',
  failed: 'danger',
} as const;

/** S-92: export / deletion requests with their legal due date; process one now. */
export function AdminDataRequestsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('');
  const [processing, setProcessing] = useState<AdminDataRequest | null>(null);
  const list = useQuery({
    queryKey: ['admin', 'data-requests', status],
    queryFn: () => adminApi.dataRequests({ status: status || undefined }),
  });
  const run = useMutation({
    mutationFn: (r: AdminDataRequest) => adminApi.processDataRequest(r.id),
    onSuccess: (result) => {
      setProcessing(null);
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast({
        message: t('dataReq.processed', { status: t(`dataReq.status.${result.status}`) }),
        tone: result.status === 'failed' ? 'danger' : 'success',
      });
    },
  });
  const [now] = useState(() => Date.now());
  return (
    <>
      <PageHeader title={t('dataReq.title')} description={t('dataReq.description')} />
      <SelectField
        className="mb-5 max-w-xs"
        label={t('dataReq.statusLabel')}
        value={status}
        onChange={(e) => setStatus(e.target.value)}
        placeholder={t('adminContent.allStatuses')}
        options={(['pending', 'processing', 'completed', 'cancelled', 'failed'] as const).map(
          (s) => ({
            value: s,
            label: t(`dataReq.status.${s}`),
          }),
        )}
      />
      {list.isPending && <CardListSkeleton />}
      {list.isError && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
      {list.isSuccess && list.data.length === 0 && <EmptyState title={t('dataReq.emptyTitle')} />}
      {list.isSuccess && list.data.length > 0 && (
        <div className="relative overflow-x-auto rounded-adult border border-line bg-white">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="bg-mist">
              <tr>
                <th className="p-3">{t('dataReq.type')}</th>
                <th className="p-3">{t('dataReq.statusLabel')}</th>
                <th className="p-3">{t('dataReq.created')}</th>
                <th className="p-3">{t('dataReq.due')}</th>
                <th className="p-3">{t('dataReq.account')}</th>
                <th className="p-3">
                  <span className="sr-only">{t('adminChildren.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.data.map((r) => {
                const overdue =
                  ['pending', 'processing'].includes(r.status) &&
                  new Date(r.due_at).getTime() < now;
                return (
                  <tr key={r.id}>
                    <td className="p-3 font-semibold">{t(`dataReq.kind.${r.request_type}`)}</td>
                    <td className="p-3">
                      <Badge tone={REQUEST_TONE[r.status]}>{t(`dataReq.status.${r.status}`)}</Badge>
                      {r.failure_reason && (
                        <p className="mt-1 text-xs text-danger">{r.failure_reason}</p>
                      )}
                    </td>
                    <td className="p-3">{formatDateTime(r.created_at)}</td>
                    <td className={overdue ? 'p-3 font-semibold text-danger' : 'p-3'}>
                      {formatDate(r.due_at)}
                      {overdue && ` · ${t('dataReq.overdue')}`}
                    </td>
                    <td className="p-3 font-mono text-xs">
                      {r.requested_by_id ?? t('dataReq.deletedAccount')}
                    </td>
                    <td className="p-3 text-right">
                      {(r.status === 'pending' || r.status === 'failed') && (
                        <Button
                          variant="secondary"
                          icon={<Play className="size-4" />}
                          onClick={() => {
                            run.reset();
                            setProcessing(r);
                          }}
                        >
                          {t('dataReq.process')}
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <ConfirmDialog
        open={processing !== null}
        title={t('dataReq.processTitle', {
          kind: processing ? t(`dataReq.kind.${processing.request_type}`) : '',
        })}
        confirmLabel={t('dataReq.process')}
        danger={processing?.request_type === 'delete'}
        loading={run.isPending}
        onConfirm={() => processing && run.mutate(processing)}
        onClose={() => setProcessing(null)}
      >
        <div className="space-y-3">
          <p>
            {processing?.request_type === 'delete'
              ? t('dataReq.processDelete')
              : t('dataReq.processExport')}
          </p>
          <ApiErrorAlert error={run.error} />
        </div>
      </ConfirmDialog>
    </>
  );
}

/** S-93: the audit log, filtered by actor, action, child and dates. */
export function AdminAuditPage() {
  const { t } = useTranslation();
  const [form, setForm] = useState({ actor: '', action: '', child_id: '', from: '', to: '' });
  const [filters, setFilters] = useState(form);
  const [page, setPage] = useState(1);
  const logs = useQuery({
    queryKey: ['admin', 'audit', filters, page],
    queryFn: () =>
      adminApi.auditLogs({
        ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)),
        page,
      }),
  });
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));
  return (
    <>
      <PageHeader title={t('audit.title')} description={t('audit.description')} />
      <form
        role="search"
        className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto_auto_auto] lg:items-end"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          setPage(1);
          setFilters({
            ...form,
            actor: form.actor.trim(),
            action: form.action.trim(),
            child_id: form.child_id.trim(),
          });
        }}
      >
        <TextField
          label={t('audit.action')}
          placeholder="admin.user_lock"
          value={form.action}
          onChange={set('action')}
        />
        <TextField label={t('audit.actor')} value={form.actor} onChange={set('actor')} />
        <TextField label={t('audit.child')} value={form.child_id} onChange={set('child_id')} />
        <TextField label={t('audit.from')} type="date" value={form.from} onChange={set('from')} />
        <TextField label={t('audit.to')} type="date" value={form.to} onChange={set('to')} />
        <Button type="submit" variant="secondary" icon={<Search className="size-4" />}>
          {t('homeAct.searchButton')}
        </Button>
      </form>
      {logs.isPending && <CardListSkeleton />}
      {logs.isError && <ErrorState error={logs.error} onRetry={() => logs.refetch()} />}
      {logs.isSuccess && logs.data.results.length === 0 && (
        <EmptyState title={t('audit.emptyTitle')} />
      )}
      {logs.isSuccess && logs.data.results.length > 0 && (
        <>
          <div className="relative overflow-x-auto rounded-adult border border-line bg-white">
            <table className="w-full min-w-[48rem] text-left text-sm">
              <thead className="bg-mist">
                <tr>
                  <th className="p-3">{t('audit.when')}</th>
                  <th className="p-3">{t('audit.action')}</th>
                  <th className="p-3">{t('audit.actor')}</th>
                  <th className="p-3">{t('audit.target')}</th>
                  <th className="p-3">{t('audit.details')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line align-top">
                {logs.data.results.map((row) => (
                  <tr key={row.id}>
                    <td className="p-3 whitespace-nowrap">{formatDateTime(row.created_at)}</td>
                    <td className="p-3 font-mono text-xs">{row.action}</td>
                    <td className="p-3 text-xs">
                      {row.actor_role && <Badge>{row.actor_role}</Badge>}
                      <span className="mt-1 block font-mono break-all">{row.actor_id ?? '–'}</span>
                    </td>
                    <td className="p-3 text-xs">
                      {row.target_type}{' '}
                      <span className="block font-mono break-all">{row.target_id}</span>
                    </td>
                    <td className="p-3 font-mono text-xs break-all">
                      {Object.keys(row.metadata ?? {}).length > 0
                        ? JSON.stringify(row.metadata)
                        : ''}
                      {row.request_id && (
                        <span className="block text-ink-soft">req {row.request_id}</span>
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
              hasPrevious={!!logs.data.previous}
              hasNext={!!logs.data.next}
              onChange={setPage}
            />
          </div>
        </>
      )}
    </>
  );
}

/** S-94: anonymous, aggregated usage over the last 30 days. */
export function AdminUsagePage() {
  const { t } = useTranslation();
  const usage = useQuery({ queryKey: ['admin', 'usage'], queryFn: adminApi.usage });
  if (usage.isPending) return <Skeleton className="h-80" />;
  if (usage.isError) return <ErrorState error={usage.error} onRetry={() => usage.refetch()} />;
  const activity = usage.data.activity.map((d) => ({
    label: formatDate(d.day).slice(0, 5),
    results: d.results,
    children: d.active_children,
  }));
  const byDay = new Map<string, { label: string; parent: number; teacher: number }>();
  usage.data.signups.forEach((s) => {
    const row = byDay.get(s.day) ?? { label: formatDate(s.day).slice(0, 5), parent: 0, teacher: 0 };
    if (s.role === 'parent' || s.role === 'teacher') row[s.role] += s.count;
    byDay.set(s.day, row);
  });
  const signups = [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => v);
  const total = (k: 'results' | 'parent' | 'teacher') =>
    k === 'results'
      ? activity.reduce((s, d) => s + d.results, 0)
      : signups.reduce((s, d) => s + d[k], 0);

  return (
    <>
      <PageHeader title={t('usage.title')} description={t('usage.description')} />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Card className="p-4 sm:p-4">
          <p className="text-2xl font-bold">{total('results')}</p>
          <p className="text-sm text-ink-soft">{t('usage.results30')}</p>
        </Card>
        <Card className="p-4 sm:p-4">
          <p className="text-2xl font-bold">{total('parent')}</p>
          <p className="text-sm text-ink-soft">{t('usage.parents30')}</p>
        </Card>
        <Card className="p-4 sm:p-4">
          <p className="text-2xl font-bold">{total('teacher')}</p>
          <p className="text-sm text-ink-soft">{t('usage.teachers30')}</p>
        </Card>
      </div>
      <UsageChart
        title={t('usage.activityTitle')}
        data={activity}
        bar={{ key: 'children', name: t('usage.activeChildren') }}
        line={{ key: 'results', name: t('usage.results') }}
        empty={t('usage.noActivity')}
      />
      <UsageChart
        title={t('usage.signupsTitle')}
        data={signups}
        bar={{ key: 'parent', name: t('usage.parents') }}
        line={{ key: 'teacher', name: t('usage.teachers') }}
        empty={t('usage.noSignups')}
      />
    </>
  );
}

function UsageChart({
  title,
  data,
  bar,
  line,
  empty,
}: {
  title: string;
  data: Array<Record<string, string | number>>;
  bar: { key: string; name: string };
  line: { key: string; name: string };
  empty: string;
}) {
  return (
    <section className="mb-6 space-y-3">
      <h2 className="text-lg font-bold">{title}</h2>
      {data.length === 0 ? (
        <p className="text-ink-soft">{empty}</p>
      ) : (
        <Card className="relative p-3 sm:p-4">
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="label" fontSize={12} />
                <YAxis fontSize={12} allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey={bar.key}
                  name={bar.name}
                  fill="#1d5b79"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
                <Line
                  dataKey={line.key}
                  name={line.name}
                  stroke="#e8890c"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="sr-only">
            <table>
              <caption>{title}</caption>
              <thead>
                <tr>
                  <th>{title}</th>
                  <th>{bar.name}</th>
                  <th>{line.name}</th>
                </tr>
              </thead>
              <tbody>
                {data.map((d) => (
                  <tr key={String(d.label)}>
                    <td>{d.label}</td>
                    <td>{d[bar.key]}</td>
                    <td>{d[line.key]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </section>
  );
}
