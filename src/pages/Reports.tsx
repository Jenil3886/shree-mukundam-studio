import WorkspaceIcon from '../components/WorkspaceIcon';
import { FilterBar, choice } from '../components/FilterBar';
import { FinancialChart } from './FinancialChart';
import { useRef, useState, type ComponentProps } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '../data/directory';
import type {
  Report,
  Project,
  FinancialOverview,
  FinancialReport,
} from '../data/reporting';
import { money } from '../data/model';
import { Panel, Rows, csv } from '../components/ui';
import {
  DateRangePicker,
  allDates,
} from '../components/controls/DateRangePicker';
import './reports.css';
const inr = (p: number | null) => (p === null ? 'Pending' : money(p / 100));
const margin = (p: Project) =>
  p.value && p.profit !== null
    ? ((100 * p.profit) / p.value).toFixed(1) + '%'
    : '—';
const details = (p: Project) =>
  p.reasons.join(' · ') || (p.date ? 'Closed' : 'In progress');

function Figures({ items }: { items: [string, number | null][] }) {
  return (
    <div className="report-figures">
      {items.map(([k, v]) => (
        <div key={k}>
          <span>{k}</span>
          <strong className={v !== null && v < 0 ? 'text-danger' : ''}>
            {inr(v)}
          </strong>
        </div>
      ))}
    </div>
  );
}
function Trend({ series }: { series: FinancialOverview['series'] }) {
  const points = series.slice(-6);
  const max = Math.max(
    1,
    ...points.flatMap((p) => [Math.abs(p.profit), p.revenue]),
  );
  return (
    <div className="trend">
      <p>
        Revenue <span> / </span> Profit · latest active periods
      </p>
      {!points.length && <small>No recorded activity in this period.</small>}
      {points.map((p) => (
        <div key={p.period}>
          <span>{p.period}</span>
          <div>
            {[p.revenue, p.profit].map((v, i) => (
              <i
                key={i}
                style={{
                  width: (Math.abs(v) * 100) / max + '%',
                  background: v < 0 ? 'rgb(var(--danger))' : undefined,
                }}
              />
            ))}
          </div>
          <span>
            {inr(p.revenue)} / {inr(p.profit)}
          </span>
        </div>
      ))}
    </div>
  );
}
function Overview({ s }: { s: FinancialOverview }) {
  const t = s.totals;
  return (
    <>
      <Figures
        items={[
          ['Recognized revenue', t.revenue],
          ['Net collections', t.collections],
          ['Vendor + overhead', t.vendor + t.overhead],
          ['Team costs', t.team],
          [s.review ? 'Provisional profit' : 'Net profit', t.profit],
          ['Cash flow', t.cash],
        ]}
      />
      {s.review > 0 && (
        <p className="text-warning text-sm">
          {s.review} {s.review === 1 ? 'record needs' : 'records need'} review.
          Missing prices or dates and unmatched costs may affect results.
        </p>
      )}
    </>
  );
}
function ProjectDetail({ p, data }: { p: Project; data: Report }) {
  const costs = data.costs.filter((c) => c.project === p.id);
  const expenses = data.expenses.filter((e) => e.project === p.id);
  const moves = data.cash.filter((c) => c.project === p.id);
  return (
    <Panel
      title={p.name + ' · ' + p.client}
      action={
        <Link
          className="btn"
          to={(p.kind === 'Photography' ? '/bookings/' : '/delivery/') + p.id}
        >
          Open project
        </Link>
      }
    >
      <p className="text-sm text-muted">
        {p.date || 'Unrecognized'} · {details(p)} · Margin {margin(p)}
      </p>
      <Figures
        items={[
          [p.cancelled ? 'Settlement' : 'Agreed', p.value],
          ['Extras / additions', p.extra],
          ['Discounts', p.discount],
          ['Invoiced', p.billed],
          ['Net received', p.paid],
          ['Balance due', p.due],
          ['Credit / held', p.credit],
          ['Direct expenses', p.vendor],
          ['Estimated direct cost', p.estimate ?? null],
          ['Estimated gross profit', p.estimatedGross ?? null],
          ['Committed cost', p.committed],
          ['Incurred cost', p.incurred],
          ['Team payable', p.teamDue],
          ['Cash flow', p.cash],
          ['Projected profit', p.projected],
          ['Margin to date', p.value === null ? null : p.value - p.incurred],
          ['Recognized profit', p.profit],
        ]}
      />
      <p className="text-sm">
        Invoice {p.invoice || '—'} · {p.invoiceDate} · Extras and discounts are
        already reflected in the agreed amount.
      </p>
      <Rows
        head={['Worker / role', 'Committed', 'Earned', 'Paid', 'Due']}
        rows={costs.map((c) => [
          c.name + ' · ' + c.role + (c.review ? ' · Review' : ''),
          inr(c.committed),
          inr(c.earned),
          inr(c.paid),
          inr(c.due),
        ])}
        emptyLabel="No assignment costs recorded."
      />
      {expenses.length > 0 && (
        <Rows
          head={['Vendor', 'Category', 'Date', 'Cost', 'Due']}
          rows={expenses.map((e) => [
            e.vendor,
            e.category,
            e.date,
            inr(e.total),
            inr(e.due),
          ])}
        />
      )}
      {moves.length > 0 && (
        <Rows
          head={['Cash date', 'Source', 'Amount']}
          rows={moves.map((c) => [c.date, c.label, inr(c.amount)])}
        />
      )}
    </Panel>
  );
}
export function ProjectProfit({ id }: { id: string }) {
  const { data, error } = useQuery<Report>(
    'reports?project=' + encodeURIComponent(id),
  );
  const p = data?.projects.find((p) => p.id === id);
  return data && p ? (
    <ProjectDetail p={p} data={data} />
  ) : (
    <p>{error || 'Loading project results…'}</p>
  );
}
export function DashboardFinance() {
  const { data: s, error } = useQuery<FinancialOverview>(
    'reports?view=overview',
  );
  if (!s) return <p>{error || 'Loading financial overview…'}</p>;
  return (
    <Panel
      title="Studio finances · all dates"
      action={
        <Link className="btn" to="/profit-loss">
          View report ↗
        </Link>
      }
    >
      <Overview s={s} />
      <div className="report-pair">
        <Trend series={s.series} />
        <Figures
          items={[
            ['Client balances', s.balances.due],
            ['Team payable', s.balances.team],
            ['Vendor payable', s.balances.vendor],
          ]}
        />
      </div>
    </Panel>
  );
}
const columns = [
  'Period',
  'Revenue',
  'Vendor',
  'Team',
  'Overhead',
  'Profit',
  'Collections',
  'Cash flow',
];
// Page the rendered rows only. The chart, totals and export share the
// same immutable owner report response, including off-page entries.
function ReportRows<T>({
  items,
  render,
  ...props
}: Omit<ComponentProps<typeof Rows>, 'rows'> & {
  items: T[];
  render: (item: T) => ComponentProps<typeof Rows>['rows'][number];
}) {
  const [page, turn] = useState(0);
  const pages = Math.ceil(items.length / 25);
  const current = Math.min(page, Math.max(0, pages - 1));
  return (
    <>
      <Rows
        {...props}
        rows={items.slice(25 * current, 25 * (current + 1)).map(render)}
      />
      {pages > 1 && (
        <div className="actions">
          <button
            className="btn"
            disabled={!current}
            onClick={() => turn(current - 1)}
          >
            Previous
          </button>
          <span>
            {current + 1} / {pages}
          </span>
          <button
            className="btn"
            disabled={current + 1 >= pages}
            onClick={() => turn(current + 1)}
          >
            Next
          </button>
        </div>
      )}
    </>
  );
}
export function Reports({ legacy }: { legacy: () => void }) {
  const detail = useRef<HTMLDivElement>(null);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [kind, setKind] = useState('Combined'),
    [range, setRange] = useState(allDates),
    [yearly, setYearly] = useState(false),
    [id, select] = useState('');
  const query = new URLSearchParams({
    view: 'summary',
    kind,
    start: range.start,
    end: range.end,
    period: yearly ? 'year' : 'month',
  });
  const {
    data: response,
    error,
    loading,
    reload,
  } = useQuery<FinancialReport>('reports?' + query);
  const data = response?.report;
  const s = response?.summary;
  const [openCash, showCash] = useState(false);
  if (!response || !data || !s)
    return (
      <div>
        <p>{error || 'Loading financial report…'}</p>
        <button className="btn" onClick={reload}>
          Retry
        </button>
      </div>
    );

  const b = s.balances;
  const names = new Map(s.portfolio.map((p) => [p.id, p.name]));
  const name = (id: string) => names.get(id) || id;
  const project = s.portfolio.find((p) => p.id === id);
  const scope = response.kind;
  const cohort = response.start || response.end ? s.closed : s.portfolio;
  const series = s.series.map(
    (r) =>
      [
        r.period,
        r.revenue,
        r.vendor,
        r.team,
        r.overhead,
        r.profit,
        r.collections,
        r.cash,
      ] as const,
  );
  const download = () =>
    csv('studio-results', [
      [
        kind,
        range.start || 'Beginning',
        range.end || 'Present',
        'INR',
        s.review + ' review items',
      ],
      columns,
      ...series.map((row) =>
        row.map((v) => (typeof v === 'number' ? v / 100 : v)),
      ),
      [
        'Project',
        'Client',
        'Recognition',
        'Agreed',
        'Billed',
        'Received',
        'Due',
        'Extras',
        'Discount',
        'Committed',
        'Incurred',
        'Team due',
        'Projected',
        'Profit',
        'Margin',
        'Lifetime cash',
        'Status',
      ],
      ...cohort.map((p) => [
        p.name,
        p.client,
        p.date,
        ...[
          p.value,
          p.billed,
          p.paid,
          p.due,
          p.extra,
          p.discount,
          p.committed,
          p.incurred,
          p.teamDue,
          p.projected,
          p.profit,
        ].map((v) => (v === null ? '' : v / 100)),
        margin(p),
        p.cash / 100,
        details(p),
      ]),
      ['Current balances', ...Object.keys(b)],
      ['INR', ...Object.values(b).map((v) => v / 100)],
      ['Date', 'Project', 'Type', 'Source', 'Cash'],
      ...s.cash.map((c) => [
        c.date,
        name(c.project),
        c.type,
        c.label,
        c.amount / 100,
      ]),
      ['Project', 'Role', 'Earned'],
      ...s.earned.map((c) => [name(c.project), c.role, c.earned / 100]),
      ['Project', 'Category', 'Expense'],
      ...[...s.direct, ...s.overhead].map((e) => [
        name(e.project),
        e.category,
        e.total / 100,
      ]),
    ]);
  const t = s.totals;
  const kpis = [
    [
      'Total Revenue',
      t.revenue,
      'wallet',
      'Recognized in this period',
      'text-accent',
    ],
    [
      'Total Expenses',
      t.expenses,
      'receipt',
      scope === 'Combined'
        ? 'Matched costs and overhead'
        : 'Matched project costs',
      'text-danger',
    ],
    [
      'Provisional Profit',
      t.profit,
      'chart',
      'Revenue less expenses',
      t.profit < 0 ? 'text-danger' : 'text-success',
    ],
    ['Net Cash Flow', t.cash, 'payment', 'Receipts less payments', ''],
  ] as const;
  const status = (p: Project) =>
    p.cancelled
      ? 'Cancelled'
      : p.date
        ? 'Closed'
        : p.reasons.includes('Missing close date')
          ? 'Date missing'
          : 'In progress';
  const visible = cohort.filter(
    (p) =>
      (!filters.status || status(p) === filters.status) &&
      (!filters.review || p.reasons.length),
  );
  return (
    <div className="stack report-view min-w-0">
      <header className="page-heading flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1>Profit &amp; Loss</h1>
          <p className="mt-1 text-sm text-muted">
            Track studio earnings, expenses and cash flow.
          </p>
        </div>
        <div className="actions">
          <button
            className="btn border-transparent text-muted"
            onClick={legacy}
          >
            Legacy Photography
          </button>
          <button className="btn primary" onClick={download} disabled={loading}>
            <WorkspaceIcon name="download" className="size-4" />
            Export CSV
          </button>
        </div>
      </header>
      <div className="pl-toolbar">
        <div className="pl-tabs" role="group" aria-label="Report scope">
          {['Combined', 'Photography', 'Editing'].map((k) => (
            <button
              key={k}
              aria-pressed={kind === k}
              onClick={() => {
                setKind(k);
                select('');
                setFilters({});
              }}
            >
              {k === 'Combined' ? 'Overview' : k}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <DateRangePicker
            value={range}
            onValueChange={(r) => {
              setRange(r);
              select('');
              setFilters({});
            }}
            presets={[['All dates', '', '']]}
          />
          <button
            className="btn"
            title="Refresh report"
            aria-label="Refresh report"
            onClick={reload}
          >
            <WorkspaceIcon name="refresh" className="size-4" />
          </button>
        </div>
      </div>
      {loading && <p role="status">Updating report…</p>}
      <div className="pl-kpis" aria-busy={loading}>
        {kpis.map(([title, value, icon, caption, color]) => (
          <section key={title} className="panel">
            <h2>
              {title}
              <WorkspaceIcon
                name={icon}
                className={'size-5 ' + (value ? color : '')}
              />
            </h2>
            <strong className={value ? color : ''}>{inr(value)}</strong>
            <span>{caption}</span>
          </section>
        ))}
      </div>
      {s.review > 0 && (
        <details className="pl-review">
          <summary>
            {s.review} {s.review === 1 ? 'record needs' : 'records need'} review
            · All dates <span>Review sources</span>
          </summary>
          <p>
            Missing prices can understate revenue. Projects without a closing
            date and unmatched costs cannot be assigned to a reporting period.
          </p>
          {s.portfolio
            .filter((p) => p.reasons.length)
            .map((p) => (
              <Link
                key={p.id}
                to={
                  (p.kind === 'Photography' ? '/bookings/' : '/delivery/') +
                  p.id
                }
              >
                {p.name} · {details(p)} ↗
              </Link>
            ))}
          {s.unmatched.map((c) => (
            <p key={c.id}>
              {c.name} · {c.role} · unmatched {inr(c.earned)}
            </p>
          ))}
          {s.expenses
            .filter((e) => e.project === 'unmatched' || e.review)
            .map((e, i) => (
              <p key={i}>
                {e.vendor} · {e.date} · verify {inr(e.total)}
              </p>
            ))}
        </details>
      )}
      <Panel
        title="Financial Performance"
        action={
          <div
            className="pl-switch"
            role="group"
            aria-label="Reporting interval"
          >
            {['Monthly', 'Yearly'].map((v, i) => (
              <button
                key={v}
                aria-pressed={yearly === !!i}
                onClick={() => setYearly(!!i)}
              >
                {v}
              </button>
            ))}
          </div>
        }
      >
        <FinancialChart
          key={[kind, yearly, range.start, range.end].join('/')}
          series={s.series}
        />
        <div className="pl-cash">
          <span>
            Net collections <b>{inr(t.collections)}</b>
          </span>
          <span>
            Net cash flow <b>{inr(t.cash)}</b>
          </span>
        </div>
        <details>
          <summary>Period figures and accounting notes</summary>
          <p className="my-3 text-sm text-muted">
            Revenue and matched costs follow completion, final delivery or
            settled cancellation. Late costs update the project’s closing
            period. Net collections reflect client payments. Cash follows
            payment dates with current allocations.{' '}
            {scope === 'Combined'
              ? 'Overview includes overhead by expense date and unallocated cash.'
              : 'Project contribution excludes overhead and unapplied cash.'}
          </p>
          <Rows
            head={columns}
            rows={series.map((row) =>
              row.map((v) => (typeof v === 'number' ? inr(v) : v)),
            )}
          />
        </details>
      </Panel>
      <div className="pl-pair">
        <Panel title="Revenue Breakdown">
          <dl>
            {s.revenue.map(({ name, billed, value }) => (
              <div key={name}>
                <dt>
                  {name}
                  <small>Current invoices · {inr(billed)}</small>
                </dt>
                <dd>{inr(value)}</dd>
              </div>
            ))}
          </dl>
          <div className="pl-total">
            Total recognized revenue <strong>{inr(t.revenue)}</strong>
          </div>
        </Panel>
        <Panel title="Expense Breakdown">
          <dl>
            <div>
              <dt>Team costs</dt>
              <dd>{inr(t.team)}</dd>
            </div>
            <div>
              <dt>Vendor costs</dt>
              <dd>{inr(t.vendor)}</dd>
            </div>
            <div>
              <dt>Studio overhead</dt>
              <dd>{scope === 'Combined' ? inr(t.overhead) : 'Excluded'}</dd>
            </div>
          </dl>
          {(s.teamCategories.length > 0 || s.vendorCategories.length > 0) && (
            <details>
              <summary>Cost categories</summary>
              <dl>
                {s.teamCategories.map(({ name, total }) => (
                  <div key={'team' + name}>
                    <dt>{name} · team</dt>
                    <dd>{inr(total)}</dd>
                  </div>
                ))}
                {s.vendorCategories.map(({ name, total }) => (
                  <div key={'vendor' + name}>
                    <dt>{name} · vendor</dt>
                    <dd>{inr(total)}</dd>
                  </div>
                ))}
              </dl>
            </details>
          )}
          <div className="pl-total">
            Total matched expenses <strong>{inr(t.expenses)}</strong>
          </div>
        </Panel>
      </div>
      <Panel
        title="Outstanding Balances"
        action={<span className="text-sm text-muted">All dates</span>}
      >
        <dl className="pl-balances">
          {Object.entries({
            'Client due': b.due,
            'Of which invoiced': b.receivable,
            'Credit / held': b.credit,
            'Vendor payable': b.vendor,
            'Team payable': b.team,
            'Awaiting approval': b.pending,
            ...(scope === 'Combined'
              ? {
                  'Client advances': b.clientAdvance,
                  'Team advances': b.teamAdvance,
                }
              : {}),
          }).map(([key, v]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{inr(v)}</dd>
            </div>
          ))}
        </dl>
      </Panel>
      <Panel
        title={'Project Profitability · ' + visible.length}
        action={
          <FilterBar
            fields={[
              choice('status', 'Project status', [
                ...new Set(cohort.map(status)),
              ]),
              choice('review', 'Financial review', ['Needs review']),
            ]}
            values={filters}
            onChange={(patch) => {
              setFilters({ ...filters, ...patch });
              select('');
            }}
          />
        }
      >
        <p className="text-sm text-muted">
          Project figures exclude studio overhead.{' '}
          {range.start || range.end
            ? 'Only projects closed in this period are shown.'
            : 'All dates includes ongoing work.'}{' '}
          Filters affect this table only.
        </p>
        <ReportRows
          key={JSON.stringify([kind, range, filters])}
          head={[
            'Project',
            'Status',
            'Recognized revenue',
            'Matched costs',
            'Provisional profit',
            'Margin',
            'Details',
          ]}
          filtered={!!(filters.status || filters.review)}
          emptyLabel="No projects for this period."
          items={visible}
          render={(p) => [
            <div>
              <strong>{p.name}</strong>
              <small className="block text-muted">
                {p.client} {p.date}
              </small>
            </div>,
            status(p),
            p.date ? inr(p.value) : '—',
            p.date ? inr(p.incurred) : '—',
            <b
              className={
                !p.profit ? '' : p.profit > 0 ? 'text-success' : 'text-danger'
              }
            >
              {inr(p.profit)}
            </b>,
            margin(p),
            <button
              className="min-h-10 whitespace-nowrap text-accent"
              aria-label={'View details for ' + p.name}
              onClick={() => {
                select(p.id);
                requestAnimationFrame(() => detail.current?.focus());
              }}
            >
              View details →
            </button>,
          ]}
        />
      </Panel>
      {project && (
        <div ref={detail} tabIndex={-1} className="scroll-mt-24">
          <ProjectDetail p={project} data={data} />
        </div>
      )}
      <details
        className="panel"
        onToggle={(event) => showCash(event.currentTarget.open)}
      >
        <summary>Cash movements · {s.cash.length}</summary>
        {openCash && (
          <ReportRows
            key={JSON.stringify([kind, range])}
            head={['Date', 'Project', 'Source', 'Amount']}
            items={s.cash}
            render={(c) => [c.date, name(c.project), c.label, inr(c.amount)]}
          />
        )}
      </details>
    </div>
  );
}
