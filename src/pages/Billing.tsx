import { FinanceOptions, ExportPages } from './FinanceOptions';
import { ClientPicker } from '../data/sales';
import {
  FilterBar,
  updateQuery,
  choice,
  namedChoice,
  range,
} from '../components/FilterBar';
import { useState, useRef, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { studioRequest } from '../data/api';
import { businessDay, useQuery } from '../data/directory';
import { useStudioFeedback } from '../data/store';
import { useAccount } from '../data/account';
import type { ReactNode } from 'react';
import {
  dateLabel,
  money,
  toPaise,
  type Payment,
  type Split,
  type FinancialEvent,
  type PriceLine,
} from '../data/model';
import { Button, Input, Tabs, Checkbox } from '../components/controls/Fields';
import {
  Field,
  Dialog,
  DialogActions,
  Panel,
  Rows,
  csv,
} from '../components/ui';
import { NumberInput } from '../components/controls/NumberInput';
import { Combobox, Select, Option, DatePicker } from '../components/controls';

type FullProject = {
  structured?: boolean;
  id: string;
  name: string;
  client: string;
  kind: string;
  agreed: number | null;
  subtotal: number;
  extra: number;
  discount: number;
  paid: number;
  remaining: number;
  billed: number;
  receivable: number;
  unbilled: number;
  invoice?: string;
  reference?: string;
  number?: string;
  draft?: FinancialEvent;
  cancelled: boolean;
  settled: boolean;
  pricing: string;
  lines: PriceLine[];
  history: FinancialEvent[];
  adjustments: FinancialEvent[];
  outputs?: {
    id: string;
    name: string;
    unit: string;
    quantity: number;
    pages?: number;
  }[];
  milestones?: {
    due?: string;
    basis?: string;
    id: string;
    label: string;
    remaining: number;
  }[];
  revisions?: { source: string; paise: number; label: string }[];
};
type ClientProject = Pick<
  FullProject,
  | 'id'
  | 'name'
  | 'client'
  | 'kind'
  | 'agreed'
  | 'paid'
  | 'remaining'
  | 'billed'
  | 'receivable'
  | 'unbilled'
  | 'invoice'
  | 'reference'
  | 'number'
  | 'cancelled'
  | 'settled'
  | 'milestones'
>;
type Project = ClientProject | FullProject;
type Receipt = Omit<Payment, 'bookingId' | 'milestoneId'> & {
  visiblePaise?: number;
  remainingSplits?: Split[];
  client: string;
  available: number;
  left: number;
  number: string;
  splits: Split[];
};
function remainingSplits(ledger: Ledger, receipt: Receipt) {
  if (receipt.remainingSplits) return receipt.remainingSplits;
  const balances = new Map<string, Split>();
  for (const row of [
    receipt,
    ...ledger.payments.filter((t) => t.reverses === receipt.id),
  ]) {
    for (const split of row.splits) {
      const key = JSON.stringify([split.project, split.milestone ?? null]);
      balances.set(key, {
        ...split,
        milestone: split.milestone ?? undefined,
        paise: (balances.get(key)?.paise ?? 0) + split.paise,
      });
    }
  }
  return [...balances.values()].filter((s) => s.paise > 0);
}
type Bill = {
  id: string;
  number: string;
  date: string;
  client: string;
  project: string;
  status: string;
  total: number;
};
type History = Ledger & {
  count: number;
  clients: { id: string; name: string }[];
  totals: ClientLedger['totals'];
};
type Ledger = {
  count?: number;
  clients?: { id: string; name: string }[];
  totals?: Record<
    | 'agreed'
    | 'billed'
    | 'paid'
    | 'receivable'
    | 'unbilled'
    | 'advances'
    | 'visible',
    number
  >;
  projects: Project[];
  payments: Receipt[];
  revision: number;
  documents: Bill[];
  events: FinancialEvent[];
};
const price = (n: number | null) => (n == null ? 'Pending' : money(n / 100));
const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
const titles = {
  collect: 'Record payment',
  timing: 'Approve timing exception',
  allocate: 'Apply advance',
  reverse: 'Reverse payment',
  release: 'Return to advance',
  statement: 'Client statement',
  draft: 'Prepare invoice',
  issue: 'Issue invoice',
  agreement: 'Set pricing',
  adjust: 'Approve adjustment',
  void: 'Void invoice',
  settle: 'Cancellation settlement',
};
type Action = {
  type: keyof typeof titles;
  p?: Project;
  r?: Receipt;
  client?: string;
};
const path = (p: Project) =>
  p.kind === 'Photography'
    ? '/bookings/' + p.id + '?tab=payments'
    : '/delivery/' + p.id + '?tab=Billing';
function Totals({ values }: { values: [string, number | null][] }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,145px),1fr))] gap-px overflow-hidden rounded-lg border border-line bg-line">
      {values.map(([label, n]) => (
        <div className="bg-surface p-3" key={label}>
          <p className="text-xs text-muted">{label}</p>
          <strong className="text-lg tabular-nums">{price(n)}</strong>
        </div>
      ))}
    </div>
  );
}
function DocumentLink({ id, label }: { id: string; label: string }) {
  return (
    <Link className="font-medium text-accent underline" to={'/documents/' + id}>
      {label} ↗
    </Link>
  );
}
function Edit({
  clients,
  ledger,
  action,
  close,
  done,
}: {
  clients: { id: string; name: string }[];
  ledger: Ledger;
  action: Action;
  close: () => void;
  done: (id?: string) => void;
}) {
  const { type, p, r } = action;
  const fullProject = p && 'pricing' in p ? p : undefined;
  const [client, setClient] = useState(
    action.client || p?.client || r?.client || '',
  );
  const [entered, amount] = useState(''),
    [values, set] = useState<Record<string, string>>({});
  const [pricing, change] = useState(fullProject?.pricing || 'Package'),
    [source, pick] = useState('');
  const [lines, update] = useState<PriceLine[]>(
    fullProject?.pricing === 'Items'
      ? fullProject.lines
      : fullProject?.outputs?.map((o) => ({
          label: o.name,
          unit: o.unit,
          units: o.quantity || 1,
          rate: 0,
          output: o.id,
        })) || [],
  );
  const [busy, save] = useState(false),
    [error, fail] = useState('');
  const token = useRef({ body: '', id: '' });
  const allocation =
    ledger.count !== undefined &&
    !!client &&
    (type === 'collect' || type === 'allocate');
  const context = useQuery<{ revision: number; projects: Project[] }>(
    allocation
      ? 'billing?view=allocation&who=' + encodeURIComponent(client)
      : '',
  );
  const changed =
    allocation && context.data && context.data.revision !== ledger.revision;
  const blocked = allocation && (context.loading || !!context.error || changed);
  const projects = (
    allocation
      ? blocked
        ? []
        : (context.data?.projects ?? [])
      : ledger.projects
  ).filter((x) => x.client === client);
  const eligible = projects.filter(
    (x) => x.agreed !== null && (!x.cancelled || x.settled),
  );
  const [selection, selectProject] = useState('');
  const [manual, setManual] = useState(false);
  const selected =
    p ??
    eligible.find((x) => x.id === selection) ??
    (!selection && eligible.length === 1 ? eligible[0] : undefined);
  const automatic = type === 'collect' && !manual && selected;
  const targets = projects
    .filter((x) => x.remaining > 0 && (!x.cancelled || x.settled))
    .flatMap((x) =>
      (x.milestones || [{ id: '', label: '', remaining: x.remaining }])
        .filter((m) => m.remaining > 0)
        .map((m) => ({ key: x.id + m.id, x, m })),
    );
  const balance =
    type === 'allocate' ? r!.available : toPaise(Number(entered) || 0);
  const amounts = automatic ? distribute(automatic, balance) : values;
  const allocations = targets
    .filter((t) => Number(amounts[t.key]) > 0)
    .map(({ key, x, m }) => ({
      project: x.id,
      milestone: m.id || undefined,
      invoice: x.invoice,
      paise: toPaise(Number(amounts[key])),
    }));
  const remainder = balance - sum(allocations.map((a) => a.paise));
  const choices = r
    ? remainingSplits(ledger, r).filter(
        (s) =>
          type !== 'release' ||
          projects.find((x) => x.id === s.project)?.kind === 'Editing',
      )
    : [];
  const revision = fullProject?.revisions?.find((x) => x.source === source);
  function distribute(project: Project, value: number) {
    let left = Math.min(value, project.remaining);
    const next: Record<string, string> = {};
    for (const t of targets.filter((t) => t.x.id === project.id)) {
      const applied = Math.min(t.m.remaining, left);
      if (applied > 0) next[t.key] = String(applied / 100);
      left -= applied;
    }
    return next;
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || blocked) return;
    const f = new FormData(e.currentTarget),
      v = (k: string) => String(f.get(k) || '').trim();
    const op = {
      type,
      project: p?.id,
      payment: r?.id,
      reason: v('reason') || undefined,
    };
    const paise = toPaise(Number(entered));
    let operation: object = op;
    switch (type) {
      case 'agreement':
        operation = {
          ...op,
          pricing,
          lines:
            pricing === 'Package'
              ? [{ label: v('label'), units: 1, rate: paise, unit: 'package' }]
              : lines.map((l, i) => ({
                  ...l,
                  label: v('label' + i),
                  unit: v('unit' + i),
                  units: Number(v('qty' + i)),
                  rate: toPaise(Number(v('rate' + i))),
                })),
        };
        break;
      case 'adjust':
        operation = {
          ...op,
          paise: revision?.paise ?? paise,
          source: source || undefined,
          discount: !source && v('kind') === 'Discount',
        };
        break;
      case 'draft':
        operation = { ...op, due: v('due') || undefined };
        break;
      case 'void':
        operation = { ...op, doc: p?.invoice };
        break;
      case 'settle':
        operation = { ...op, paise };
        break;
      case 'timing':
        operation = { ...op, milestone: v('milestone'), due: v('due') };
        break;
      case 'collect':
        operation = {
          type,
          paise,
          date: v('date'),
          mode: v('mode'),
          reference: v('reference'),
          note: v('note'),
          confirmDuplicate: f.has('duplicate'),
          autoProject: automatic ? automatic.id : undefined,
          splits: automatic ? [] : allocations,
        };
        break;
      case 'allocate':
        operation = { type, payment: r?.id, splits: allocations };
        break;
      case 'reverse':
      case 'release': {
        const t = choices[Number(v('split'))];
        operation = {
          ...op,
          project: t?.project,
          milestone: t?.milestone || undefined,
          paise,
          kind: v('kind') || undefined,
        };
        break;
      }
    }
    const body = JSON.stringify({ client, operation });
    if (body !== token.current.body)
      token.current = { body, id: crypto.randomUUID() };
    save(true);
    fail('');
    try {
      const result = await studioRequest<{ id?: string }>('billing', {
        operation,
        revision: ledger.revision,
        client,
        requestId: token.current.id,
      });
      done(type === 'void' ? undefined : result.id);
    } catch (err) {
      fail(err instanceof Error ? err.message : 'Unable to save. Retry.');
      save(false);
    }
  }
  const input = (
    <Field
      label={type === 'settle' ? 'Final amount retained (₹)' : 'Amount (₹)'}
    >
      <NumberInput
        name="amount"
        decimals={2}
        min={['agreement', 'settle'].includes(type) ? 0 : 0.01}
        required
        value={entered}
        onChange={(e) => amount(e.target.value)}
      />
    </Field>
  );
  return (
    <Dialog
      size={type === 'agreement' ? 'wide' : 'default'}
      busy={busy}
      title={titles[type]}
      onClose={close}
    >
      <form
        className="grid min-w-0 gap-3 [overflow-wrap:anywhere]"
        onSubmit={submit}
      >
        {type === 'collect' && !action.client && !p ? (
          <Field label="Client">
            <ClientPicker
              required
              label="Client"
              value={client}
              empty="Choose a client"
              onChange={(item) => {
                setClient(item?.id || '');
                selectProject('');
                setManual(false);
                set({});
              }}
            />
          </Field>
        ) : (
          <div className="rounded-md bg-surface-muted p-3">
            <strong>{clients.find((c) => c.id === client)?.name}</strong>
            <p>{p?.name || r?.number}</p>
            {p && (
              <p className="text-sm text-muted">
                Total {price(p.agreed)} · Received {price(p.paid)} · Remaining{' '}
                {price(p.remaining)}
              </p>
            )}
          </div>
        )}
        {type === 'agreement' && (
          <>
            <Field label="Pricing">
              <Select value={pricing} onValueChange={change}>
                <Option>Package</Option>
                <Option>Items</Option>
              </Select>
            </Field>
            {pricing === 'Package' ? (
              <>
                <Field label="Package description">
                  <Input name="label" required defaultValue={p?.name} />
                </Field>
                {input}
              </>
            ) : (
              <>
                {lines.map((l, i) => (
                  <div
                    key={i}
                    className="grid grid-cols-2 items-end gap-2 border-b border-line pb-3 sm:grid-cols-[2fr_1fr_1fr_1fr_auto]"
                  >
                    <Field label="Service">
                      <Input
                        name={'label' + i}
                        required
                        defaultValue={l.label}
                      />
                    </Field>
                    <Field label="Unit">
                      <Input name={'unit' + i} required defaultValue={l.unit} />
                    </Field>
                    <Field label="Quantity">
                      <NumberInput
                        min={1}
                        required
                        name={'qty' + i}
                        defaultValue={l.units}
                      />
                    </Field>
                    <Field label="Rate (₹)">
                      <NumberInput
                        decimals={2}
                        required
                        name={'rate' + i}
                        defaultValue={l.rate / 100}
                      />
                    </Field>
                    {i === lines.length - 1 && (
                      <Button
                        type="button"
                        onClick={() => update(lines.slice(0, -1))}
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                ))}
                <Button
                  type="button"
                  onClick={() =>
                    update([
                      ...lines,
                      { label: '', unit: 'item', units: 1, rate: 0 },
                    ])
                  }
                >
                  Add service
                </Button>
              </>
            )}
            <p className="text-sm text-muted">
              This replaces the base agreement. Approved adjustments remain
              separate.
            </p>
          </>
        )}
        {type === 'adjust' && (
          <>
            {!!fullProject?.revisions?.length && (
              <Field label="Revision">
                <Select value={source} onValueChange={pick}>
                  <Option value="">Manual adjustment</Option>
                  {fullProject.revisions.map((x) => (
                    <Option key={x.source} value={x.source}>
                      {x.label + ' · ' + price(x.paise)}
                    </Option>
                  ))}
                </Select>
              </Field>
            )}
            {revision ? (
              <strong>Additional charge · {price(revision.paise)}</strong>
            ) : (
              <>
                <Field label="Adjustment">
                  <Select name="kind" defaultValue="Additional charge">
                    <Option>Additional charge</Option>
                    <Option>Discount</Option>
                  </Select>
                </Field>
                {input}
              </>
            )}
          </>
        )}
        {type === 'draft' && (
          <Field label="Payment due date (optional)">
            <DatePicker name="due" defaultValue={fullProject?.draft?.due} />
          </Field>
        )}
        {(type === 'draft' || type === 'issue') && p && 'pricing' in p && (
          <>
            <p>
              {p.lines
                .map((l) => l.label + ' · ' + l.units + ' × ' + price(l.rate))
                .join(' / ')}
            </p>
            <Totals
              values={[
                ['Subtotal', p.subtotal],
                ['Additions', p.extra],
                ['Discounts', p.discount],
                ['Invoice total', p.agreed],
              ]}
            />
            {type === 'issue' && (
              <p>{p.draft?.reason} · Issue a permanent numbered snapshot?</p>
            )}
          </>
        )}
        {type === 'timing' && p && (
          <>
            <p className="text-sm text-muted">
              Change the collection date only. Agreed terms and amounts stay
              unchanged.
            </p>
            <Field label="Milestone">
              <Select
                name="milestone"
                required
                defaultValue={p.milestones?.find((m) => m.remaining > 0)?.id}
              >
                {p.milestones
                  ?.filter((m) => m.remaining > 0)
                  .map((m) => (
                    <Option key={m.id} value={m.id}>
                      {m.label} · {price(m.remaining)}
                    </Option>
                  ))}
              </Select>
            </Field>
            <Field label="Approved collection date">
              <DatePicker name="due" required />
            </Field>
          </>
        )}
        {type === 'collect' && client && !p && eligible.length > 0 && (
          <Field label="Apply payment to">
            <Combobox
              value={selected?.id ?? selection}
              required
              onValueChange={(id) => {
                selectProject(id);
                setManual(false);
                set({});
              }}
            >
              <Option value="">Select a project</Option>
              {eligible.map((x) => (
                <Option key={x.id} value={x.id}>
                  {x.name} · {price(x.remaining)} remaining
                </Option>
              ))}
              <Option value="credit">Client credit</Option>
            </Combobox>
          </Field>
        )}
        {type === 'collect' && (
          <div className="grid gap-3 sm:grid-cols-2">
            {input}
            <Field label="Payment date">
              <DatePicker name="date" required defaultValue={businessDay()} />
            </Field>
            <Field label="Method">
              <Select name="mode" defaultValue="UPI">
                <Option>Cash</Option>
                <Option>UPI</Option>
                <Option>Bank Transfer</Option>
              </Select>
            </Field>
            <Field label="Transaction reference">
              <Input name="reference" maxLength={120} />
            </Field>
            <Field label="Notes">
              <Input name="note" maxLength={300} />
            </Field>
          </div>
        )}
        {['collect', 'allocate'].includes(type) && client && (
          <>
            {type === 'collect' && targets.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm text-muted">
                  {manual
                    ? 'Manual allocation'
                    : selected
                      ? 'Applied in schedule order'
                      : 'Client credit'}
                </span>
                <Button
                  type="button"
                  className="btn"
                  onClick={() => {
                    set(manual ? {} : amounts);
                    setManual(!manual);
                  }}
                >
                  {manual ? 'Use automatic allocation' : 'Allocate manually'}
                </Button>
              </div>
            )}
            {automatic && allocations.length > 0 && (
              <div className="grid gap-1 text-sm">
                {targets
                  .filter((t) => amounts[t.key])
                  .map(({ key, x, m }) => (
                    <div key={key} className="flex justify-between gap-2">
                      <span>{m.label || x.name}</span>
                      <strong>{price(toPaise(Number(amounts[key])))}</strong>
                    </div>
                  ))}
              </div>
            )}
            {(type === 'allocate' || manual) && (
              <>
                <strong>Allocate to projects</strong>
                {targets.map(({ x, m, key }) => (
                  <div
                    className="grid grid-cols-[1fr_110px] items-center gap-3 border-t border-line pt-2"
                    key={key}
                  >
                    <div>
                      {x.name} {m.label} {m.basis} {m.due}
                      <p className="text-xs text-muted">
                        {x.number || 'Unbilled'} · {price(m.remaining)}{' '}
                        remaining
                      </p>
                    </div>
                    <NumberInput
                      aria-label={'Allocate to ' + x.name + ' ' + m.label}
                      decimals={2}
                      placeholder="₹0"
                      max={m.remaining / 100}
                      value={values[key] || ''}
                      onChange={(e) =>
                        set({ ...values, [key]: e.target.value })
                      }
                    />
                  </div>
                ))}
              </>
            )}
            <p
              role="status"
              className={
                'rounded-md bg-surface-muted p-3 ' +
                (remainder < 0 ? 'text-danger' : '')
              }
            >
              {automatic && (
                <>
                  Balance after payment{' '}
                  {price(Math.max(0, automatic.remaining - balance))} ·{' '}
                </>
              )}
              {remainder < 0 ? 'Overallocated' : 'Client credit'}{' '}
              {price(Math.abs(remainder))}
            </p>
          </>
        )}
        {type === 'statement' && (
          <p>
            Issue a complete client statement through {dateLabel(businessDay())}
            . Screen filters do not limit this snapshot.
          </p>
        )}
        {type === 'settle' && (
          <>
            {input}
            <p>
              Confirm the final agreed value. Return excess funds to client
              credit or refund them first.
            </p>
          </>
        )}
        {type === 'void' && (
          <p>
            Void {p?.number}? The original stays on file. Payments stay
            allocated to this project.
          </p>
        )}
        {(type === 'reverse' || type === 'release') && (
          <>
            {type === 'reverse' && (
              <Field label="Type">
                <Select name="kind" defaultValue="Correction">
                  <Option>Correction</Option>
                  <Option>Refund</Option>
                </Select>
              </Field>
            )}
            <Field label="Original allocation">
              <Select
                name="split"
                required
                defaultValue={choices.length ? '0' : '-1'}
              >
                {choices.map((x, i) => (
                  <Option key={i} value={String(i)}>
                    {projects.find((t) => t.id === x.project)?.name +
                      ' · ' +
                      (projects
                        .find((t) => t.id === x.project)
                        ?.milestones?.find((m) => m.id === x.milestone)
                        ?.label || '') +
                      ' ' +
                      price(x.paise)}
                  </Option>
                ))}
                {type === 'reverse' && !!r?.available && (
                  <Option value="-1">
                    Client advance · {price(r.available)}
                  </Option>
                )}
              </Select>
            </Field>
            {input}
            <p>
              {type === 'release'
                ? 'Retain the funds as client credit. No cash leaves the studio.'
                : 'Record a negative entry linked to the original receipt. Enter a replacement payment separately if needed.'}
            </p>
          </>
        )}
        {[
          'agreement',
          'adjust',
          'settle',
          'draft',
          'void',
          'reverse',
          'release',
          'timing',
        ].includes(type) && (
          <Field
            label={
              type === 'draft'
                ? 'Invoice note'
                : 'Reason or agreement reference'
            }
          >
            <Input
              name="reason"
              key={source}
              defaultValue={
                revision?.label ||
                (type === 'draft' ? fullProject?.draft?.reason || p?.name : '')
              }
              required
              maxLength={300}
            />
          </Field>
        )}
        {error.startsWith('Similar payment') && (
          <label className="flex items-center gap-2">
            <Checkbox name="duplicate" required />
            This is a separate payment.
          </label>
        )}
        {error && (
          <p className="text-danger" role="alert">
            {error}
          </p>
        )}
        {blocked && (
          <p role="status">
            {changed
              ? 'Balances changed. Close and refresh before saving.'
              : context.error || 'Loading projects…'}
            {context.error && (
              <Button type="button" onClick={context.reload}>
                Retry
              </Button>
            )}
          </p>
        )}
        <DialogActions>
          <Button
            className="btn primary"
            disabled={
              busy ||
              !!blocked ||
              !client ||
              (type === 'collect' &&
                (remainder < 0 ||
                  (!manual &&
                    !selected &&
                    eligible.length > 0 &&
                    selection !== 'credit'))) ||
              (type === 'allocate' && (!allocations.length || remainder < 0))
            }
          >
            {busy ? 'Saving…' : titles[type]}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export type ClientLedger = Omit<
  Ledger,
  'revision' | 'payments' | 'projects'
> & {
  projects: ClientProject[];
  payments: (Receipt & { visiblePaise: number })[];
  totals: Record<
    | 'agreed'
    | 'billed'
    | 'paid'
    | 'receivable'
    | 'unbilled'
    | 'advances'
    | 'visible',
    number
  >;
  counts: Record<'projects' | 'payments' | 'invoices' | 'events', number>;
};
type ScopedAccount = {
  client: { id: string; name: string };
  ledger: ClientLedger;
  revision: number;
  pending: boolean;
  reload: () => void;
  pager: (key: string, count: number) => ReactNode;
  filters: URLSearchParams;
  patch: (values: Record<string, string>) => void;
  exportPayments: () => Promise<void>;
};
export function Billing({
  scoped,
  job,
  clientId,
  booking,
  timing,
  close,
}: {
  scoped?: ScopedAccount;
  job?: string;
  clientId?: string;
  booking?: string;
  timing?: boolean;
  close?: () => void;
}) {
  const studio = useStudioFeedback();
  const {
    session: { role },
  } = useAccount();

  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [action, open] = useState<Action | undefined>(() =>
    params.has('new') && !job && !clientId
      ? { type: 'collect', client: params.get('client') || undefined }
      : undefined,
  );
  const main = !clientId && !job && !booking;
  const patch = (values: Record<string, string>) =>
    setParams(updateQuery(params, values), { replace: !values.page });
  const tab = main ? params.get('tab') || 'All payments' : 'All payments';
  const page = main ? Number(params.get('page') || 1) : 1;
  const who = clientId || (main ? params.get('who') || '' : '');
  const query = scoped?.filters ?? params;
  const q = query.get('q') || '',
    key = job || query.get(scoped ? 'project' : 'key') || '',
    mode = query.get('mode') || '';
  const period = { start: query.get('from') || '', end: query.get('to') || '' };
  const historyUrl =
    'billing?' +
    new URLSearchParams({
      view: 'history',
      tab,
      who,
      key,
      q,
      mode,
      from: period.start,
      to: period.end,
      page: String(page),
      selected: params.get('client') || '',
    });
  const {
    data: fetched,
    error,
    reload,
    loading: waiting,
  } = useQuery<Ledger>(
    scoped
      ? ''
      : booking
        ? 'billing?booking=' + encodeURIComponent(booking)
        : job
          ? 'billing?view=job&key=' + encodeURIComponent(job)
          : historyUrl,
  );
  const l: Ledger | undefined = scoped
    ? { ...scoped.ledger, revision: scoped.revision }
    : fetched;
  const clients = scoped
    ? [scoped.client]
    : (fetched?.clients ?? studio!.data.clients);
  const loading = scoped ? scoped.pending : waiting;
  if (error || !l)
    return (
      <div role="status">
        {error || 'Loading balances…'}{' '}
        {error && <Button onClick={reload}>Retry</Button>}
        {close && <Button onClick={close}>Close</Button>}
      </div>
    );
  const owner = role === 'owner';
  const p = l.projects.find((x) => x.id === (job || booking));
  const dismiss = () => {
    open(undefined);
    if (params.has('new')) {
      const next = new URLSearchParams(params);
      next.delete('new');
      next.delete('client');
      setParams(next, { replace: true });
    }
    close?.();
  };
  const dialog =
    action || (booking && p) ? (
      <Edit
        key={action?.type || booking}
        clients={clients}
        ledger={l}
        action={action || { type: timing ? 'timing' : 'collect', p }}
        close={dismiss}
        done={(id) => {
          dismiss();
          if (scoped) {
            if (!id) scoped.reload();
          } else {
            studio!.refresh();
            if (!booking) reload();
          }
          if (id) nav('/documents/' + id);
        }}
      />
    ) : null;
  if (booking) return dialog || <Button onClick={close}>Close</Button>;

  const name = (id: string) =>
    clients.find((c) => c.id === id)?.name || 'Unknown client';
  const chosen =
    who || p?.client || l.projects.find((x) => x.id === key)?.client;
  const projects = l.projects.filter(
    (x) => (!chosen || x.client === chosen) && (!key || key === x.id),
  );
  const lookup = (id: string) => l.projects.find((x) => x.id === id);
  const relevant = (id: string) => projects.some((x) => x.id === id);
  const match = (date: string) =>
    !(
      (period.start && date < period.start) ||
      (period.end && date > period.end)
    );
  const filter = (s: string) =>
    s.toLowerCase().includes(q.toLowerCase().trim());
  const rows =
    scoped || main
      ? l.payments
      : l.payments
          .filter(
            (x) =>
              (!chosen || x.client === chosen) &&
              (!key || x.splits.some((s) => s.project === key)) &&
              (!mode || x.mode === mode) &&
              match(x.date) &&
              filter(
                [
                  name(x.client),
                  x.number,
                  x.reference,
                  x.note,
                  ...x.splits.flatMap((s) => [
                    lookup(s.project)?.name,
                    lookup(s.project)?.reference,
                  ]),
                ].join(' '),
              ),
          )
          .reverse();
  const invoiced =
    scoped || main
      ? l.documents
      : l.documents
          .filter(
            (b) =>
              relevant(b.project) &&
              match(b.date) &&
              filter(
                [
                  name(b.client),
                  b.number,
                  lookup(b.project)?.name,
                  lookup(b.project)?.reference,
                ].join(' '),
              ),
          )
          .reverse();
  const invoices = invoiced.filter((b) =>
    tab === 'Outstanding invoices'
      ? ['Unpaid', 'Partially paid'].includes(b.status)
      : tab === 'Partial payments'
        ? b.status === 'Partially paid'
        : true,
  );
  const payments = rows.filter((r) =>
    tab === 'Unallocated advances'
      ? r.available > 0
      : ['Photography', 'Editing'].includes(tab)
        ? r.splits.some((s) => lookup(s.project)?.kind === tab)
        : true,
  );
  const account =
    scoped?.ledger ?? (main && l.totals ? { totals: l.totals } : undefined);
  const totals = (
    k: 'agreed' | 'paid' | 'billed' | 'remaining' | 'receivable' | 'unbilled',
  ) =>
    account && k !== 'remaining'
      ? account.totals[k]
      : sum(projects.map((x) => x[k] || 0));
  const full = l.payments.filter((r) => !chosen || r.client === chosen);
  const pick = (a: Action, label = titles[a.type], primary = false) => (
    <Button
      disabled={loading}
      className={primary ? 'btn primary' : 'btn'}
      onClick={() => open(a)}
    >
      {label}
    </Button>
  );
  const listInvoices =
    tab === 'Outstanding invoices' || tab === 'Partial payments';
  const balances = tab === 'Project balances';
  const slice = <T,>(xs: T[]) => xs;
  const filteredProjects = projects.filter((x) =>
    filter(
      [x.name, name(x.client), x.reference, x.number].filter(Boolean).join(' '),
    ),
  );
  const count =
    l.count ??
    (listInvoices
      ? invoices.length
      : balances
        ? filteredProjects.length
        : payments.length);
  const visibleAmount = (r: Receipt) =>
    r.visiblePaise ??
    (key || ['Editing', 'Photography'].includes(tab)
      ? sum(
          r.splits
            .filter(
              (s) =>
                (!key || s.project === key) &&
                (!['Editing', 'Photography'].includes(tab) ||
                  lookup(s.project)?.kind === tab),
            )
            .map((s) => s.paise),
        )
      : tab === 'Unallocated advances'
        ? r.available
        : toPaise(r.amount));
  const projectOffset = (Number(scoped?.filters.get('projects') || 1) - 1) * 25;
  const projectRows = (
    <Rows
      head={['Project', 'Agreed', 'Billed', 'Applied', 'Invoice due', 'Action']}
      rows={(scoped
        ? filteredProjects.slice(projectOffset, projectOffset + 25)
        : slice(filteredProjects)
      ).map((x) => [
        <Link className="text-accent" to={path(x)}>
          {x.name}
          {x.cancelled && ' · Cancelled'}
        </Link>,
        price(x.agreed),
        price(x.billed),
        price(x.paid),
        price(x.receivable),
        x.remaining > 0 && (!x.cancelled || x.settled)
          ? pick({ type: 'collect', p: x }, 'Collect')
          : '—',
      ])}
    />
  );
  const bills = (
    <Rows
      head={[
        'Invoice',
        'Client / project',
        'Issued',
        'Total',
        'Status',
        'Action',
      ]}
      rows={slice(invoices).map((b) => [
        <DocumentLink id={b.id} label={b.number} />,
        name(b.client) + ' · ' + lookup(b.project)?.name,
        dateLabel(b.date),
        price(b.total),
        <span className="text-sm font-medium">{b.status}</span>,
        <div className="actions">
          {['Unpaid', 'Partially paid'].includes(b.status) &&
            pick({ type: 'collect', p: lookup(b.project) }, 'Collect')}
          {owner &&
            lookup(b.project)?.invoice === b.id &&
            pick({ type: 'void', p: lookup(b.project) }, 'Void')}
        </div>,
      ])}
    />
  );
  const records = (
    <Rows
      head={[
        'Receipt / date',
        'Client / allocation',
        'Method',
        tab === 'Unallocated advances' ? 'Available amount' : 'Amount',
        'Actions',
      ]}
      rows={slice(payments).map((r) => [
        <>
          <DocumentLink id={r.receiptId} label={r.number} />
          <p className="text-xs text-muted">
            {dateLabel(r.date)} · {r.kind}
          </p>
        </>,
        <>
          <Link to={'/clients/' + r.client} className="font-medium">
            {name(r.client)}
          </Link>
          {r.splits.map((s, i) => (
            <p className="text-xs text-muted" key={i}>
              {lookup(s.project)?.name} · {price(s.paise)}
            </p>
          ))}
          {r.available > 0 && (
            <p className="text-accent">Advance · {price(r.available)}</p>
          )}
          {r.note && <small>{r.note}</small>}
        </>,
        <>
          {r.mode}
          <p className="text-xs text-muted">{r.reference}</p>
        </>,
        price(visibleAmount(r)),
        <div className="actions">
          {r.available > 0 && pick({ type: 'allocate', r })}
          {owner && r.kind === 'Payment' && r.left > 0 && (
            <>
              {pick({ type: 'reverse', r }, 'Correct / refund')}
              {remainingSplits(l, r).some(
                (s) => lookup(s.project)?.kind === 'Editing',
              ) && pick({ type: 'release', r })}
            </>
          )}
        </div>,
      ])}
    />
  );
  return (
    <div className="stack min-w-0 [overflow-wrap:anywhere]">
      {dialog}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl">
            {main
              ? 'Payments & Outstanding'
              : job
                ? 'Billing & Payments'
                : 'Client account'}
          </h2>
          <p className="text-xs text-muted">
            Current balances · Invoice due excludes unbilled work
          </p>
        </div>
        <div className="actions">
          {!job && chosen && pick({ type: 'statement', client: chosen })}
          {(!job || (p && (!p.cancelled || p.settled))) &&
            pick(
              { type: 'collect', p, client: chosen },
              '+ Record payment',
              true,
            )}
        </div>
      </div>
      <Totals
        values={
          p
            ? [
                ['Agreed total', p.agreed],
                ['Billed', p.billed],
                ['Received', p.paid],
                ['Invoice due', p.receivable],
                ['Unbilled', p.unbilled],
                ['Agreement balance', p.remaining],
              ]
            : [
                ['Agreed value', totals('agreed')],
                ['Billed', totals('billed')],
                [
                  key ? 'Applied' : 'Net received',
                  key
                    ? totals('paid')
                    : (account?.totals.paid ??
                      sum(full.map((r) => toPaise(r.amount)))),
                ],
                ['Invoice due', totals('receivable')],
                ['Unbilled', totals('unbilled')],
                [
                  'Client advances',
                  account?.totals.advances ?? sum(full.map((r) => r.available)),
                ],
              ]
        }
      />
      {p && 'pricing' in p && (
        <Panel
          title={p.pricing + ' pricing'}
          action={
            <Link to={'/clients/' + p.client} className="text-accent">
              Client account ↗
            </Link>
          }
        >
          <p>
            Base {price(p.subtotal)} · Additional charges {price(p.extra)} ·
            Discounts {price(p.discount)}
          </p>
          {p.lines.map((line, i) => (
            <p key={i} className="text-sm text-muted">
              {line.label} · {line.units} {line.unit} × {price(line.rate)}
            </p>
          ))}
          {p.adjustments.map((e, i) => (
            <p key={i}>
              {e.reason} · {price(e.paise!)}
            </p>
          ))}
          {p.cancelled && (
            <p>
              {p.settled
                ? 'Settlement recorded'
                : p.structured
                  ? 'Cancelled · Original agreement preserved'
                  : 'Cancelled · Owner settlement required'}
            </p>
          )}
          <div className="actions">
            {p.invoice ? (
              <DocumentLink
                id={p.invoice}
                label={'View / PDF / share · ' + p.number}
              />
            ) : (
              <>
                {!p.structured && !p.cancelled && (
                  <>
                    {(owner || p.agreed === null) &&
                      pick({ type: 'agreement', p })}
                    {p.agreed !== null && pick({ type: 'adjust', p })}
                  </>
                )}
                {!p.structured &&
                  owner &&
                  p.cancelled &&
                  pick({ type: 'settle', p })}
                {!!p.agreed &&
                  (!p.cancelled || p.settled) &&
                  pick(
                    { type: 'draft', p },
                    p.draft ? 'Edit draft' : 'Create invoice',
                  )}
                {p.draft &&
                  (!p.cancelled || p.settled) &&
                  pick({ type: 'issue', p }, 'Issue invoice', true)}
              </>
            )}
          </div>
          {p.draft && (
            <p className="text-muted">
              Draft · {p.draft.reason}{' '}
              {p.draft.due && '· Due ' + dateLabel(p.draft.due)}
            </p>
          )}
        </Panel>
      )}
      {main && (
        <Tabs
          label="Payment views"
          values={[
            'All payments',
            'Photography',
            'Editing',
            'Outstanding invoices',
            'Partial payments',
            'Unallocated advances',
            'Project balances',
          ]}
          value={tab}
          onChange={(s) => {
            patch({ tab: s, mode: '' });
          }}
        />
      )}
      <FilterBar
        label="Search payments"
        placeholder="Client, project, reference"
        values={{ q, who, key, mode, from: period.start, to: period.end }}
        onChange={(patch) => {
          if (scoped) {
            const values: Record<string, string> = {
              payments: '',
              invoices: '',
              events: '',
              projects: '',
            };
            for (const [k, v] of Object.entries(patch))
              if (k !== 'who') values[k === 'key' ? 'project' : k] = v;
            scoped.patch(values);
            return;
          }
          setParams(updateQuery(params, patch), { replace: true });
        }}
        fields={[
          ...(main
            ? [
                {
                  ...namedChoice('who', 'Client', clients),
                  control: (value: string, change: (v: string) => void) => (
                    <ClientPicker
                      value={value}
                      label="Client"
                      empty="All"
                      onChange={(item) => change(item?.id || '')}
                    />
                  ),
                },
              ]
            : []),
          ...(!job
            ? [
                {
                  key: 'key',
                  label: 'Project',
                  searchable: true,
                  parent: 'who',
                  control: main
                    ? (
                        v: string,
                        change: (s: string) => void,
                        draft: Record<string, string>,
                      ) => (
                        <FinanceOptions
                          value={v}
                          change={change}
                          who={draft.who}
                        />
                      )
                    : undefined,
                  options: l.projects
                    .filter((x) => !clientId || x.client === clientId)
                    .map((x) => ({
                      value: x.id,
                      label: x.name,
                      parent: x.client,
                    })),
                },
              ]
            : []),
          ...(!listInvoices && !balances
            ? [choice('mode', 'Method', ['Cash', 'UPI', 'Bank Transfer'])]
            : []),
          ...(!balances ? range() : []),
        ]}
      />
      {(clientId || balances) && (
        <Panel title="Project balances">
          {projectRows}
          {scoped?.pager('projects', filteredProjects.length)}
        </Panel>
      )}
      {(!main || listInvoices) && (
        <Panel title="Invoice history">
          {bills}
          {scoped?.pager('invoices', scoped.ledger.counts.invoices)}
        </Panel>
      )}
      {!listInvoices && !balances && (
        <Panel
          title={
            'Payment history · ' +
            price(account?.totals.visible ?? sum(payments.map(visibleAmount)))
          }
          action={
            main ? (
              <ExportPages<History>
                disabled={loading}
                name="payments"
                url={historyUrl}
                head={['Date', 'Type', 'Receipt', 'Method', 'Amount']}
                read={(data) => ({
                  total: data.count,
                  rows: data.payments.map((r) => [
                    r.date,
                    r.kind,
                    r.number,
                    r.mode,
                    r.visiblePaise! / 100,
                  ]),
                })}
              />
            ) : (
              <Button
                disabled={loading}
                onClick={
                  scoped
                    ? scoped.exportPayments
                    : () =>
                        csv('payments', [
                          ['Date', 'Type', 'Receipt', 'Method', 'Amount'],
                          ...payments.map((r) => [
                            r.date,
                            r.kind,
                            r.number,
                            r.mode,
                            visibleAmount(r) / 100,
                          ]),
                        ])
                }
              >
                Export CSV
              </Button>
            )
          }
        >
          {records}
          {scoped?.pager('payments', scoped.ledger.counts.payments)}
        </Panel>
      )}
      {main && count > 15 && (
        <div className="actions">
          <Button
            disabled={page === 1}
            onClick={() => patch({ page: String(page - 1) })}
          >
            Previous
          </Button>
          {page} / {Math.ceil(count / 15)}
          <Button
            disabled={page * 15 >= count}
            onClick={() => patch({ page: String(page + 1) })}
          >
            Next
          </Button>
        </div>
      )}
      {!main && (
        <details className="panel">
          <summary className="cursor-pointer">Financial history</summary>
          {(scoped
            ? l.events
            : l.events
                .filter(
                  (e) =>
                    e.client === chosen &&
                    (!key ||
                      e.project === key ||
                      e.splits?.some((s) => s.project === key)),
                )
                .reverse()
          ).map((e, i) => (
            <p className="border-t border-line py-2 text-sm" key={i}>
              {new Date(e.at).toLocaleString('en-IN')} · {e.actor} · {e.type}{' '}
              {e.paise != null && price(e.paise)} · {e.reason}{' '}
              {e.doc && e.type === 'statement' && (
                <DocumentLink id={e.doc} label="View statement" />
              )}
            </p>
          ))}
          {scoped?.pager('events', scoped.ledger.counts.events)}
        </details>
      )}
    </div>
  );
}
