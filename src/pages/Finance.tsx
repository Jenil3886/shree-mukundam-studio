import { FinanceOptions, ExportPages } from './FinanceOptions';
import { useSalesList } from '../data/sales';
import { FilterBar, SearchBox, range } from '../components/FilterBar';
import { Reports } from './Reports';
import { useQuery } from '../data/directory';
import { NumberInput } from '../components/controls/NumberInput';
import { draftAmount } from '../data/numericInput';
import { Tabs } from '../components/controls/Fields';
import {
  DateRangePicker,
  allDates,
  type DateRange,
} from '../components/controls/DateRangePicker';
import { Button, Input } from '../components/controls/Fields';
import { Select, Option, DatePicker } from '../components/controls';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Dialog,
  DialogActions,
  Field,
  Heading,
  Metric,
  Panel,
  Rows,
} from '../components/ui';

import { expensesPaid, money, today, type Expense } from '../data/model';
import { useStudio } from '../data/store';

const periods = [
  ['All dates', '', ''],
  ['Oct–Dec 2026', '2026-10-01', '2026-12-31'],
  ['Jul–Sep 2026', '2026-07-01', '2026-09-30'],
  ['FY 2026–27', '2026-04-01', '2027-03-31'],
] as const;

type Legacy = {
  revision: number;
  total: number;
  items: {
    id: string;
    total: number;
    name: string;
    status: string;
    received: number;
    due: number;
    cost: number;
    profit: number;
  }[];
  cash: number;
  completedValue: number;
  overhead: number;
  direct: number;
  vendor: number;
};
type ExpensesPage = {
  revision: number;
  total: number;
  data: { expenses: Expense[] };
};
export { Billing as Payments } from './Billing';
export function Expenses() {
  const { data, run } = useStudio();
  const [params, setParams] = useSearchParams();
  const [add, setAdd] = useState(params.has('booking') || params.has('new'));
  const [pay, setPay] = useState<Expense>();
  const { pager, query, setQuery, update } = useSalesList('');
  const tab = params.get('tab') || 'All Expenses';
  const period: DateRange = {
    preset:
      params.get('period') === 'custom'
        ? 'custom'
        : Number(params.get('period') || 0),
    start: params.get('from') || '',
    end: params.get('to') || '',
  };
  const setPeriod = (v: DateRange) =>
    update({ period: String(v.preset), from: v.start, to: v.end });
  const [error, setError] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseBooking, setExpenseBooking] = useState(
    params.get('booking') ?? '',
  );
  const jobs = data.jobs ?? [];
  const selectedJob = expenseBooking.startsWith('job:')
    ? expenseBooking.slice(4)
    : '';
  const rows = data.expenses;
  const url =
    'billing?' +
    new URLSearchParams({
      view: 'expenses',
      tab,
      q: query,
      from: period.start,
      to: period.end,
    });
  const vouchers = (expense: Expense) =>
    expense.transactions.flatMap(({ voucherId }) =>
      data.documents.filter((doc) => doc.id === voucherId),
    );
  function close() {
    setAdd(false);
    setPay(undefined);
    setError('');
    if (params.has('booking') || params.has('new')) {
      const next = new URLSearchParams(params);
      next.delete('booking');
      next.delete('new');
      setParams(next, { replace: true });
    }
  }
  return (
    <>
      <Heading
        title="Expenses"
        eyebrow="Vendor costs only · Do not enter team reimbursements twice"
        actions={
          <>
            <FilterBar
              values={{
                period:
                  period.preset === 'custom' || !period.preset
                    ? ''
                    : String(period.preset),
                from: period.preset === 'custom' ? period.start : '',
                to: period.preset === 'custom' ? period.end : '',
              }}
              fields={[
                {
                  key: 'period',
                  clears: ['from', 'to'],
                  label: 'Reporting period',
                  empty: 'All dates',
                  options: periods
                    .slice(1)
                    .map(([label], i) => ({ value: String(i + 1), label })),
                },
                ...range().map((f) => ({ ...f, clears: ['period'] })),
              ]}
              onChange={(patch) => {
                if (patch.period) {
                  const preset = Number(patch.period);
                  const [, start, end] = periods[preset];
                  setPeriod({ preset, start, end });
                  return;
                }
                const start =
                  patch.from ??
                  (period.preset === 'custom' ? period.start : '');
                const end =
                  patch.to ?? (period.preset === 'custom' ? period.end : '');
                setPeriod(
                  start || end ? { preset: 'custom', start, end } : allDates,
                );
              }}
            />
            <ExportPages<ExpensesPage>
              url={url}
              name="expenses"
              head={['Vendor', 'Category', 'Date', 'Total', 'Paid', 'Payable']}
              read={(r) => ({
                total: r.total,
                rows: r.data.expenses.map((e) => [
                  e.vendor,
                  e.category,
                  e.date,
                  e.total,
                  expensesPaid(e),
                  e.total - expensesPaid(e),
                ]),
              })}
            />
            <Button className="btn primary" onClick={() => setAdd(true)}>
              Add Expense
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Metric
          title="Direct project costs"
          value={money((data.totals?.direct ?? 0) / 100)}
        />
        <Metric
          title="Studio Overhead"
          value={money((data.totals?.overhead ?? 0) / 100)}
        />
        <Metric
          title="Vendor Payables"
          value={money((data.totals?.due ?? 0) / 100)}
        />
      </div>
      <Panel>
        <Tabs
          values={[
            'All Expenses',
            'Booking Expenses',
            'Editing Expenses',
            'Vendor Payables',
            'Studio Overhead',
          ]}
          value={tab}
          onChange={(tab) => update({ tab })}
          label="Expense views"
        />
        <SearchBox
          label="Search expenses"
          value={query}
          onChange={setQuery}
          placeholder="Vendor, voucher or booking reference"
        />
        <Rows
          head={[
            'Vendor / Category',
            'Linked project',
            'Total Cost',
            'Paid',
            'Due',
            'Action',
          ]}
          filtered={period.preset !== 0 || tab !== 'All Expenses'}
          emptyLabel="No expenses recorded yet."
          rows={rows.map((e) => {
            const b = data.bookings.find((b) => b.id === e.bookingId);
            return [
              <>
                {[e.vendor, e.category, e.reference]
                  .filter(Boolean)
                  .join(' · ')}
                {vouchers(e).map((doc) => (
                  <Link
                    key={doc.id}
                    className="block text-xs text-accent underline"
                    to={'/documents/' + doc.id}
                  >
                    {doc.number}
                  </Link>
                ))}
              </>,
              b ? (
                <Link className="underline" to={'/bookings/' + b.id}>
                  {data.clients.find((c) => c.id === b.clientId)?.name}
                </Link>
              ) : e.jobId ? (
                <Link to={'/delivery/' + e.jobId}>
                  {jobs.find((j) => j.id === e.jobId)?.name || 'Editing job'}
                </Link>
              ) : (
                'General Studio'
              ),
              money(e.total),
              money(expensesPaid(e)),
              money(e.total - expensesPaid(e)),
              expensesPaid(e) < e.total ? (
                <Button className="btn" onClick={() => setPay(e)}>
                  Pay Vendor
                </Button>
              ) : (
                'Paid'
              ),
            ];
          })}
        />
      </Panel>
      {pager}
      {add && (
        <Dialog size="default" title="Add Expense" onClose={close}>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const total = Number(f.get('total'));
              const date = String(f.get('date'));
              const vendor = String(f.get('vendor')).trim();
              if (!vendor || !Number.isFinite(total) || total <= 0) return;
              const result = await run({
                type: 'expense.create',
                reference: String(f.get('reference')).trim() || undefined,
                bookingId: selectedJob ? '' : expenseBooking,
                jobId: selectedJob || undefined,
                vendor,
                category: String(f.get('category')),
                total,
                date,
              });
              if (!result) return;
              close();
            }}
          >
            <Field label="Linked project">
              <FinanceOptions
                value={expenseBooking}
                expense
                change={setExpenseBooking}
              />
            </Field>
            <Field label="Receipt reference (optional)">
              <Input name="reference" maxLength={300} />
            </Field>
            <Field label="Vendor name">
              <Input required name="vendor" />
            </Field>
            <Field label="Category">
              <Select name="category">
                <Option>Freelancer Fee</Option>
                <Option>Album Printing</Option>
                <Option>Crew & Travel</Option>
                <Option>Rent</Option>
                <Option>Software</Option>
                <Option>Other</Option>
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Total cost (₹)">
                <NumberInput
                  name="total"
                  value={expenseAmount}
                  onChange={(e) => setExpenseAmount(e.target.value)}
                  required
                  min={0.01}
                  decimals={2}
                />
              </Field>
              <Field label="Date">
                <DatePicker
                  name="date"
                  required

                  defaultValue={today()}
                />
              </Field>
            </div>
            <div className="finance-preview" aria-live="polite">
              <p>
                <span>Cost / vendor payable</span>
                <strong>{money(draftAmount(expenseAmount))}</strong>
              </p>
              <p className="text-sm text-muted">
                Client balance stays unchanged. Record vendor payments
                separately.
              </p>
            </div>
            <DialogActions>
              <Button className="btn primary">Save Expense</Button>
            </DialogActions>
          </form>
        </Dialog>
      )}
      {pay && (
        <Dialog title="Record Vendor Payment" onClose={close}>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const amount = Number(f.get('amount'));
              if (
                !Number.isFinite(amount) ||
                amount <= 0 ||
                amount > pay.total - expensesPaid(pay)
              ) {
                setError('Enter a payment up to the vendor balance.');
                return;
              }
              const result = await run({
                type: 'expense.pay',
                id: pay.id,
                amount,
                date: String(f.get('date')),
              });
              if (!result) return;
              close();
            }}
          >
            <p>
              {pay.vendor} · {money(pay.total - expensesPaid(pay))} payable
            </p>
            <Field label="Amount (₹)">
              <NumberInput
                name="amount"
                required
                min={0.01}
                decimals={2}
                max={pay.total - expensesPaid(pay)}
              />
            </Field>
            <Field label="Date">
              <DatePicker name="date" required defaultValue={today()} />
            </Field>
            {error && <p role="alert">{error}</p>}
            <DialogActions>
              <Button className="btn primary">Save Vendor Payment</Button>
            </DialogActions>
          </form>
        </Dialog>
      )}
    </>
  );
}

export function ProfitLoss() {
  const { role } = useStudio();
  const [legacy, setLegacy] = useState(false);
  if (role !== 'owner') return <LegacyProfit />;
  return legacy ? (
    <>
      <button className="btn" onClick={() => setLegacy(false)}>
        ← Integrated report
      </button>
      <LegacyProfit />
    </>
  ) : (
    <Reports legacy={() => setLegacy(true)} />
  );
}
function LegacyProfit() {
  const [period, setPeriod] = useState(allDates);
  const [page, turn] = useState(1);
  const url =
    'billing?' +
    new URLSearchParams({
      view: 'legacy',
      from: period.start,
      to: period.end,
      page: String(page),
    });
  const { data, error, reload, loading } = useQuery<Legacy>(url);
  if (error)
    return (
      <p role="alert">
        {error} <Button onClick={reload}>Retry</Button>
      </p>
    );
  if (!data) return <p role="status">Loading financial history…</p>;
  const {
    items: bookings,
    completedValue,
    direct,
    overhead,
    vendor,
    cash,
    total,
  } = data;
  return (
    <>
      <Heading
        title="Profit & Loss"
        eyebrow="Photography only · Excludes standalone editing and private team costs"
        actions={
          <>
            <DateRangePicker
              value={period}
              onValueChange={(v) => {
                turn(1);
                setPeriod(v);
              }}
              presets={periods}
            />
            <ExportPages<Legacy>
              disabled={loading}
              name="profit-and-loss"
              url={url}
              head={[
                'Booking',
                'Package',
                'Received',
                'Due',
                'Direct expenses',
                'Booking profit',
              ]}
              read={(r) => ({
                total: r.total,
                rows: r.items.map((b) => [
                  b.name,
                  b.total,
                  b.received,
                  b.due,
                  b.cost,
                  b.profit,
                ]),
              })}
              footer={(r) => [
                ['Completed booking value', r.completedValue],
                ['Completed direct expenses', r.direct],
                ['Studio overhead', r.overhead],
                [
                  'Photography result',
                  r.completedValue - r.direct - r.overhead,
                ],
                ['Vendor Payable', r.vendor],
              ]}
            />
          </>
        }
      />
      <Panel title="Booking-Level Profitability (Before Overhead)">
        <Rows
          head={[
            'Booking',
            'Package',
            'Received',
            'Due',
            'Direct Expenses',
            'Booking Profit',
          ]}
          rows={bookings.map((b) => [
            <Link
              to={'/bookings/' + b.id}
              className="font-semibold hover:underline"
            >
              {b.name} · {b.status}
            </Link>,
            money(b.total),
            money(b.received),
            money(b.due),
            money(b.cost),
            money(b.profit),
          ])}
        />
      </Panel>
      <div className="grid gap-4 md:grid-cols-2">
        {(total > 25 || page > 1) && (
          <div className="actions md:col-span-2">
            <Button
              disabled={loading || page <= 1}
              onClick={() => turn(page - 1)}
            >
              Previous
            </Button>
            {page} / {Math.ceil(total / 25)}
            <Button
              disabled={loading || page * 25 >= total}
              onClick={() => turn(page + 1)}
            >
              Next
            </Button>
          </div>
        )}
        <Panel title="Period Summary">
          <Rows
            head={['Item', 'Amount']}
            rows={[
              ['Completed bookings', money(completedValue)],
              ['Direct expenses', money(-direct)],
              ['Studio overhead', money(-overhead)],
              ['Photography result', money(completedValue - direct - overhead)],
            ]}
          />
        </Panel>
        <Panel title="Cash Collected & Vendor Payables">
          <Metric
            title="Net client cash · all projects and advances"
            value={money(cash)}
          />
          <Metric title="Vendor Payable" value={money(vendor)} />
        </Panel>
      </div>
    </>
  );
}
