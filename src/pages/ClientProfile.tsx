import { useState, useRef, useEffect } from 'react';
import {
  Link,
  useLocation,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { studioRequest } from '../data/api';
import { dateLabel, money, type Client } from '../data/model';
import { Button } from '../components/controls/Fields';
import { Action, Heading, Panel, Rows, csv } from '../components/ui';
import { useClientRead } from './Clients';
import { Billing, type ClientLedger } from './Billing';
import { JobLinks } from './Editing';

type Profile = {
  revision: number;
  client: Client;
  account: ClientLedger;
  jobs: {
    total: number;
    items: {
      id: string;
      name: string;
      ref: string;
      scope: string[];
      stage: string;
    }[];
  };
  counts: { bookings: number; estimates: number };
  bookings: {
    id: string;
    status: string;
    name?: string;
    dates: string[];
    balancePaise: number;
  }[];
  estimates: { id: string; accepted: boolean; totalPaise: number }[];
};
// The project selector and payment allocation form need all eligible targets,
// even when a single client has more than a page of bookings.
async function readProfile(path: string, signal: AbortSignal) {
  const data = await studioRequest<Profile>(path, undefined, signal);
  const { projects, counts } = data.account;
  for (let n = 2; projects.length < counts.projects; n++) {
    const page = await studioRequest<{
      items: ClientLedger['projects'];
      revision: number;
      total: number;
    }>(path + '&projectPage=' + n, undefined, signal);
    if (
      page.revision !== data.revision ||
      page.total !== counts.projects ||
      !page.items.length
    )
      throw new Error('Projects changed. Refresh this client.');
    projects.push(...page.items);
  }
  return data;
}
export default function ClientProfile({ verified }: { verified: boolean }) {
  const { id } = useParams();
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  const filters = new URLSearchParams();
  for (const k of [
    'jobs',
    'bookings',
    'estimates',
    'payments',
    'invoices',
    'events',
    'q',
    'project',
    'mode',
    'from',
    'to',
  ]) {
    const value = params.get(k);
    if (value) filters.set(k, value);
  }
  const path = 'clients/' + encodeURIComponent(id!) + '?' + filters;
  // The balances pager uses the selector options already loaded for this client.
  const projectPage = params.get('projects');
  if (projectPage && /^[1-9]\d{0,4}$/.test(projectPage))
    filters.set('projects', projectPage);
  const { data, reload, status, pending } = useClientRead<Profile>(
    path,
    verified,
    readProfile,
  );
  const [exportError, setExportError] = useState('');
  const exporting = useRef<AbortController | null>(null);
  useEffect(() => () => exporting.current?.abort(), [path, verified]);
  const back = (
    <Link
      to={{ pathname: '/clients', search: state?.search || '' }}
      state={{ previous: state?.previous }}
      className="text-accent"
    >
      ← Back to Clients
    </Link>
  );
  if (!data)
    return (
      <>
        {back}
        <Panel>{status}</Panel>
      </>
    );
  const c = data.client;
  const patch = (values: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(values)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next, { replace: true, state });
  };
  const pager = (k: string, total: number) => {
    const n = Number(filters.get(k) || 1);
    if (total <= 25 && n === 1) return null;
    return (
      <div className="actions">
        <Button
          disabled={pending || n <= 1}
          onClick={() => patch({ [k]: String(n - 1) })}
        >
          Previous
        </Button>
        {n} / {Math.ceil(total / 25)}
        <Button
          disabled={pending || n * 25 >= total}
          onClick={() => patch({ [k]: String(n + 1) })}
        >
          Next
        </Button>
      </div>
    );
  };
  const exportPayments = async () => {
    if (exporting.current || pending) return;
    const controller = new AbortController();
    exporting.current = controller;
    setExportError('');
    try {
      const rows = [];
      let n = 1;
      do {
        const result = await studioRequest<{
          items: Pick<
            ClientLedger['payments'][number],
            'date' | 'kind' | 'number' | 'mode' | 'visiblePaise'
          >[];
          revision: number;
          total: number;
        }>(path + '&exportPage=' + n++, undefined, controller.signal);
        if (result.revision !== data.revision)
          throw new Error(
            'Payments changed. Refresh the client before exporting.',
          );
        for (const r of result.items)
          rows.push([r.date, r.kind, r.number, r.mode, r.visiblePaise / 100]);
        if (rows.length >= result.total || !result.items.length) break;
      } while (!controller.signal.aborted);
      if (!controller.signal.aborted)
        csv('payments', [
          ['Date', 'Type', 'Receipt', 'Method', 'Amount'],
          ...rows,
        ]);
    } catch (err) {
      if (!controller.signal.aborted)
        setExportError(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      exporting.current = null;
    }
  };
  return (
    <>
      {back}
      <Heading
        eyebrow="Client Record"
        title={c.name}
        actions={
          <Action to={'/estimates/new?client=' + c.id} primary>
            New Booking for Client
          </Action>
        }
      />
      <JobLinks clientId={c.id} linked={data.jobs} />
      {pager('jobs', data.jobs.total)}
      {(c.phone || c.couple || c.address) && (
        <p className="quiet">
          {[c.phone, c.couple, c.address].filter(Boolean).join(' · ')}
        </p>
      )}
      {status}
      {exportError && <p role="alert">{exportError}</p>}
      <Billing
        clientId={c.id}
        scoped={{
          client: c,
          ledger: data.account,
          revision: data.revision,
          pending,
          reload,
          pager,
          filters,
          patch,
          exportPayments,
        }}
      />
      <Panel title="Linked Bookings">
        <Rows
          head={['Booking', 'Schedule', 'Balance due']}
          rows={data.bookings.map((b) => [
            <Action to={'/bookings/' + b.id}>
              {b.status} · {b.name ?? 'Booking'}
            </Action>,
            b.dates.map(dateLabel).join(' · '),
            money(b.balancePaise / 100),
          ])}
        />
        {pager('bookings', data.counts.bookings)}
      </Panel>
      <Panel title="Estimate History">
        <Rows
          head={['Estimate', 'Status', 'Total']}
          rows={data.estimates.map((q) => [
            <Action to={'/estimates/' + q.id}>View Estimate</Action>,
            q.accepted ? 'Accepted' : 'Draft',
            money(q.totalPaise / 100),
          ])}
        />
        {pager('estimates', data.counts.estimates)}
      </Panel>
    </>
  );
}
