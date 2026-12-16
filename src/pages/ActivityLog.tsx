import { Link, useSearchParams } from 'react-router-dom';
import { BusinessActivity } from './Operations';
import { useState, useEffect } from 'react';
import { Dialog } from '../components/ui';
import { Button, Input } from '../components/controls/Fields';
import { DatePicker, Option, Select } from '../components/controls';
import Icon from '../components/WorkspaceIcon';
import { studioRequest } from '../data/api';
import './activity.css';

type Activity = {
  action: string;
  label: string;
  actor?: string;
  actorName?: string;
  target?: string;
  targetName?: string;
  timestamp: string;
  result: 'success' | 'failure';
};
type Results = {
  total: number;
  types: { value: string; title: string }[];
  items: Activity[];
};
const defaults = {
  q: '',
  action: '',
  status: '',
  from: '',
  to: '',
  page: 1,
  size: '25',
};
const date = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const time = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
});
function boundary(value: string, next = false) {
  const day = new Date(value + 'T00:00:00');
  if (next) day.setDate(day.getDate() + 1);
  return day.toISOString();
}
function endpoint({
  q,
  action,
  status,
  from,
  to,
  page,
  size,
}: typeof defaults) {
  const query = new URLSearchParams({ page: String(page), size });
  if (q) query.set('q', q);
  if (action) query.set('action', action);
  if (status) query.set('status', status);
  if (from) query.set('from', boundary(from));
  if (to) query.set('until', boundary(to, true));
  return 'audit?' + query;
}
function Identity({
  event,
  target = false,
  full = false,
}: {
  event: Activity;
  target?: boolean;
  full?: boolean;
}) {
  const email = target ? event.target : event.actor;
  const name = target ? event.targetName : event.actorName;
  if (!email)
    return (
      <span className="text-muted">
        {target ? '—' : event.action === 'auth.login' ? 'Unknown' : 'System'}
      </span>
    );
  if (target && !full && email === event.actor)
    return <span className="text-muted">Self</span>;
  const initials = (name || email)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
  return (
    <div className="flex min-w-0 items-center gap-2">
      {!target && (
        <span
          aria-hidden
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-surface-muted text-xs font-semibold text-muted"
        >
          {initials}
        </span>
      )}
      <div className="min-w-0 [overflow-wrap:anywhere]">
        {name && name !== email && (
          <strong className="block font-medium">{name}</strong>
        )}
        <span className={name && name !== email ? 'text-xs text-muted' : ''}>
          {email}
        </span>
        {!target &&
          event.action === 'auth.login' &&
          event.result === 'failure' && (
            <span className="block text-xs text-muted">Unverified attempt</span>
          )}
      </div>
    </div>
  );
}
function Outcome({ event }: { event: Activity }) {
  const ok = event.result === 'success';
  return (
    <span
      className={
        'inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium ' +
        (ok
          ? 'bg-success-surface text-success'
          : 'bg-danger-surface text-danger')
      }
    >
      <span className="size-1.5 rounded-full bg-current" />
      {ok ? 'Success' : 'Failed'}
    </span>
  );
}
function ActivityName({ event }: { event: Activity }) {
  const group = event.action.split('.')[0];
  return (
    <div className="flex items-center gap-2 font-medium">
      <span className="size-[18px] shrink-0 text-accent">
        <Icon
          name={
            group === 'invitation' ||
            group === 'session' ||
            group === 'member' ||
            group === 'auth'
              ? group
              : 'history'
          }
        />
      </span>
      {event.label}
    </div>
  );
}
function Stamp({ event }: { event: Activity }) {
  const instant = new Date(event.timestamp);
  return (
    <time dateTime={event.timestamp}>
      {date.format(instant)}
      <span className="block text-xs text-muted">{time.format(instant)}</span>
    </time>
  );
}
function Details({ event, close }: { event: Activity; close: () => void }) {
  return (
    <Dialog title="Activity details" onClose={close}>
      <dl className="divide-y divide-line">
        {Object.entries({
          Activity: <ActivityName event={event} />,
          'Event identifier': <code className="text-xs">{event.action}</code>,
          'Performed by': <Identity event={event} />,
          'Affected account': <Identity event={event} target full />,
          'Date & time': <Stamp event={event} />,
          Status: <Outcome event={event} />,
        }).map(([title, value]) => (
          <div
            key={title}
            className="grid grid-cols-[38%_1fr] items-center gap-2 py-3 [overflow-wrap:anywhere]"
          >
            <dt className="text-muted">{title}</dt>
            <dd className="min-w-0">{value}</dd>
          </div>
        ))}
      </dl>
    </Dialog>
  );
}
export default function ActivityLog() {
  const [params] = useSearchParams();
  return params.has('business') ? (
    <div className="stack">
      <h1>Activity Log</h1>
      <Link className="btn" to="/activity-log">
        Security history
      </Link>
      <BusinessActivity />
    </div>
  ) : (
    <SecurityLog />
  );
}
function SecurityLog() {
  const [filters, setFilters] = useState(defaults);
  const [search, setSearch] = useState('');
  const [selected, select] = useState<Activity>();
  const [revision, refresh] = useState(0);
  const [response, save] = useState<{
    key: string;
    data?: Results;
    error?: boolean;
  }>({ key: '' });
  const url = endpoint(filters);
  const key = url + '#' + revision;
  const loading = response.key !== key;
  const { data, error } = response;
  const { page, size, from, to, action, status, q } = filters;
  const filtered = !!(from || to || action || status || q);
  const start = (page - 1) * Number(size);
  const update = (patch: Partial<typeof defaults>) =>
    setFilters((prev) => ({ ...prev, page: 1, ...patch }));
  function clear() {
    setSearch('');
    setFilters({ ...defaults, size });
  }
  useEffect(() => {
    if (search.trim() === q) return;
    const timer = setTimeout(
      () => setFilters((prev) => ({ ...prev, q: search.trim(), page: 1 })),
      300,
    );
    return () => clearTimeout(timer);
  }, [search, q]);
  useEffect(() => {
    const controller = new AbortController();
    studioRequest<Results>(url, undefined, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) save({ key, data });
      })
      .catch(() => {
        if (!controller.signal.aborted) save({ key, error: true });
      });
    return () => controller.abort();
  }, [key, url]);
  const retry = () => refresh((n) => n + 1);
  return (
    <div className="activity grid min-w-0 gap-4">
      <header className="flex items-start justify-between gap-2">
        <div>
          <h1>Activity Log</h1>
          <Link className="text-accent underline" to="/activity-log?business=1">
            Business history
          </Link>
          <p className="mt-1 text-sm text-muted">
            Monitor account activity, security events and team access.
          </p>
        </div>
        <Button
          onClick={retry}
          disabled={loading}
          aria-label="Refresh activity log"
          className="btn shrink-0 gap-2"
        >
          <span
            className={'size-4 ' + (loading ? 'motion-safe:animate-spin' : '')}
          >
            <Icon name="refresh" />
          </span>
          <span className="hidden sm:inline">Refresh</span>
        </Button>
      </header>
      <span className="sr-only" role="status">
        {loading ? 'Updating activities…' : ''}
      </span>
      <section
        aria-label="Activity records"
        className="min-w-0 rounded-lg border border-line bg-surface"
      >
        <div className="activity-tools">
          <div className="relative col-span-2">
            <span className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted">
              <Icon name="search" />
            </span>
            <Input
              type="search"
              aria-label="Search activities"
              placeholder="Search name, email or activity"
              className="pl-9"
              maxLength={100}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select
            aria-label="Activity type"
            value={action}
            onValueChange={(action) => update({ action })}
          >
            <Option value="">All activities</Option>
            {data?.types.map((t) => (
              <Option key={t.value} value={t.value}>
                {t.title}
              </Option>
            ))}
          </Select>
          <Select
            aria-label="Status"
            value={status}
            onValueChange={(status) => update({ status })}
          >
            <Option value="">All statuses</Option>
            <Option value="success">Success</Option>
            <Option value="failure">Failed</Option>
          </Select>
          <DatePicker
            aria-label="From date"
            placeholder="From date"
            value={from}
            max={to || undefined}
            onValueChange={(from) => update({ from })}
          />
          <DatePicker
            aria-label="To date"
            placeholder="To date"
            value={to}
            min={from || undefined}
            onValueChange={(to) => update({ to })}
          />
          <Button
            className="min-h-9 whitespace-nowrap px-1 text-sm font-medium text-accent hover:underline disabled:text-muted"
            disabled={!filtered && !search}
            onClick={clear}
          >
            Clear all
          </Button>
        </div>
        <div aria-busy={loading} className="relative border-t border-line">
          {loading && !data ? (
            <div
              aria-label="Loading activities"
              className="grid gap-3 p-4 motion-safe:animate-pulse"
            >
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="h-11 rounded bg-surface-muted" />
              ))}
            </div>
          ) : error ? (
            <div role="alert" className="space-y-3 p-6 text-center">
              <p>
                Couldn’t load activity. Check your connection and try again.
              </p>
              <Button onClick={retry}>Retry</Button>
            </div>
          ) : !data?.items.length ? (
            <div className="space-y-2 p-8 text-center">
              <h2>
                {filtered
                  ? 'No matching activities'
                  : 'No activity recorded yet'}
              </h2>
              {filtered && <Button onClick={clear}>Clear filters</Button>}
            </div>
          ) : (
            <table
              className={'activity-table ' + (loading ? 'opacity-60' : '')}
            >
              <thead>
                <tr>
                  {[
                    'Activity',
                    'Performed by',
                    'Affected account',
                    'Date & time',
                    'Status',
                    'Details',
                  ].map((text) => (
                    <th key={text} scope="col">
                      {text}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.items.map((event, i) => (
                  <tr key={event.timestamp + i}>
                    <td>
                      <ActivityName event={event} />
                    </td>
                    <td>
                      <span>Performed by</span>
                      <Identity event={event} />
                    </td>
                    <td>
                      <span>Affected account</span>
                      <Identity event={event} target />
                    </td>
                    <td>
                      <Stamp event={event} />
                    </td>
                    <td>
                      <Outcome event={event} />
                    </td>
                    <td>
                      <Button
                        className="min-h-9 text-sm font-medium text-accent hover:underline"
                        disabled={loading}
                        aria-label={'Details for ' + event.label}
                        onClick={() => select(event)}
                      >
                        Details
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {data && data.total > 0 && (
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line p-3 text-sm">
            <span className="tabular-nums text-muted">
              {loading
                ? 'Loading…'
                : start +
                  1 +
                  '–' +
                  (start + data.items.length) +
                  ' of ' +
                  data.total}
            </span>
            <div className="flex items-center gap-2">
              <span className="hidden text-muted sm:inline">Rows per page</span>
              <div className="w-20">
                <Select
                  aria-label="Rows per page"
                  value={size}
                  onValueChange={(size) => update({ size })}
                >
                  {[10, 25, 50].map((n) => (
                    <Option key={n} value={n}>
                      {n}
                    </Option>
                  ))}
                </Select>
              </div>
              <Button
                disabled={loading || page === 1}
                onClick={() => update({ page: page - 1 })}
              >
                Previous
              </Button>
              <Button
                disabled={loading || start + Number(size) >= data.total}
                onClick={() => update({ page: page + 1 })}
              >
                Next
              </Button>
            </div>
          </footer>
        )}
      </section>
      {selected && <Details event={selected} close={() => select(undefined)} />}
    </div>
  );
}
