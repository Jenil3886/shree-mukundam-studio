import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '../data/directory';
import { type Report, type Project, summarize, sum } from '../data/reporting';
import { money } from '../data/model';
import { Panel, Rows, csv, Heading } from '../components/ui';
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
type Summary = ReturnType<typeof summarize>;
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
function Trend({ series }: { series: Summary['series'] }) {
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
function Overview({ s }: { s: Summary }) {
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
  const { data, error } = useQuery<Report>('reports');
  const p = data?.projects.find((p) => p.id === id);
  return data && p ? (
    <ProjectDetail p={p} data={data} />
  ) : (
    <p>{error || 'Loading project results…'}</p>
  );
}
export function DashboardFinance() {
  const { data, error } = useQuery<Report>('reports');
  if (!data) return <p>{error || 'Loading financial overview…'}</p>;
  const s = summarize(data, 'Combined', '', '', false);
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
export function Reports({ legacy }: { legacy: () => void }) {
  const { data, error, reload } = useQuery<Report>('reports');
  const [kind, setKind] = useState('Combined'),
    [range, setRange] = useState(allDates),
    [yearly, setYearly] = useState(false),
    [id, select] = useState('');
  if (!data)
    return (
      <div>
        <p>{error || 'Loading financial report…'}</p>
        <button className="btn" onClick={reload}>
          Retry
        </button>
      </div>
    );
  const s = summarize(data, kind, range.start, range.end, yearly);
  const b = s.balances;
  const name = (id: string) => s.portfolio.find((p) => p.id === id)?.name || id;
  const project = s.portfolio.find((p) => p.id === id);
  const cohort = range.start || range.end ? s.closed : s.portfolio;
  const groups = [...new Set(s.earned.map((c) => c.group))];
  const categories = [...new Set(s.direct.map((e) => e.category))];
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
  return (
    <div className="stack report-view min-w-0">
      <Heading
        title="Profit & Loss"
        eyebrow="Owner · Project economics"
        actions={
          <>
            <button className="btn" onClick={legacy}>
              Legacy photography
            </button>
            <button className="btn primary" onClick={download}>
              Export CSV
            </button>
          </>
        }
      />
      <div className="flex flex-wrap items-end gap-2">
        {['Combined', 'Photography', 'Editing'].map((k) => (
          <button
            className="btn"
            aria-pressed={kind === k}
            key={k}
            onClick={() => {
              setKind(k);
              select('');
            }}
          >
            {k}
          </button>
        ))}
        <DateRangePicker
          value={range}
          onValueChange={(r) => {
            setRange(r);
            select('');
          }}
          presets={[['All dates', '', '']]}
        />
        <button className="btn" onClick={() => setYearly(!yearly)}>
          {yearly ? 'Yearly' : 'Monthly'} ⇄
        </button>
        <button className="btn" onClick={reload}>
          Refresh
        </button>
      </div>
      <Overview s={s} />
      <p className="text-sm text-muted">
        Revenue and matched costs follow completion, final delivery or settled
        cancellation. Cash follows payment dates with current allocations.{' '}
        {kind === 'Combined'
          ? 'Includes overhead by expense date and unallocated cash.'
          : 'Project contribution excludes overhead and unapplied cash.'}{' '}
        Late costs update the project’s closing period.
      </p>
      <Panel title={yearly ? 'Annual results' : 'Monthly results'}>
        <Trend series={s.series} />
        <Rows
          head={columns}
          rows={series.map((row) =>
            row.map((v) => (typeof v === 'number' ? inr(v) : v)),
          )}
        />
      </Panel>
      <div className="report-pair">
        <Panel title="Revenue and matched costs">
          <Rows
            head={['Source', 'Revenue', 'Current invoices']}
            rows={(kind === 'Combined'
              ? ['Photography', 'Editing']
              : [kind]
            ).map((k) => {
              const projects = s.closed.filter((p) => p.kind === k);
              return [
                k,
                inr(sum(projects, (p) => p.value ?? 0)),
                inr(sum(projects, (p) => p.billed)),
              ];
            })}
          />
          <Rows
            head={['Source', 'Cost']}
            rows={[
              ...groups.map((g) => [
                g + ' · team',
                inr(
                  sum(
                    s.earned.filter((c) => c.group === g),
                    (c) => c.earned,
                  ),
                ),
              ]),
              ...categories.map((g) => [
                g,
                inr(
                  sum(
                    s.direct.filter((e) => e.category === g),
                    (e) => e.total,
                  ),
                ),
              ]),
              ['Studio overhead', inr(s.totals.overhead)],
            ]}
          />
        </Panel>
        <Panel title="Current balances · all dates">
          <Figures
            items={[
              ['Client due', b.due],
              ['Of which invoiced', b.receivable],
              ['Credit / held', b.credit],
              ['Team payable', b.team],
              ['Awaiting approval', b.pending],
              ['Vendor payable', b.vendor],
              ...(kind === 'Combined'
                ? ([
                    ['Client advances', b.clientAdvance],
                    ['Team advances', b.teamAdvance],
                  ] as [string, number][])
                : []),
            ]}
          />
        </Panel>
      </div>
      <Panel title={'Projects · ' + cohort.length}>
        <p className="text-sm text-muted">
          Select a project for source lines. Date filters select closed
          projects. All dates includes ongoing work. Projection uses full
          commitments and recorded expenses.
        </p>
        <Rows
          head={[
            'Project',
            'Agreed',
            'Invoiced',
            'Received',
            'Incurred',
            'Projected',
            'Profit',
            'Margin',
          ]}
          rows={cohort.map((p) => [
            <button
              className="text-left text-accent"
              onClick={() => select(p.id)}
            >
              {p.name} · {p.client}
              <small className="block text-muted">
                {p.date} {details(p)}
              </small>
            </button>,
            ...[
              p.value,
              p.billed,
              p.paid,
              p.incurred,
              p.projected,
              p.profit,
            ].map(inr),
            margin(p),
          ])}
        />
      </Panel>
      {project && <ProjectDetail p={project} data={data} />}
      <details className="panel">
        <summary>Cash movements · {s.cash.length}</summary>
        <Rows
          head={['Date', 'Project', 'Source', 'Amount']}
          rows={s.cash.map((c) => [
            c.date,
            name(c.project),
            c.label,
            inr(c.amount),
          ])}
        />
      </details>
      {s.review > 0 && (
        <details className="panel">
          <summary>Owner review · all dates</summary>
          {s.portfolio
            .filter((p) => p.reasons.length)
            .map((p) => (
              <p key={p.id}>
                {p.name} · {details(p)}
              </p>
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
    </div>
  );
}
