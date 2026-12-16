import './teamPayments.css';
import {
  Fragment,
  useState,
  useRef,
  type FormEvent,
  type ReactNode,
} from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { studioRequest } from '../data/api';
import { businessDay, useQuery, professions } from '../data/directory';
import { money, dateLabel, toPaise } from '../data/model';
import { Dialog, DialogActions, Field, Panel, Rows } from '../components/ui';
import { Button, Tabs } from '../components/controls/Fields';
import { NumberInput } from '../components/controls/NumberInput';

type Person = { id: string; name: string; basis: string; roles: string[] };
type Rate = {
  id: string;
  member: string;
  role: string;
  unit: string;
  service: string;
  rate: number;
  effective: string;
};
type Line = { assignment: string; amount: number };
type Payment = {
  id: string;
  member: string;
  number: string;
  net: number;
  amount: number;
  available: number;
  allocations: Line[];
  lines: Line[];
  mode: string;
  date: string;
  reference: string;
  note: string;
};
type Row = {
  id: string;
  member: string;
  memberName: string;
  kind: string;
  role: string;
  project: string;
  projectId: string;
  bookingId?: string;
  eventId?: string;
  label: string;
  status: string;
  date: string;
  stopped: boolean;
  closed: boolean;
  coveredBy?: string;
  excluded?: string;
  statusLabel: string;
  terms?: {
    rate: number;
    unit: string;
    quantity: number;
    service: string;
    due?: string;
    propose: boolean;
  };
  committed: number;
  earned: number;
  approved: number;
  pending: number;
  paid: number;
  due: number;
  adjustments: number;
  reimbursed: number;
  quantity: number;
  accepted: number;
  unit?: string;
  batch?: string;
  history: string[];
  snapshot?: { role: string; memberName: string; tasks: string[] };
};
type Log = {
  id: string;
  actor: string;
  at: string;
  member: string;
  title?: string;
  number?: string;
  earned?: number;
  approved?: number;
  settled?: string[];
  op: {
    type: string;
    assignment?: string;
    lines?: Line[];
    amount?: number;
    fee?: number;
    source?: string;
    reason?: string;
    kind?: string;
    note?: string;
    rate?: number;
    unit?: string;
    quantity?: number;
    role?: string;
    category?: string;
    basis?: string;
    coverage?: string;
    proof?: string;
    repeat?: string;
    propose?: boolean;
  };
};
type Ledger = {
  version: string;
  units: string[];
  categories: string[];
  arrangements: string[];
  members: Person[];
  rates: Rate[];
  rows: Row[];
  payments: Payment[];
  events: Log[];
};
const price = (n: number) => money(n / 100);
const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);
const options = (values: string[]) =>
  [...new Set(values)].map((x) => <option key={x}>{x}</option>);
const actions = {
  basis: 'Payment basis',
  rate: 'Default rate',
  retire: 'Retire rate',
  terms: 'Set agreement',
  exclude: 'No assignment fee',
  approve: 'Approve earnings',
  adjust: 'Adjust compensation',
  close: 'Cancellation settlement',
  pay: 'Record payment',
  apply: 'Apply advance',
  reverse: 'Correct payment',
  statement: 'Member statement',
  summary: 'Settlement summary',
  ack: 'Payment acknowledgement',
};
type Kind = keyof typeof actions;
type Action = {
  type: Kind;
  member?: string;
  r?: Row;
  p?: Payment;
  rate?: Rate;
};
const label = (r: Row) =>
  [r.project, r.label, r.snapshot?.role || r.role].filter(Boolean).join(' · ');
const path = '/team-payments/';
const day = businessDay;
const isTime = (u: string) => u === 'Day' || u === 'Hour';
function Modal({
  ledger: l,
  action,
  close,
  done,
}: {
  ledger: Ledger;
  action: Action;
  close: () => void;
  done: (doc?: string) => void;
}) {
  const { type, r, p, rate } = action;
  const [member, setMember] = useState(
    action.member || r?.member || p?.member || '',
  );
  const person = l.members.find((m) => m.id === member);
  const models = l.units.filter(
    (u) =>
      !r ||
      (u === 'Booking'
        ? r.kind === 'booking' && !r.eventId
        : u === 'Function'
          ? r.kind !== 'editing'
          : u === 'Editing job' || l.units.slice(6, 13).includes(u)
            ? r.kind === 'editing'
            : true),
  );
  const defaults = l.rates
    .filter(
      (x) =>
        x.member === member && models.includes(x.unit) && x.effective <= day(),
    )
    .reverse()
    .sort((a, b) => b.effective.localeCompare(a.effective));
  const suggested = defaults.find(
    (x) => x.role.toLowerCase() === r?.role.toLowerCase(),
  );
  const initial = rate || r?.terms || suggested;
  const [unit, setUnit] = useState(initial?.unit || 'Assignment');
  const [value, setValue] = useState(initial ? String(initial.rate / 100) : '');
  const [service, setService] = useState(initial?.service || '');
  const [qty, setQty] = useState(String(r?.terms?.quantity || 1));
  const [kind, setKind] = useState(type === 'adjust' ? 'Extra' : 'Correction');
  const [amount, setAmount] = useState(type === 'close' ? '0' : '');
  const [parts, split] = useState<Record<string, string>>({});
  const [busy, save] = useState(false),
    [error, fail] = useState('');
  const token = useRef({ key: '', id: '' });
  const def = type === 'rate';
  const albums = unit === 'Album page' && /^albums?$/i.test(r?.unit || '');
  const qtyLocked = !albums && unit !== 'Shift' && !isTime(unit);
  const count = qtyLocked
    ? unit === 'Function' || l.units.slice(6, 13).includes(unit)
      ? r?.quantity || 1
      : 1
    : Number(qty);
  const payable = l.rows.filter((x) => x.member === member && x.due > 0);
  const lines = payable
    .filter((x) => Number(parts[x.id]) > 0)
    .map((x) => ({ assignment: x.id, amount: toPaise(Number(parts[x.id])) }));
  const balance = p?.available ?? toPaise(Number(amount));
  const left = balance - sum(lines.map((x) => x.amount));
  const reason = (
    <Field label="Reason">
      <input name="reason" required maxLength={300} />
    </Field>
  );
  const funds = (
    <Field
      label={
        type === 'close' ? 'Additional cancellation fee (₹)' : 'Amount (₹)'
      }
    >
      <NumberInput
        name="amount"
        decimals={2}
        required
        min={type === 'close' ? 0 : 0.01}
        value={amount}
        onChange={(e) => {
          setAmount(e.target.value);
          if (r)
            split({
              [r.id]: String(Math.min(r.due / 100, Number(e.target.value))),
            });
        }}
      />
    </Field>
  );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const read = (k: string) => String(f.get(k) || '').trim();
    const reason = read('reason'),
      assignment = r?.id,
      source = p?.id,
      paise = toPaise(Number(amount)),
      rate = toPaise(Number(value));
    let operation: object;
    switch (type) {
      case 'basis':
        operation = { type, basis: read('basis'), reason };
        break;
      case 'rate':
        operation = {
          type,
          rate,
          role: read('role'),
          unit,
          service,
          effective: read('effective'),
        };
        break;
      case 'retire':
        operation = { type, source: action.rate?.id, reason };
        break;
      case 'terms':
        operation = {
          type,
          assignment,
          unit,
          quantity: count,
          rate,
          service,
          due: read('due') || undefined,
          reason,
          extra: f.has('extra'),
          propose: read('stage') === 'Proposed',
        };
        break;
      case 'exclude':
        operation = { type, assignment, coverage: read('coverage'), reason };
        break;
      case 'approve':
        operation = { type, assignment };
        break;
      case 'adjust':
        operation = {
          type,
          assignment,
          kind,
          amount: paise,
          category: read('category'),
          proof: read('proof'),
          checked: f.has('checked'),
          reason,
        };
        break;
      case 'close':
        operation = { type, assignment, fee: paise, reason };
        break;
      case 'pay':
        operation = {
          type,
          amount: paise,
          date: read('date'),
          mode: read('mode'),
          reference: read('reference'),
          note: read('note'),
          lines,
          advance: f.has('advance'),
          repeat: read('repeat'),
        };
        break;
      case 'apply':
        operation = { type, source, lines };
        break;
      case 'reverse':
        operation = {
          type,
          source,
          assignment: read('line') || undefined,
          amount: paise,
          kind,
          reason,
        };
        break;
      default:
        operation = { type: 'issue', source, kind: actions[type] };
    }
    const key = JSON.stringify({ member, operation });
    if (token.current.key !== key)
      token.current = { key, id: crypto.randomUUID() };
    save(true);
    fail('');
    try {
      const result = await studioRequest<{ id: string; document: boolean }>(
        'team-payments',
        { version: l.version, member, operation, requestId: token.current.id },
      );
      done(result.document ? result.id : undefined);
    } catch (e) {
      save(false);
      fail(e instanceof Error ? e.message : 'Unable to save.');
    }
  }
  return (
    <Dialog
      title={actions[type]}
      size={type === 'pay' || type === 'apply' ? 'wide' : 'default'}
      busy={busy}
      onClose={close}
    >
      <form
        onSubmit={submit}
        className="grid min-w-0 gap-3 [overflow-wrap:anywhere]"
      >
        {type === 'pay' && !action.member && !r ? (
          <Field label="Team member">
            <select
              required
              value={member}
              onChange={(e) => {
                setMember(e.target.value);
                split({});
              }}
            >
              <option value="">Select a member</option>
              {l.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <div>
            <strong>{person?.name}</strong> · {person?.basis}
            {r && <p className="text-muted">{label(r)}</p>}
            {p && (
              <p>
                {p.number} · Net paid {price(p.net)}
              </p>
            )}
          </div>
        )}
        {type === 'basis' && (
          <>
            <Field label="Payment basis">
              <select required name="basis" defaultValue={person?.basis}>
                <option value="">Choose basis</option>
                {options(l.arrangements)}
              </select>
            </Field>
            <p>
              Salary and partner coverage never create automatic fees. Existing
              agreements stay unchanged.
            </p>
            {reason}
          </>
        )}
        {type === 'retire' && (
          <>
            <p>
              Remove {rate?.role} · {price(rate!.rate)} from future suggestions?
              Existing agreements stay unchanged.
            </p>
            {reason}
          </>
        )}
        {(def || type === 'terms') && (
          <>
            {def ? (
              <Field label="Professional role">
                <input
                  name="role"
                  list="roles"
                  defaultValue={rate?.role}
                  required
                />
              </Field>
            ) : (
              defaults.length > 0 && (
                <Field label="Use a default rate">
                  <select
                    defaultValue={r?.terms ? '' : suggested?.id || ''}
                    onChange={(e) => {
                      const d = defaults.find((x) => x.id === e.target.value);
                      if (d) {
                        setUnit(d.unit);
                        setValue(String(d.rate / 100));
                        setService(d.service);
                      }
                    }}
                  >
                    <option value="">Custom terms</option>
                    {defaults.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.role} · {d.service} {price(d.rate)} / {d.unit} ·{' '}
                        {dateLabel(d.effective)}
                      </option>
                    ))}
                  </select>
                </Field>
              )
            )}
            <datalist id="roles">
              {options([
                ...(person?.roles || []),
                ...professions,
                ...l.rows.filter((x) => x.member === member).map((x) => x.role),
              ])}
            </datalist>
            <Field label="Service description">
              <input
                value={service}
                onChange={(e) => setService(e.target.value)}
                placeholder="Optional service or scope"
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Rate model">
                <select
                  value={unit}
                  onChange={(e) => {
                    setUnit(e.target.value);
                    setQty('1');
                  }}
                >
                  {options(models)}
                </select>
              </Field>
              <Field label="Rate (₹)">
                <NumberInput
                  decimals={2}
                  min={0.01}
                  required
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                />
              </Field>
              {def ? (
                <Field label="Effective from">
                  <input
                    type="date"
                    name="effective"
                    required
                    defaultValue={day()}
                  />
                </Field>
              ) : (
                <>
                  <Field
                    label={
                      albums
                        ? 'Total pages for ' + r?.quantity + ' albums'
                        : 'Quantity'
                    }
                  >
                    <NumberInput
                      key={unit}
                      decimals={isTime(unit) ? 2 : 0}
                      min={0.25}
                      required
                      readOnly={qtyLocked}
                      value={qtyLocked ? String(count) : qty}
                      onChange={(e) => setQty(e.target.value)}
                    />
                  </Field>
                  <Field label="Settlement due">
                    <input
                      name="due"
                      type="date"
                      defaultValue={r?.terms?.due}
                    />
                  </Field>
                  <Field label="Stage">
                    <select name="stage">
                      {options(
                        r?.terms && !r.terms.propose
                          ? ['Agreed']
                          : ['Agreed', 'Proposed'],
                      )}
                    </select>
                  </Field>
                  <div>
                    Commitment
                    <p className="text-lg font-semibold">
                      {price(count * toPaise(Number(value)))}
                    </p>
                  </div>
                </>
              )}
            </div>
            {!def && (
              <>
                <p className="text-sm text-muted">
                  {albums
                    ? 'Enter the total pages for equally sized albums. Earn pages with each accepted album.'
                    : unit === 'Editing job'
                      ? 'Covers this member’s current active non-revision assignments on this job. Earned when all are complete.'
                      : isTime(unit)
                        ? 'Agreed half-days or quarter-hours earn on full acceptance.'
                        : l.units.slice(6, 13).includes(unit) ||
                            unit === 'Function'
                          ? 'Earn per accepted unit. Verify the assigned unit matches the agreement.'
                          : 'Earn on full assignment acceptance.'}{' '}
                  Approval is separate.
                </p>
                {(['Core partner', 'Fixed salary'].includes(
                  person?.basis || '',
                ) ||
                  r?.batch) && (
                  <label>
                    <input name="extra" type="checkbox" required /> Authorize
                    this separate additional fee
                  </label>
                )}
                {reason}
              </>
            )}
          </>
        )}
        {type === 'exclude' && (
          <>
            <Field label="Coverage">
              <select name="coverage">
                {options([
                  ...(person?.basis === 'Fixed salary'
                    ? ['Salary covered']
                    : person?.basis === 'Core partner'
                      ? ['Partner covered']
                      : []),
                  'Unpaid by agreement',
                ])}
              </select>
            </Field>
            {reason}
          </>
        )}
        {type === 'approve' && (
          <p>
            Approve {price(r!.pending)} earned for settlement? This records no
            payment.
          </p>
        )}
        {type === 'close' && (
          <>
            <p>
              Keep {price(r!.earned)} earned, approve {price(r!.pending)}{' '}
              pending and release the unused commitment. Existing payments stay
              recorded.
            </p>
            {funds}
            {reason}
          </>
        )}
        {type === 'adjust' && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Adjustment">
                <select value={kind} onChange={(e) => setKind(e.target.value)}>
                  {options(['Extra', 'Reimbursement', 'Reduction'])}
                </select>
              </Field>
              <Field label="Category">
                <select name="category">{options(l.categories)}</select>
              </Field>
            </div>
            {funds}
            {kind === 'Reimbursement' && (
              <>
                <Field label="Unique claim reference">
                  <input name="proof" required />
                </Field>
                <label>
                  <input name="checked" type="checkbox" required /> I checked
                  Expenses. This claim has not been recorded there.
                </label>
              </>
            )}
            {reason}
            <p>
              This approves the change immediately. No separate vendor expense
              will be created.
            </p>
          </>
        )}
        {type === 'pay' && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {funds}
              <Field label="Payment date">
                <input
                  type="date"
                  name="date"
                  defaultValue={day()}
                  max={day()}
                  required
                />
              </Field>
              <Field label="Payment method">
                <select name="mode">
                  {options(['Cash', 'UPI', 'Bank Transfer'])}
                </select>
              </Field>
              <Field label="Transaction reference">
                <input name="reference" />
              </Field>
            </div>
            <Field label="Notes">
              <input name="note" />
            </Field>
            {l.payments.some(
              (x) => x.member === member && x.amount === balance,
            ) && (
              <Field label="Repeat reason (same date and method without reference)">
                <input name="repeat" />
              </Field>
            )}
          </>
        )}
        {(type === 'pay' || type === 'apply') && member && (
          <>
            <div className="flex justify-between">
              <h3>Approved payables</h3>
              <strong>{price(sum(payable.map((x) => x.due)))} due</strong>
            </div>
            <div className="grid max-h-64 gap-2 overflow-y-auto">
              {payable.map((x) => (
                <div
                  key={x.id}
                  className="grid grid-cols-[1fr_7rem] items-center gap-2 border-t border-line py-2"
                >
                  <div>
                    {label(x)}
                    <br />
                    <button
                      className="text-accent underline"
                      type="button"
                      onClick={() =>
                        split({
                          ...parts,
                          [x.id]: String(
                            Math.min(
                              x.due,
                              Math.max(
                                0,
                                left + toPaise(Number(parts[x.id] || 0)),
                              ),
                            ) / 100,
                          ),
                        })
                      }
                    >
                      Apply up to {price(x.due)}
                    </button>
                  </div>
                  <NumberInput
                    aria-label={'Allocate to ' + label(x)}
                    decimals={2}
                    max={x.due / 100}
                    placeholder="₹0"
                    value={parts[x.id] || ''}
                    onChange={(e) =>
                      split({ ...parts, [x.id]: e.target.value })
                    }
                  />
                </div>
              ))}
              {!payable.length && (
                <p>
                  No approved balance. Only an explicit advance is possible.
                </p>
              )}
            </div>
            <div className="rounded-lg bg-surface-muted p-3">
              Applied {price(balance - left)} ·{' '}
              {left < 0 ? 'Overallocated' : 'Remaining advance'}{' '}
              {price(Math.abs(left))}
              {type === 'pay' && left > 0 && (
                <label className="mt-2 block">
                  <input type="checkbox" required name="advance" /> Authorize{' '}
                  {price(left)} as an unallocated advance
                </label>
              )}
            </div>
          </>
        )}
        {type === 'reverse' && (
          <>
            <Field label="Correction type">
              <select value={kind} onChange={(e) => setKind(e.target.value)}>
                {options([
                  'Correction',
                  'Refund',
                  ...(p!.allocations.length ? ['Release to advance'] : []),
                ])}
              </select>
            </Field>
            <Field label="Original allocation">
              <select name="line">
                {p!.allocations.map((a) => (
                  <option key={a.assignment} value={a.assignment}>
                    {label(l.rows.find((x) => x.id === a.assignment)!)} ·{' '}
                    {price(a.amount)}
                  </option>
                ))}
                {p!.available > 0 && kind !== 'Release to advance' && (
                  <option value="">Advance · {price(p!.available)}</option>
                )}
              </select>
            </Field>
            {funds}
            {reason}
            <p>
              {kind === 'Release to advance'
                ? 'The money remains with the member as an advance.'
                : 'This reduces net payments. The original voucher stays unchanged.'}
            </p>
          </>
        )}
        {['statement', 'summary', 'ack'].includes(type) && (
          <p>
            Issue a private snapshot for {person?.name}?{' '}
            {p
              ? 'Includes the original transfer details and current member balances.'
              : 'Includes the complete member account across all projects.'}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <DialogActions>
          <Button
            type="submit"
            className="btn primary"
            disabled={busy || left < 0 || (type === 'apply' && !lines.length)}
          >
            {busy ? 'Saving…' : 'Confirm ' + actions[type].toLowerCase()}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

type Context = {
  children?: ReactNode;
  member?: string;
  rates?: boolean;
  project?: string;
  assignment?: string;
};
const views = [
  'Overview',
  'Pending approvals',
  'Outstanding',
  'Upcoming settlements',
  'Partially paid',
  'Paid',
  'Advances',
  'Payment history',
  'Activity & documents',
];
export default function LedgerView({
  member,
  rates,
  project,
  assignment,
  children,
}: Context) {
  const { data: l, error, loading, reload } = useQuery<Ledger>('team-payments');
  const [modal, open] = useState<Action>();
  const [tab, change] = useState(views[0]);
  const [page, setPage] = useState(0);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const nav = useNavigate();
  if (error)
    return (
      <p role="alert">
        {error} <Button onClick={reload}>Retry</Button>
      </p>
    );
  if (!l || loading) return <p role="status">Loading team payments…</p>;
  const members = l.members;
  const person = (key: string) => members.find((m) => m.id === key);
  const name = (key: string) => person(key)?.name || 'Former member';
  const who = member || filters.member,
    where = project || filters.project;
  const main = !member && !project && !assignment;
  const button = (
    action: Action,
    title = actions[action.type],
    primary = false,
  ) => (
    <Button
      className={primary ? 'btn primary' : 'btn'}
      onClick={() => open(action)}
    >
      {title}
    </Button>
  );
  const dialog = modal && (
    <Modal
      ledger={l}
      action={modal}
      close={() => open(undefined)}
      done={(doc) => {
        open(undefined);
        reload();
        if (doc) nav(path + doc);
      }}
    />
  );
  if (member && rates)
    return (
      <div className="stack">
        <Panel
          title="Payment basis"
          action={button({ type: 'basis', member }, 'Change basis')}
        >
          <p>
            {person(member)?.basis} · Per-assignment fees always require an
            agreement.
          </p>
        </Panel>
        <Panel
          title="Default rates"
          action={button({ type: 'rate', member }, 'Add rate', true)}
        >
          <p className="text-muted">
            The latest effective rate suggests a starting point. Existing
            agreements stay unchanged.
          </p>
          <Rows
            head={['Role / service', 'Model', 'Effective', 'Rate', 'Actions']}
            rows={l.rates
              .filter((r) => r.member === member)
              .reverse()
              .sort((a, b) => b.effective.localeCompare(a.effective))
              .map((rate) => [
                <>
                  {rate.role}
                  <p>{rate.service}</p>
                </>,
                rate.unit,
                dateLabel(rate.effective),
                price(rate.rate),
                <div className="actions">
                  {button({ type: 'rate', member, rate }, 'Update')}
                  {button({ type: 'retire', member, rate }, 'Retire')}
                </div>,
              ])}
            emptyLabel="No default rates. You can agree a fee directly on an assignment."
          />
        </Panel>
        {dialog}
      </div>
    );
  const set = (key: string, value: string) => {
    setFilters({ ...filters, [key]: value });
    setPage(0);
  };
  const dateMatch = (d: string) =>
    (!filters.start || d >= filters.start) &&
    (!filters.end || d <= filters.end);
  const search = (s: string) =>
    s.toLowerCase().includes((filters.q || '').trim().toLowerCase());
  const match = (id: string) => !who || who === id;
  const relevant = (r: Row) =>
    match(r.member) &&
    (!assignment || assignment === r.id) &&
    (!where || r.projectId === where || r.bookingId === where);
  const account = l.rows.filter(relevant);
  const all = l.payments.filter((p) => match(p.member));
  const scope = Boolean(where || assignment);
  const paid = sum(account.map((r) => r.paid));
  const metrics: [string, number][] = [
    ['Committed', sum(account.map((r) => r.committed))],
    ['Earned', sum(account.map((r) => r.earned))],
    ['Approved', sum(account.map((r) => r.approved))],
    ['Applied', paid],
    ['Outstanding', sum(account.map((r) => r.due))],
    ...(scope
      ? [
          ['Reimbursed costs', sum(account.map((r) => r.reimbursed))] as [
            string,
            number,
          ],
        ]
      : ([
          ['Reimbursements', sum(account.map((r) => r.reimbursed))],
          ['Net paid', sum(all.map((p) => p.net))],
          ['Advances', sum(all.map((p) => p.available))],
        ] as [string, number][])),
  ];
  const date = (r: Row) => r.terms?.due || r.date;
  const applicable = account.filter(
    (r) =>
      (!filters.role || filters.role === r.role) &&
      (!filters.status || filters.status === r.statusLabel),
  );
  const row = (id: string) => l.rows.find((x) => x.id === id);
  const related = (id: string) => applicable.some((x) => x.id === id);
  const limited = scope || filters.role || filters.status;
  const entries = l.events
    .slice()
    .reverse()
    .filter(
      (e) =>
        match(e.member) &&
        dateMatch(
          new Date(e.at).toLocaleDateString('en-CA', {
            timeZone: 'Asia/Kolkata',
          }),
        ) &&
        (!limited ||
          (e.op.assignment && related(e.op.assignment)) ||
          e.op.lines?.some((x) => related(x.assignment))) &&
        search(
          [
            name(e.member),
            e.op.reason,
            e.op.type,
            e.number,
            e.op.assignment && row(e.op.assignment)?.project,
          ].join(' '),
        ),
    );
  const payments = all
    .slice()
    .reverse()
    .filter(
      (p) =>
        (tab !== 'Advances' || p.available > 0) &&
        dateMatch(p.date) &&
        (!limited ||
          [...p.lines, ...p.allocations].some((x) => related(x.assignment))) &&
        search(
          [
            p.reference,
            p.mode,
            p.number,
            name(p.member),
            p.note,
            ...p.allocations.map((x) => row(x.assignment)?.project),
          ].join(' '),
        ),
    );
  const list = applicable.filter(
    (r) =>
      dateMatch(date(r)) &&
      search([label(r), name(r.member), r.status, r.statusLabel].join(' ')) &&
      (tab === views[1]
        ? r.pending > 0 || (r.stopped && !r.closed && !r.coveredBy)
        : tab === views[2]
          ? r.due > 0
          : tab === views[3]
            ? r.due > 0 && r.terms?.due
            : tab === views[4]
              ? r.due > 0 && r.paid > 0
              : tab === views[5]
                ? r.approved > 0 &&
                  !r.due &&
                  !r.pending &&
                  r.earned === r.committed
                : true),
  );
  const sort = filters.sort || 'Default';
  if (sort === 'Member') {
    list.sort((a, b) => name(a.member).localeCompare(name(b.member)));
    payments.sort((a, b) => name(a.member).localeCompare(name(b.member)));
    entries.sort((a, b) => name(a.member).localeCompare(name(b.member)));
  } else if (sort === 'Amount') {
    list.sort((a, b) => b.due - a.due);
    payments.sort((a, b) => b.net - a.net);
    entries.sort(
      (a, b) => (b.op.amount || b.earned || 0) - (a.op.amount || a.earned || 0),
    );
  } else if (sort === 'Newest') {
    list.sort((a, b) => date(b).localeCompare(date(a)));
    payments.sort((a, b) => b.date.localeCompare(a.date));
  } else if (tab === views[3])
    list.sort((a, b) => date(a).localeCompare(date(b)));
  else
    list.sort(
      (a, b) =>
        b.pending - a.pending || b.due - a.due || b.committed - a.committed,
    );
  const activity = tab === views[8],
    cash = tab === views[6] || tab === views[7];
  const size = 12,
    n = activity ? entries.length : cash ? payments.length : list.length;
  const last = Math.max(0, Math.ceil(n / size) - 1),
    current = Math.min(page, last),
    start = current * size;
  const command = (r: Row) => {
    const b = (type: Kind, title?: string) => button({ type, r }, title);
    if (r.coveredBy) return <span>Included in job fee</span>;
    return (
      <div className="grid justify-items-start gap-1">
        {r.stopped && !r.closed
          ? b('close', 'Review settlement')
          : r.pending > 0
            ? b('approve', 'Approve ' + price(r.pending))
            : r.due
              ? b('pay', 'Pay')
              : !r.terms && !r.excluded && !r.closed
                ? b('terms', 'Set fee')
                : r.terms?.propose
                  ? b('terms', 'Review proposal')
                  : null}
        {r.due > 0 &&
          (r.pending > 0 || (r.stopped && !r.closed)) &&
          b('pay', 'Pay approved')}
        <details>
          <summary className="cursor-pointer text-accent">Details</summary>
          <div className="mt-2 grid gap-2 text-xs">
            <p>
              {r.accepted} of {r.quantity} {r.unit || 'functions'} accepted
            </p>
            {r.snapshot?.tasks && r.snapshot.tasks.length > 1 && (
              <p>Fixed fee for {r.snapshot.tasks.length} assignments</p>
            )}
            {r.terms && (
              <p>
                {r.terms.quantity} × {price(r.terms.rate)} / {r.terms.unit} ·{' '}
                {r.terms.service}
              </p>
            )}
            <p>
              Adjustments {price(r.adjustments)}
              <br />
              Reimbursements {price(r.reimbursed)}
            </p>
            {!r.stopped && !r.closed && (
              <>
                {!r.earned &&
                  (r.terms || r.excluded) &&
                  b('terms', 'Edit terms')}
                {!r.earned && b('exclude')}
                {((r.terms && !r.terms.propose) || r.excluded) &&
                  b('adjust', 'Adjust')}
              </>
            )}
            <Link to={'/team-members/' + r.member} className="text-accent">
              Member profile ↗
            </Link>
          </div>
        </details>
      </div>
    );
  };
  const filter = (
    key: string,
    title: string,
    values: string[],
    display = (v: string) => v,
  ) => (
    <Field label={title}>
      <select
        value={filters[key] || ''}
        onChange={(e) => set(key, e.target.value)}
      >
        <option value="">{key === 'sort' ? 'Default' : 'All'}</option>
        {[...new Set(values)].map((x) => (
          <option key={x} value={x}>
            {display(x)}
          </option>
        ))}
      </select>
    </Field>
  );
  const documentLink = (id: string, number: string) => (
    <Link className="font-semibold text-accent underline" to={path + id}>
      {number}
    </Link>
  );
  return (
    <div className="team-account stack min-w-0 [overflow-wrap:anywhere]">
      {/* Re-read project economics after the same ledger revision changes. */}
      <Fragment key={l.version}>{children}</Fragment>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {main ? <h1>Team Payments</h1> : <h2>Team compensation</h2>}
          <p className="text-xs text-muted">
            Current balances ·{' '}
            {scope
              ? 'Allocated to this work'
              : 'Includes approved reimbursements'}
            {who ? ' · ' + name(who) : ''}
          </p>
        </div>
        <div className="actions">
          {who && (
            <>
              {button({ type: 'statement', member: who })}
              {button({ type: 'summary', member: who })}
            </>
          )}
          {main && <Button onClick={reload}>Refresh</Button>}
          {!assignment &&
            button({ type: 'pay', member: who }, 'Record payment', true)}
        </div>
      </div>
      <dl
        className={
          'grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line xl:flex ' +
          (scope ? 'sm:grid-cols-3' : 'sm:grid-cols-4')
        }
      >
        {metrics.map(([title, value]) => (
          <div
            key={title}
            className={
              'min-w-0 flex-1 p-2.5 xl:p-3 ' +
              (title === 'Outstanding'
                ? 'bg-selected text-selected-ink'
                : 'bg-surface')
            }
          >
            <dt className="text-xs">{title}</dt>
            <dd className="mt-1 text-base font-semibold tabular-nums">
              {price(value)}
            </dd>
          </div>
        ))}
      </dl>
      {!assignment && (
        <>
          <div className="hidden md:block">
            <Tabs
              label="Team account views"
              values={views}
              value={tab}
              onChange={(t) => {
                change(t);
                setPage(0);
              }}
            />
          </div>
          <select
            aria-label="Team account view"
            className="md:hidden"
            value={tab}
            onChange={(e) => {
              change(e.target.value);
              setPage(0);
            }}
          >
            {options(views)}
          </select>
          <details className="rounded-lg border border-line bg-surface p-3">
            <summary className="cursor-pointer text-sm font-medium">
              Search &amp; filters{' '}
              {Object.values(filters).some(Boolean) && '· Active'}
            </summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Search">
                <input
                  type="search"
                  placeholder="Member, work or reference"
                  value={filters.q || ''}
                  onChange={(e) => set('q', e.target.value)}
                />
              </Field>
              {!member &&
                filter(
                  'member',
                  'Member',
                  members.map((m) => m.id),
                  name,
                )}
              {filter(
                'role',
                'Professional role',
                l.rows.map((r) => r.role),
              )}
              {!project &&
                filter(
                  'project',
                  'Project',
                  l.rows.map((r) => r.projectId),
                  (id) => l.rows.find((r) => r.projectId === id)!.project,
                )}
              {filter(
                'status',
                'Status',
                l.rows.map((r) => r.statusLabel),
              )}
              {['start', 'end'].map((key) => (
                <Field
                  key={key}
                  label={
                    (activity ? 'Activity' : cash ? 'Transfer' : 'Due / work') +
                    (key === 'start' ? ' from' : ' to')
                  }
                >
                  <input
                    type="date"
                    value={filters[key] || ''}
                    onChange={(e) => set(key, e.target.value)}
                  />
                </Field>
              ))}
              {filter('sort', 'Sort', ['Member', 'Amount', 'Newest'])}
              <Button
                onClick={() => {
                  setFilters({});
                  setPage(0);
                }}
              >
                Clear filters
              </Button>
            </div>
          </details>
        </>
      )}
      <Panel
        className={!cash && !activity ? 'team-work' : ''}
        title={tab + ' · ' + n}
      >
        {activity ? (
          <Rows
            head={['When / actor', 'Member', 'Activity', 'Details', 'Document']}
            rows={entries.slice(start, start + size).map((e) => {
              const o = e.op;
              return [
                <>
                  {new Date(e.at).toLocaleString('en-IN', {
                    timeZone: 'Asia/Kolkata',
                  })}
                  <p className="text-xs">{e.actor}</p>
                </>,
                name(e.member),
                <>
                  {e.title ||
                    o.kind ||
                    (o.type === 'earn'
                      ? 'Work accepted'
                      : o.propose
                        ? 'Proposed'
                        : actions[o.type as Kind] || o.type)}
                  {Boolean(e.settled?.length) && <p>Balance settled</p>}
                </>,
                <>
                  {o.assignment && <p>{label(row(o.assignment)!)}</p>}
                  {[
                    o.role,
                    o.basis,
                    o.coverage,
                    o.category,
                    o.proof,
                    o.rate && price(o.rate),
                    o.unit,
                    o.quantity,
                    o.amount && price(o.amount),
                    e.earned && 'Earned ' + price(e.earned),
                    e.approved && 'Approved ' + price(e.approved),
                    o.reason,
                    o.note,
                    o.repeat,
                    l.payments.find((p) => p.id === o.source)?.number,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </>,
                e.number ? documentLink(e.id, e.number) : '—',
              ];
            })}
            emptyLabel="No financial activity in this view."
          />
        ) : cash ? (
          <Rows
            head={[
              'Voucher',
              'Member / allocations',
              'Method',
              'Net paid',
              'Advance',
              'Actions',
            ]}
            rows={payments.slice(start, start + size).map((p) => [
              <>
                {documentLink(p.id, p.number)}
                <p className="text-xs">{dateLabel(p.date)}</p>
              </>,
              <>
                <strong>{name(p.member)}</strong>
                {p.allocations.map((a) => (
                  <p key={a.assignment} className="text-xs">
                    {label(row(a.assignment)!)} · {price(a.amount)}
                  </p>
                ))}
                {p.note}
              </>,
              <>
                {p.mode}
                <p>{p.reference}</p>
              </>,
              price(p.net),
              price(p.available),
              <div className="actions">
                {p.available > 0 && button({ type: 'apply', p })}
                {p.net > 0 && button({ type: 'reverse', p }, 'Correct')}
                {button({ type: 'ack', p }, 'Acknowledgement')}
              </div>,
            ])}
            emptyLabel="No matching team payments."
          />
        ) : (
          <Rows
            head={[
              'Member / work',
              'Status',
              'Agreed',
              'Earned',
              'Approved',
              'Applied',
              'Outstanding',
              'Actions',
            ]}
            rows={list.slice(start, start + size).map((r) => [
              <>
                <strong>{name(r.member)}</strong>
                <p className="text-xs text-muted">
                  {r.snapshot?.role || r.role}
                </p>
                <Link
                  className="text-accent"
                  to={
                    r.kind === 'editing'
                      ? '/delivery/' + r.projectId + '?tab=Assignments'
                      : '/assignments/' + r.id
                  }
                >
                  {r.project}
                </Link>
                <p className="max-w-56 text-xs text-muted">{r.label}</p>
              </>,
              <>
                <span className="rounded bg-selected px-2 py-1 text-xs text-selected-ink">
                  {r.statusLabel}
                </span>
                <p className="mt-1 text-xs text-muted">
                  {r.status}
                  {r.terms?.due && (
                    <>
                      <br />
                      Due {dateLabel(r.terms.due)}
                    </>
                  )}
                </p>
              </>,
              r.committed || r.excluded || r.closed ? price(r.committed) : '—',
              price(r.earned),
              price(r.approved),
              price(r.paid),
              <strong>{price(r.due)}</strong>,
              command(r),
            ])}
            emptyLabel="No matching assignments."
          />
        )}
        {last > 0 && (
          <div className="actions">
            <Button disabled={!current} onClick={() => setPage(current - 1)}>
              Previous
            </Button>
            Page {current + 1} of {last + 1}
            <Button
              disabled={current >= last}
              onClick={() => setPage(current + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </Panel>
      {dialog}
    </div>
  );
}

type Paper = {
  title: string;
  number: string;
  studio: { name: string; email: string; contacts: string; address: string };
  member: string;
  phone: string;
  date: string;
  method: string;
  rows: {
    label: string;
    amount: number;
    detail?: string;
    allocation?: boolean;
  }[];
  amount?: number;
  paid: number;
  approved: number;
  outstanding: number;
  credit: number;
  earned: number;
};
export function TeamDocument() {
  const { id } = useParams();
  const { data: d, error, loading } = useQuery<Paper>('team-payments/' + id);
  if (error || !d || loading)
    return <p role="status">{error || 'Loading document…'}</p>;
  return (
    <div className="min-w-0">
      <div className="print-hidden stack">
        <div className="actions">
          <Link to="/team-payments">← Team Payments</Link>
          <Button
            className="btn primary"
            onClick={async () => {
              await document.fonts.ready;
              await Promise.all(
                [...document.images].map((i) => i.decode().catch(() => {})),
              );
              window.print();
            }}
          >
            Print / Save PDF
          </Button>
        </div>
        <p className="text-sm text-muted">
          Private member document. Save the PDF and attach it manually to the
          intended recipient’s conversation.
        </p>
      </div>
      <div className="overflow-x-auto bg-canvas py-5 print:overflow-visible print:bg-white print:p-0">
        <div
          className="document-zoom"
          style={{
            zoom: Math.min(
              1,
              (window.innerWidth < 1024
                ? window.innerWidth - 48
                : window.innerWidth - 320) / 794,
            ),
          }}
        >
          <article className="document-paper mx-auto min-h-[1123px] w-[794px] bg-surface px-12 py-10 text-[13px] leading-relaxed text-ink shadow-md [overflow-wrap:anywhere]">
            <header className="flex items-center justify-between gap-4 border-b-2 border-accent pb-5">
              <img
                src="/brand/shree-capture-dark.png"
                width="184"
                alt={d.studio.name}
              />
              <div className="text-right">
                <h1 className="text-2xl">{d.title}</h1>
                <p>
                  {d.number} · {dateLabel(d.date)}
                </p>
              </div>
            </header>
            <div className="my-6 grid grid-cols-2 gap-6">
              <div>
                <p className="eyebrow">Team member</p>
                <h2>{d.member}</h2>
                {d.phone}
              </div>
              <div className="text-right">
                <strong>{d.studio.name}</strong>
                <p>{d.studio.address}</p>
                {d.studio.email}
              </div>
            </div>
            <p className="mb-3">
              {d.method || 'Member account · All amounts in INR'}
            </p>
            <table className="w-full table-fixed text-left">
              <thead className="bg-surface-muted">
                <tr>
                  <th className="p-2">Project / allocation</th>
                  <th className="w-36 p-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {d.rows.map((r, i) => (
                  <tr key={i} className="border-b border-line">
                    <td className="p-2">
                      {r.label}
                      {r.detail && (
                        <p className="text-xs text-muted">{r.detail}</p>
                      )}
                    </td>
                    <td className="p-2 text-right tabular-nums">
                      {r.detail && (
                        <span className="block text-xs text-muted">
                          {r.allocation ? 'Net paid' : 'Earned'}
                        </span>
                      )}
                      {price(r.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="break-inside-avoid">
              {d.amount && (
                <h2 className="mt-4 text-right">
                  Transfer · {price(d.amount)}
                </h2>
              )}
              <p className="mt-6 font-semibold">Member balances at issue</p>
              <div className="my-2 grid grid-cols-5 gap-3 bg-surface-muted p-3">
                {Object.entries({
                  Earned: d.earned,
                  Approved: d.approved,
                  'Net paid': d.paid,
                  Advance: d.credit,
                  Outstanding: d.outstanding,
                }).map(([k, v]) => (
                  <div key={k}>
                    {k}
                    <p className="font-semibold">{price(v)}</p>
                  </div>
                ))}
              </div>
              {d.title === 'Payment acknowledgement' && (
                <p className="my-10">
                  Received by ________________________ Signature
                  ____________________ Date __________
                </p>
              )}
              <footer className="mt-8 border-t border-line pt-3 text-center text-xs">
                <strong>{d.studio.name}</strong>
                <p>{d.studio.contacts}</p>
              </footer>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
