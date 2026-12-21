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
import { Select, Option, Combobox, DatePicker } from '../components/controls';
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
  csv,
} from '../components/ui';

import {
  expensesFor,
  expensesPaid,
  money,
  netReceived,
  outstanding,
  today,
  type Expense,
} from '../data/model';
import { useStudio } from '../data/store';

const periods = [
  ['All dates', '', ''],
  ['Oct–Dec 2026', '2026-10-01', '2026-12-31'],
  ['Jul–Sep 2026', '2026-07-01', '2026-09-30'],
  ['FY 2026–27', '2026-04-01', '2027-03-31'],
] as const;

function inPeriod(date: string, { start, end }: DateRange) {
  return (!start || date >= start) && (!end || date <= end);
}
export { Billing as Payments } from './Billing';
export function Expenses() {
  const { data, run } = useStudio();
  const [params, setParams] = useSearchParams();
  const [add, setAdd] = useState(params.has('booking') || params.has('new'));
  const [pay, setPay] = useState<Expense>();
  const [period, setPeriod] = useState(allDates);
  const [tab, setTab] = useState('All Expenses');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseBooking, setExpenseBooking] = useState(
    params.get('booking') ?? '',
  );
  const { data: ledger, error: loadError } = useQuery<{
    projects: { kind: string; id: string; name: string }[];
  }>('billing');
  const jobs = ledger?.projects.filter((p) => p.kind === 'Editing') || [];
  const selectedJob = jobs.find((j) => 'job:' + j.id === expenseBooking);
  const list = data.expenses.filter((e) => inPeriod(e.date, period));
  const vouchers = (expense: Expense) => expense.transactions.flatMap(({ voucherId }) =>
    data.documents.filter((doc) => doc.id === voucherId),
  );
  const rows = list.filter((expense) =>
    [expense.vendor, expense.reference, expense.category, ...vouchers(expense).flatMap((doc) => [doc.number, doc.projectReference])]
      .join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  ).filter(
    (e) =>
      tab === 'All Expenses' ||
      (tab === 'Vendor Payables' && expensesPaid(e) < e.total) ||
      (tab === 'Editing Expenses' && e.jobId) ||
      (tab === 'Booking Expenses' && e.bookingId) ||
      (tab === 'Studio Overhead' && !e.bookingId && !e.jobId),
  );
  const sum = (predicate: (e: Expense) => boolean) =>
    list.filter(predicate).reduce((a, e) => a + e.total, 0);
  function close() {
    setAdd(false);
    setPay(undefined);
    setError('');
    if (params.size) setParams({});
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
            <Button
              className="btn"
              onClick={() =>
                csv('expenses', [
                  ['Vendor', 'Category', 'Date', 'Total', 'Paid', 'Payable'],
                  ...rows.map((e) => [
                    e.vendor,
                    e.category,
                    e.date,
                    e.total,
                    expensesPaid(e),
                    e.total - expensesPaid(e),
                  ]),
                ])
              }
            >
              Export CSV
            </Button>
            <Button className="btn primary" onClick={() => setAdd(true)}>
              Add Expense
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Metric
          title="Direct project costs"
          value={money(sum((e) => !!(e.bookingId || e.jobId)))}
        />
        <Metric
          title="Studio Overhead"
          value={money(sum((e) => !e.bookingId && !e.jobId))}
        />
        <Metric
          title="Vendor Payables"
          value={money(list.reduce((a, e) => a + e.total - expensesPaid(e), 0))}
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
          onChange={setTab}
          label="Expense views"
        />
        <SearchBox label="Search expenses" value={query} onChange={setQuery} placeholder="Vendor, voucher or booking reference" />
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
                {[e.vendor, e.category, e.reference].filter(Boolean).join(' · ')}
                {vouchers(e).map((doc) => (
                  <Link key={doc.id} className="block text-xs underline text-accent" to={'/documents/' + doc.id}>{doc.number}</Link>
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
                jobId: selectedJob?.id,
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
              <Combobox
                name="booking"
                value={expenseBooking}
                onValueChange={(selectedValue) =>
                  setExpenseBooking(selectedValue)
                }
              >
                <Option value="">General Studio Overhead</Option>
                {jobs.map((j) => (
                  <Option key={j.id} value={'job:' + j.id}>
                    {j.name}
                  </Option>
                ))}
                {data.bookings.map((b) => (
                  <Option value={b.id} key={b.id}>
                    {data.clients.find((c) => c.id === b.clientId)?.name} ·{' '}
                    {data.documents.find((d) => d.id === b.orderId)?.number}
                  </Option>
                ))}
              </Combobox>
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
                <span>Linked to</span>
                <strong>
                  {selectedJob?.name ||
                    (expenseBooking
                      ? data.clients.find(
                          (c) =>
                            c.id ===
                            data.bookings.find((b) => b.id === expenseBooking)
                              ?.clientId,
                        )?.name
                      : 'Studio overhead')}
                </strong>
              </p>
              {loadError && <p role="alert">{loadError}</p>}
              {expenseBooking && !selectedJob && (
                <p>
                  <span>Booking</span>
                  <strong>
                    {
                      data.documents.find(
                        (d) =>
                          d.id ===
                          data.bookings.find((b) => b.id === expenseBooking)
                            ?.orderId,
                      )?.number
                    }
                  </strong>
                </p>
              )}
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
  const { data } = useStudio();
  const [period, setPeriod] = useState(allDates);
  const bookings = data.bookings.filter(
    (b) =>
      b.status !== 'Cancelled' && inPeriod(b.events[0]?.date || b.date, period),
  );
  const completed = bookings.filter((b) => b.status === 'Completed');
  const completedValue = completed.reduce((a, b) => a + b.total, 0);
  const direct = completed.reduce((a, b) => a + expensesFor(data, b.id), 0);
  const overhead = data.expenses
    .filter((e) => !e.bookingId && !e.jobId && inPeriod(e.date, period))
    .reduce((a, e) => a + e.total, 0);
  const vendor = data.expenses
    .filter((e) => inPeriod(e.date, period))
    .reduce((a, e) => a + e.total - expensesPaid(e), 0);
  return (
    <>
      <Heading
        title="Profit & Loss"
        eyebrow="Photography only · Excludes standalone editing and private team costs"
        actions={
          <>
            <DateRangePicker
              value={period}
              onValueChange={setPeriod}
              presets={periods}
            />
            <Button
              className="btn"
              onClick={() =>
                csv('profit-and-loss', [
                  [
                    'Booking',
                    'Package',
                    'Received',
                    'Due',
                    'Direct expenses',
                    'Booking profit',
                  ],
                  ...bookings.map((b) => [
                    data.clients.find((c) => c.id === b.clientId)?.name ?? '',
                    b.total,
                    netReceived(data, b.id),
                    outstanding(data, b),
                    expensesFor(data, b.id),
                    b.total - expensesFor(data, b.id),
                  ]),
                  ['Completed booking value', completedValue],
                  ['Completed direct expenses', direct],
                  ['Studio overhead', overhead],
                  ['Photography result', completedValue - direct - overhead],
                  ['Vendor Payable', vendor],
                ])
              }
            >
              Export CSV
            </Button>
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
              {data.clients.find((c) => c.id === b.clientId)?.name} · {b.status}
            </Link>,
            money(b.total),
            money(netReceived(data, b.id)),
            money(outstanding(data, b)),
            money(expensesFor(data, b.id)),
            money(b.total - expensesFor(data, b.id)),
          ])}
        />
      </Panel>
      <div className="grid gap-4 md:grid-cols-2">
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
            value={money(
              data.payments
                .filter((p) => inPeriod(p.date, period))
                .reduce((a, p) => a + p.amount, 0),
            )}
          />
          <Metric title="Vendor Payable" value={money(vendor)} />
        </Panel>
      </div>
    </>
  );
}
