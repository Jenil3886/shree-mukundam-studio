import { BookingOperations } from './BookingOperations';
import { ProjectProfit } from './Reports';
import TeamPayments from './TeamPayments';
import { useRef, useState, type FormEvent } from 'react';
import {
  Link,
  useNavigate,
  useSearchParams,
  useParams,
} from 'react-router-dom';
import { studioRequest } from '../data/api';
import { businessDay, useQuery } from '../data/directory';
import { useStudio } from '../data/store';
import { money, dateLabel } from '../data/model';
import type { Assignment, Schedule } from '../data/work';
import { Field, Dialog, DialogActions, Panel } from '../components/ui';
import {
  Input,
  Textarea,
  Button,
  Checkbox,
} from '../components/controls/Fields';
import { NumberInput } from '../components/controls/NumberInput';
import { Select, Combobox, Option, DatePicker } from '../components/controls';
import './editing.css';

const services = [
  'Photo editing',
  'Photo retouching',
  'Wedding highlight film',
  'Full wedding film',
  'Cinematic video',
  'Traditional video editing',
  'Instagram reels',
  'Teaser',
  'Album design',
  'Custom',
];
type Batch = {
  id: string;
  version: number;
  quantity: number;
  stage: string;
  preview?: string;
  approval?: { approver: string; approvedOn: string; method: string };
  delivery?: {
    recipient: string;
    delivered: string;
    final?: string;
    offline?: string;
  };
};
type Output = {
  id: string;
  service: string;
  quantity: number;
  unit: string;
  name: string;
  stage: string;
  due: string;
  start: string;
  duration?: string;
  size?: string;
  pages?: number;
  instructions: string;
  completed: number;
  free: number;
  delivered: number;
  selected?: number;
  legacy?: { owner: string; stage: string; selected: number };
  files: {
    label: string;
    kind: string;
    url: string;
    received: string;
    expiry?: string;
  }[];
  batches: Batch[];
};
type Task = Assignment & { editing: NonNullable<Assignment['editing']> };
type Job = {
  _id: string;
  revision: number;
  ref: string;
  name: string;
  clientId: string;
  client: string;
  bookingId?: string;
  due: string;
  nextDue: string;
  priority: string;
  external: string;
  brief: string;
  amount?: number;
  stage: string;
  state: string;
  created: string;
  overdue: boolean;
  quantity: number;
  completed: number;
  outputs: Output[];
  tasks: Task[];
  history: {
    actor: string;
    at: string;
    message: string;
    batch?: string;
    version?: number;
    charge?: number;
    agreement?: string;
    details?: { preview?: string };
  }[];
};
type Row = {
  id: string;
  ref: string;
  name: string;
  client: string;
  bookingId?: string;
  stage: string;
  progress: { unit: string; quantity: number; completed: number }[];
  due: string;
  overdue: boolean;
  scope: string[];
  editors: string[];
  unassigned: boolean;
};
type List = {
  total: number;
  counts: Record<string, number>;
  items: Row[];
  services: string[];
};
import { Billing } from './Billing';
const tabs = [
  'Overview',
  'Deliverables',
  'Assignments',
  'Files & References',
  'Reviews & Revisions',
  'Delivery',
  'Activity History',
  'Billing',
  'Team costs',
];
const dates = (s: string) => (s ? dateLabel(s) : 'No deadline');
const live = (a: Task) =>
  !['Completed', 'Cancelled', 'Replaced'].includes(a.status);
function Status({ s }: { s: string }) {
  return (
    <span
      className={
        'inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium ' +
        (['Delivered', 'Completed', 'Approved'].includes(s)
          ? 'bg-success-surface text-success'
          : ['Overdue', 'Revision required', 'Cancelled'].includes(s)
            ? 'bg-danger-surface text-danger'
            : [
                  'In editing',
                  'In progress',
                  'Internal review',
                  'Submitted',
                  'Accepted',
                ].includes(s)
              ? 'bg-selected text-selected-ink'
              : 'bg-surface-muted text-muted')
      }
    >
      <span className="size-1.5 shrink-0 rounded-full bg-current" />
      {s}
    </span>
  );
}
function Progress({ value, total }: { value: number; total: number }) {
  return (
    <div className="grid gap-1 text-xs tabular-nums">
      <span>
        {total ? value + ' / ' + total + ' accepted' : 'Confirm scope'}
      </span>
      <div className="h-1 overflow-hidden rounded bg-line">
        <div
          className="h-full bg-accent"
          style={{ width: (total ? (100 * value) / total : 0) + '%' }}
        />
      </div>
    </div>
  );
}
function Loading({ error, reload }: { error?: string; reload: () => void }) {
  return (
    <div className="p-4" role="status">
      {error ? (
        <>
          {error} <Button onClick={reload}>Retry</Button>
        </>
      ) : (
        'Loading editing jobs…'
      )}
    </div>
  );
}
export function JobLinks({
  bookingId,
  clientId,
}: {
  bookingId?: string;
  clientId?: string;
}) {
  const base = bookingId ? 'bookingId=' + bookingId : 'clientId=' + clientId;
  const { data, error, reload } = useQuery<List>(
    'editing?' + base + '&sort=Newest',
  );
  return (
    <Panel
      title={bookingId ? 'Editing & Delivery' : 'Editing jobs'}
      action={
        clientId && (
          <Link
            className="btn"
            to={'/delivery?clientId=' + clientId + '&new=1'}
          >
            New editing job
          </Link>
        )
      }
    >
      {!data ? (
        <Loading error={error} reload={reload} />
      ) : data.items.length ? (
        data.items.map((j) => (
          <Link
            className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-2"
            key={j.id}
            to={'/delivery/' + j.id}
          >
            <div>
              <strong className="text-accent">
                {j.ref} · {j.name} ↗
              </strong>
              <p className="text-sm text-muted">
                {j.scope.join(' · ') || 'Add deliverables'}
              </p>
            </div>
            <Status s={j.stage} />
          </Link>
        ))
      ) : (
        <p>No editing jobs yet.</p>
      )}
      {clientId && (
        <Link className="text-accent" to={'/delivery?clientId=' + clientId}>
          All client jobs ({data?.total || 0}) →
        </Link>
      )}
    </Panel>
  );
}
export default function Editing() {
  const { data, role } = useStudio(),
    nav = useNavigate();
  const [p, set] = useSearchParams();
  const get = (k: string) => p.get(k) || '';
  const editor = role === 'editor';
  const search = new URLSearchParams(p);
  search.delete('new');
  const {
    data: list,
    error,
    reload,
    loading,
  } = useQuery<List>('editing?' + search);
  const view = get('view') || 'All jobs',
    page = Number(get('page') || 1),
    size = Number(get('size') || 25);
  const change = (key: string, v: string) => {
    const q = new URLSearchParams(p);
    q.delete('page');
    if (v) q.set(key, v);
    else q.delete(key);
    set(q, { replace: true });
  };
  const filter = (
    key: string,
    label: string,
    options: string[],
    names?: string[],
  ) => (
    <Field label={label}>
      <Combobox value={get(key)} onValueChange={(v) => change(key, v)}>
        <Option value="">All</Option>
        {options.map((v, i) => (
          <Option value={v} key={v}>
            {names?.[i] || v}
          </Option>
        ))}
      </Combobox>
    </Field>
  );
  return (
    <div className="ed stack">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1>Editing &amp; Delivery</h1>
          <p className="text-sm text-muted">
            {editor
              ? 'Your assigned work'
              : 'Production queue · ' +
                businessDay().split('-').reverse().join(' / ')}
          </p>
        </div>
        {!editor && (
          <Button className="btn primary" onClick={() => change('new', '1')}>
            New Editing Job
          </Button>
        )}
      </header>
      {get('new') && !editor && (
        <EditDialog
          mode="create"
          client={get('clientId')}
          close={() => change('new', '')}
          done={(id) => nav('/delivery/' + id, { replace: true })}
        />
      )}
      <div className={editor ? 'ed-counts editor-counts' : 'ed-counts'}>
        {['All jobs', 'In progress', 'Awaiting review', 'Overdue', 'Delivered']
          .filter((v) => !editor || v !== 'Delivered')
          .map((v) => (
            <button
              key={v}
              aria-pressed={view === v}
              onClick={() => change('view', v)}
            >
              <span>{v}</span>
              <strong
                className={
                  v === 'Overdue' && list?.counts[v] ? 'text-danger' : ''
                }
              >
                {list?.counts[v] ?? '–'}
              </strong>
            </button>
          ))}
      </div>
      <div className="ed-tabs">
        {Object.keys(list?.counts || {})
          .filter(
            (v) =>
              !editor ||
              ![
                'Booking-based',
                'Standalone',
                'Unassigned',
                'Delivered',
                'Cancelled',
              ].includes(v),
          )
          .map((v) => (
            <button
              key={v}
              aria-pressed={v === view}
              onClick={() => change('view', v)}
            >
              {v}
            </button>
          ))}
      </div>
      <section className="overflow-hidden rounded-lg border border-line bg-surface">
        <div className="flex flex-wrap items-center gap-2 p-3">
          <form
            className="flex min-w-0 grow gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              change(
                'q',
                String(new FormData(e.currentTarget).get('q') || '').trim(),
              );
            }}
          >
            <Input
              type="search"
              aria-label="Search editing jobs"
              name="q"
              key={get('q')}
              defaultValue={get('q')}
              placeholder="Search jobs, clients, services…"
              onChange={(e) => {
                if (!e.target.value && get('q')) change('q', '');
              }}
            />
            <Button>Search</Button>
          </form>
          <div className="w-36">
            <Select
              aria-label="Sort jobs"
              value={get('sort') || 'Deadline'}
              onValueChange={(v) => change('sort', v)}
            >
              {['Deadline', 'Newest', 'Name'].map((v) => (
                <Option key={v}>{v}</Option>
              ))}
            </Select>
          </div>
          {!!p.size && <Button onClick={() => set({})}>Clear</Button>}
        </div>
        <details
          className="px-4 pb-3"
          open={
            !!get('clientId') ||
            !!get('member') ||
            !!get('service') ||
            !!get('from') ||
            !!get('to')
          }
        >
          <summary className="cursor-pointer text-sm font-medium text-accent">
            Filters
          </summary>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
            {!editor &&
              filter(
                'clientId',
                'Client',
                data.clients.map((c) => c.id),
                data.clients.map((c) => c.name),
              )}
            {!editor &&
              filter(
                'member',
                'Editor',
                data.settings.team.map((m) => m.id),
                data.settings.team.map((m) => m.name),
              )}
            {filter('service', 'Service', list?.services || [])}
            {['from', 'to'].map((k) => (
              <Field key={k} label={k === 'from' ? 'Due from' : 'Due through'}>
                <DatePicker
                  value={get(k)}
                  onValueChange={(v) => change(k, v)}
                />
              </Field>
            ))}
          </div>
        </details>
        <table className="ed-table" aria-busy={loading}>
          <thead>
            <tr>
              {[
                'Job / client',
                'Deliverables',
                'Editors',
                'Progress',
                'Next due',
                'Stage',
              ].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!loading &&
              !error &&
              list?.items.map((j) => (
                <tr key={j.id}>
                  <td>
                    <Link
                      className="font-semibold hover:text-accent"
                      to={'/delivery/' + j.id}
                    >
                      {j.name}
                    </Link>
                    <small>
                      {j.ref} ·{' '}
                      {editor
                        ? 'Assigned'
                        : j.bookingId
                          ? 'Booking'
                          : 'Standalone'}
                    </small>
                    {j.client && j.client !== j.name && (
                      <small>{j.client}</small>
                    )}
                  </td>
                  <td>
                    {j.scope[0] || 'No outputs'}
                    {j.scope.length > 1 && (
                      <small>+ {j.scope.length - 1} more</small>
                    )}
                  </td>
                  <td>
                    {j.editors.join(', ') || '—'}
                    {j.unassigned && <small>Unassigned work</small>}
                  </td>
                  <td>
                    <div className="grid gap-1">
                      {j.progress.map((g) => (
                        <div key={g.unit}>
                          <Progress value={g.completed} total={g.quantity} />
                          {j.progress.length > 1 && <small>{g.unit}</small>}
                        </div>
                      ))}
                      {!j.progress.length && '—'}
                    </div>
                  </td>
                  <td className={j.overdue ? 'text-danger' : ''}>
                    {j.stage === 'Delivered' ? '—' : dates(j.due)}
                    {j.overdue && <small>Overdue</small>}
                  </td>
                  <td>
                    <Status s={j.stage} />
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
        {loading || error ? (
          <Loading error={error} reload={reload} />
        ) : (
          !list?.total && (
            <div className="p-7 text-center text-muted">
              No editing jobs in this view.
            </div>
          )
        )}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line p-3 text-sm text-muted">
          <span>
            {list?.total || 0} {list?.total === 1 ? 'job' : 'jobs'}
          </span>
          <div className="flex items-center gap-2">
            <Select
              aria-label="Rows per page"
              value={String(size)}
              onValueChange={(v) => change('size', v)}
            >
              {['10', '25', '50'].map((v) => (
                <Option key={v}>{v}</Option>
              ))}
            </Select>
            <Button
              disabled={page <= 1}
              onClick={() => change('page', String(page - 1))}
            >
              Previous
            </Button>
            {page}
            <Button
              disabled={page * size >= (list?.total || 0)}
              onClick={() => change('page', String(page + 1))}
            >
              Next
            </Button>
          </div>
        </footer>
      </section>
    </div>
  );
}

function Scope({
  o,
  prefix,
  advanced = false,
  repeat = false,
}: {
  o?: Output;
  prefix: string;
  advanced?: boolean;
  repeat?: boolean;
}) {
  const [service, choose] = useState(o?.service || services[0]);
  const album = /album/i.test(service),
    photo = /photo/i.test(service) && !album,
    film = !album && !photo && service !== 'Custom';
  const key = (k: string) => prefix + k;
  return (
    <div className="grid gap-3">
      <div className="ed-fields">
        <Field label="Editing service">
          <Select name={key('service')} value={service} onValueChange={choose}>
            {[...new Set([...services, service])].map((s) => (
              <Option key={s}>{s}</Option>
            ))}
          </Select>
        </Field>
        <Field label="Work quantity">
          <NumberInput
            name={key('quantity')}
            required
            min={1}
            max={1000000}
            defaultValue={o ? o.quantity || '' : 1}
          />
        </Field>
      </div>
      {service === 'Custom' && (
        <Field label="Custom service">
          <Input name={key('custom')} defaultValue={o?.name} required />
        </Field>
      )}
      <details open={advanced}>
        <summary className="cursor-pointer text-sm font-medium text-accent">
          Output details &amp; files
        </summary>
        <div className="ed-fields mt-3">
          {service !== 'Custom' && (
            <Field label="Deliverable name">
              <Input
                name={key('name')}
                defaultValue={o?.name}
                placeholder={service}
              />
            </Field>
          )}
          <Field label="Unit">
            <Input
              key={service}
              name={key('unit')}
              defaultValue={
                o && o.service === service
                  ? o.unit
                  : photo
                    ? 'photos'
                    : album
                      ? 'albums'
                      : film
                        ? 'videos'
                        : 'items'
              }
            />
          </Field>
          {film && (
            <Field label="Duration">
              <Input
                name={key('duration')}
                defaultValue={o?.duration || ''}
                placeholder="3–5 minutes"
              />
            </Field>
          )}
          {album && (
            <>
              <Field label="Album pages">
                <NumberInput
                  name={key('pages')}
                  min={1}
                  defaultValue={o?.pages || ''}
                />
              </Field>
              <Field label="Album size">
                <Input name={key('size')} defaultValue={o?.size || ''} />
              </Field>
            </>
          )}
          <Field label="Start date">
            <DatePicker
              name={key('start')}
              defaultValue={repeat ? '' : o?.start}
            />
          </Field>
          <Field label="Output deadline">
            <DatePicker name={key('due')} defaultValue={repeat ? '' : o?.due} />
          </Field>
          {(!o || repeat) && (
            <>
              <Field label="Source files">
                <Input type="url" placeholder="https://" name={key('source')} />
              </Field>
              <Field label="Reference link">
                <Input
                  type="url"
                  placeholder="https://"
                  name={key('reference')}
                />
              </Field>
            </>
          )}
          <div className="sm:col-span-2">
            <Field label="Editing instructions">
              <Textarea
                rows={2}
                name={key('instructions')}
                defaultValue={repeat ? '' : o?.instructions}
              />
            </Field>
          </div>
        </div>
      </details>
    </div>
  );
}

const titles = {
  details: 'Edit job',
  create: 'New Editing Job',
  add: 'Add deliverable',
  update: 'Edit deliverable',
  file: 'Add file link',
  assign: 'Assign editor',
  replace: 'Reassign work',
  release: 'Release work',
  submit: 'Submit work',
  accept: 'Accept work',
  return: 'Return for changes',
  review: 'Client review',
  revise: 'Request revision',
  approve: 'Record client approval',
  deliver: 'Record delivery',
  terms: 'Agreed price',
  state: 'Change job status',
  start: 'Start editing',
};
type Mode = keyof typeof titles;
type Context = { mode: Mode; o?: Output; a?: Task; b?: Batch };
function EditDialog({
  mode,
  o,
  a,
  b,
  job,
  client,
  close,
  done,
}: Context & {
  job?: Job;
  client?: string;
  close: () => void;
  done: (id: string) => void;
}) {
  const { data, refresh, role } = useStudio();
  const [busy, save] = useState(false),
    [error, fail] = useState('');
  const [who, setWho] = useState(
    client || job?.clientId || (!data.clients.length ? 'new' : ''),
  );
  const [member, pick] = useState(''),
    [due, setDue] = useState(a?.editing.due || o?.due || job?.due || '');
  const [lines, setLines] = useState<(Output | undefined)[]>(
    job && mode === 'create' && job.outputs.length ? job.outputs : [undefined],
  );
  const token = useRef({ body: '', key: '' });
  const assigning = ['assign', 'replace', 'revise'].includes(mode);
  const schedule = useQuery<Schedule>(
    assigning
      ? 'assignments/schedule?month=' + (due || businessDay()).slice(0, 7)
      : '',
  );
  const workload = useQuery<{ deadlines: string[]; total: number }>(
    member ? 'editing/workload/' + member : '',
  );
  const conflicts =
    schedule.data?.members
      .find((m) => m._id === member)
      ?.unavailable.some((t) => t.from <= due && t.to >= due) ||
    schedule.data?.items.some(
      (a) =>
        a.memberId === member &&
        a.intervals.some(
          (i) => i.report.slice(0, 10) <= due && i.end.slice(0, 10) >= due,
        ),
    );

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    const str = (k: string) => String(f.get(k) || '').trim() || undefined;
    const num = (k: string) => (str(k) ? Number(str(k)) : undefined);
    function spec(p: string) {
      const s = (k: string) => str(p + k);
      return {
        service: s('service'),
        name: s('custom') || s('name') || s('service'),
        unit: s('unit') || 'items',
        quantity: num(p + 'quantity'),
        due: s('due'),
        start: s('start'),
        duration: s('duration'),
        size: s('size'),
        pages: num(p + 'pages'),
        instructions: s('instructions'),
        source: s('source'),
        reference: s('reference'),
      };
    }
    const proof = {
      approver: str('approver'),
      approvedOn: str('approvedOn'),
      method: str('method'),
    };
    const base = {
      type: mode,
      id: job?._id,
      revision: job?.revision,
      output: o?.id,
      batch: b?.id,
      task: a?._id,
    };
    let operation: object = base;
    switch (mode) {
      case 'create':
        operation = {
          type: mode,
          repeat: job?._id,
          clientId: who === 'new' ? undefined : who,
          client: str('client'),
          phone: str('phone'),
          name: str('name'),
          amount: num('amount'),
          due: str('due'),
          brief: str('brief'),
          external: str('external'),
          priority: str('priority'),
          outputs: lines.map((_, i) => spec(i + '.')),
        };
        break;
      case 'details':
        operation = {
          ...base,
          name: str('name'),
          due: str('due'),
          priority: str('priority'),
          brief: str('brief') || '',
          external: str('external') || '',
        };
        break;
      case 'add':
      case 'update':
        operation = { ...base, spec: spec('o.'), selected: num('selected') };
        break;
      case 'assign':
      case 'replace':
      case 'revise':
        operation = {
          ...base,
          member,
          due,
          quantity: num('quantity'),
          reason: str('reason'),
          charge: num('charge'),
          agreement: num('charge') !== undefined ? str('agreement') : undefined,
        };
        break;
      case 'start':
        break;
      case 'submit':
        operation = {
          ...base,
          quantity: num('quantity'),
          preview: str('preview'),
          notes: str('notes'),
        };
        break;
      case 'accept':
        operation = { ...base, quantity: num('quantity') };
        break;
      case 'return':
      case 'release':
      case 'state':
      case 'review':
        operation = {
          ...base,
          reason: str('reason'),
          state: str('state'),
          preview: str('preview'),
        };
        break;
      case 'terms':
        operation = { ...base, amount: num('amount') };
        break;
      case 'approve':
        operation = { ...base, ...proof };
        break;
      case 'deliver':
        operation = {
          ...base,
          recipient: str('recipient'),
          delivered: str('delivered'),
          offline: str('offline'),
          final: str('final'),
          approval: b?.approval ? undefined : proof,
        };
        break;
      case 'file':
        operation = {
          ...base,
          kind: str('kind'),
          url: str('url'),
          label: str('label'),
          received: str('received'),
          expiry: str('expiry'),
        };
        break;
    }
    const body = JSON.stringify(operation);
    if (token.current.body !== body)
      token.current = { body, key: crypto.randomUUID() };
    save(true);
    fail('');
    try {
      const result = await studioRequest<{ id: string }>('editing', {
        requestId: token.current.key,
        operation,
      });
      refresh();
      done(result.id);
    } catch (err) {
      fail(err instanceof Error ? err.message : 'Save failed. Retry.');
      save(false);
    }
  }
  return (
    <Dialog
      title={mode === 'create' && job ? 'Repeat editing job' : titles[mode]}
      onClose={close}
      busy={busy}
      size={mode === 'create' ? 'wide' : 'default'}
    >
      <form
        className="grid min-w-0 gap-3 [overflow-wrap:anywhere]"
        onSubmit={submit}
      >
        {o && (
          <div className="rounded-md bg-surface-muted p-3">
            <strong>{o.name}</strong> ·{' '}
            {b
              ? b.quantity + ' ' + o.unit + ' · Version ' + b.version
              : a
                ? a.memberName + ' · ' + a.editing.quantity + ' ' + o.unit
                : o.free + ' ' + o.unit + ' unassigned'}
          </div>
        )}
        {mode === 'create' && (
          <>
            <div className="ed-fields">
              <Field label="Client or external studio">
                <Combobox value={who} required onValueChange={setWho}>
                  <Option value="">Select client</Option>
                  <Option value="new">+ Create new client</Option>
                  {data.clients.map((c) => (
                    <Option key={c.id} value={c.id}>
                      {c.name}
                    </Option>
                  ))}
                </Combobox>
              </Field>
              <Field label="Job name">
                <Input
                  required
                  name="name"
                  defaultValue={job?.name}
                  maxLength={160}
                />
              </Field>
              {who === 'new' && (
                <>
                  <Field label="Client or studio name">
                    <Input name="client" required />
                  </Field>
                  <Field label="Phone">
                    <Input name="phone" maxLength={40} />
                  </Field>
                </>
              )}
            </div>
            {lines.map((line, i) => (
              <fieldset
                key={i}
                className="min-w-0 rounded-md border border-line p-3"
              >
                <legend className="px-1 text-xs font-medium text-muted">
                  Deliverable {i + 1}
                </legend>
                <Scope prefix={i + '.'} o={line} repeat={!!job} />
              </fieldset>
            ))}
            <div className="actions">
              <Button
                type="button"
                onClick={() => setLines([...lines, undefined])}
              >
                Add deliverable
              </Button>
              {lines.length > 1 && (
                <Button
                  type="button"
                  onClick={() => setLines(lines.slice(0, -1))}
                >
                  Remove last
                </Button>
              )}
            </div>
            <div className="ed-fields">
              <Field label="Agreed client amount (₹)">
                <NumberInput
                  decimals={2}
                  name="amount"
                  placeholder="Price pending"
                />
              </Field>
              <Field label="Delivery deadline">
                <DatePicker name="due" />
              </Field>
            </div>
            <details>
              <summary className="cursor-pointer text-sm text-accent">
                Advanced details
              </summary>
              <div className="ed-fields my-3">
                <Field label="Priority">
                  <Select name="priority" defaultValue="Normal">
                    <Option>Normal</Option>
                    <Option>High</Option>
                  </Select>
                </Field>
                <Field label="External reference">
                  <Input name="external" />
                </Field>
              </div>
              <Field label="Internal brief">
                <Textarea name="brief" rows={2} />
              </Field>
            </details>
            {job && (
              <label className="flex items-center gap-2">
                <Checkbox required />I confirmed this client and the new scope.
                Pricing, dates and history start fresh.
              </label>
            )}
          </>
        )}
        {(mode === 'add' || mode === 'update') && (
          <Scope o={o} prefix="o." advanced />
        )}
        {mode === 'details' && job && (
          <>
            <Field label="Job name">
              <Input name="name" defaultValue={job.name} required />
            </Field>
            <Field label="Delivery deadline">
              <DatePicker name="due" defaultValue={job.due} />
            </Field>
            <Field label="Priority">
              <Select name="priority" defaultValue={job.priority}>
                <Option>Normal</Option>
                <Option>High</Option>
              </Select>
            </Field>
            <Field label="External reference">
              <Input name="external" defaultValue={job.external} />
            </Field>
            <Field label="Internal brief">
              <Textarea name="brief" defaultValue={job.brief} />
            </Field>
          </>
        )}
        {mode === 'update' &&
          o?.legacy &&
          (/album|photo/i.test(o.name + ' ' + o.service) ||
            o.legacy.selected > 0) && (
            <Field label="Selected photos">
              <NumberInput
                name="selected"
                defaultValue={o.selected ?? o.legacy.selected}
              />
            </Field>
          )}
        {mode === 'terms' && (
          <Field label="Agreed client amount (₹)">
            <NumberInput
              name="amount"
              required
              decimals={2}
              defaultValue={job?.amount ?? ''}
            />
          </Field>
        )}
        {mode === 'state' && (
          <Field label="Job status">
            <Select
              name="state"
              defaultValue={job?.state === 'Active' ? 'On hold' : 'Active'}
            >
              <Option>{job?.state === 'Active' ? 'On hold' : 'Active'}</Option>
              {!job?.bookingId && <Option>Cancelled</Option>}
            </Select>
          </Field>
        )}
        {mode === 'file' && (
          <>
            <Field label="File type">
              <Select name="kind" defaultValue="Source">
                {['Source', 'Reference', 'Preview', 'Final'].map((v) => (
                  <Option key={v}>{v}</Option>
                ))}
              </Select>
            </Field>
            <Field label="Label">
              <Input name="label" required />
            </Field>
            <Field label="HTTPS link">
              <Input name="url" type="url" required />
            </Field>
            <div className="ed-fields">
              <Field label="Received">
                <DatePicker
                  name="received"
                  defaultValue={businessDay()}
                  required
                />
              </Field>
              <Field label="Expires">
                <DatePicker name="expiry" />
              </Field>
            </div>
          </>
        )}
        {assigning && (
          <>
            <Field label="Editor">
              <Combobox required value={member} onValueChange={pick}>
                <Option value="">Select member</Option>
                {data.settings.team
                  .filter((m) => !m.inactive && m.id !== a?.memberId)
                  .map((m) => (
                    <Option value={m.id} key={m.id}>
                      {schedule.data?.members.find((p) => p._id === m.id)
                        ?.name || m.name}
                    </Option>
                  ))}
              </Combobox>
            </Field>
            <Field label="Assignment deadline">
              <DatePicker required value={due} onValueChange={setDue} />
            </Field>
            {member && (
              <div className="text-sm text-muted">
                {workload.loading
                  ? 'Checking workload…'
                  : workload.error ||
                    schedule.error || (
                      <>
                        {workload.data?.total} open assignments{' '}
                        {workload.data?.deadlines.includes(due) &&
                          '· Another deadline falls on this date.'}
                        {conflicts && (
                          <p className="text-accent">
                            Time off or a shoot falls on this deadline. Editing
                            dates are flexible.
                          </p>
                        )}
                      </>
                    )}
              </div>
            )}
            {mode === 'revise' && (
              <div className="ed-fields">
                <Field label="Revision charge (₹)">
                  <NumberInput
                    name="charge"
                    decimals={2}
                    placeholder="Optional"
                  />
                </Field>
                <Field label="Commercial status">
                  <Select defaultValue="Proposed" name="agreement">
                    <Option>Proposed</Option>
                    <Option>Agreed</Option>
                  </Select>
                </Field>
              </div>
            )}
          </>
        )}
        {['assign', 'accept', 'submit'].includes(mode) && (
          <Field label="Quantity">
            <NumberInput
              name="quantity"
              min={1}
              required
              defaultValue={
                mode === 'assign'
                  ? o?.free
                  : mode === 'accept'
                    ? a?.editing.submitted
                    : a && a.editing.quantity - a.editing.accepted
              }
            />
          </Field>
        )}
        {mode === 'start' && <p>Start work on this allocation?</p>}
        {(mode === 'submit' || mode === 'review') && (
          <Field label="Preview link">
            <Input name="preview" type="url" placeholder="https://" />
          </Field>
        )}
        {mode === 'submit' && (
          <Field label="Submission notes">
            <Textarea name="notes" rows={2} />
          </Field>
        )}
        {['replace', 'release', 'return', 'revise', 'review', 'state'].includes(
          mode,
        ) && (
          <Field
            label={
              mode === 'revise'
                ? 'Revision instructions'
                : mode === 'review'
                  ? 'Review feedback or sharing details'
                  : 'Reason'
            }
          >
            <Textarea required rows={3} name="reason" />
          </Field>
        )}
        {(mode === 'approve' || (mode === 'deliver' && !b?.approval)) && (
          <>
            <h3>Client approval</h3>
            <Field label="Approved by">
              <Input name="approver" required />
            </Field>
            <div className="ed-fields">
              <Field label="Approval date">
                <DatePicker
                  name="approvedOn"
                  defaultValue={businessDay()}
                  required
                />
              </Field>
              <Field label="Method">
                <Input
                  name="method"
                  placeholder="WhatsApp, call, email…"
                  required
                />
              </Field>
            </div>
          </>
        )}
        {mode === 'deliver' && (
          <>
            <div className="ed-fields">
              <Field label="Recipient">
                <Input name="recipient" defaultValue={job?.client} required />
              </Field>
              <Field label="Delivery date">
                <DatePicker
                  name="delivered"
                  defaultValue={businessDay()}
                  required
                />
              </Field>
            </div>
            <Field label="Final HTTPS link">
              <Input
                type="url"
                name="final"
                defaultValue={
                  o?.files
                    .slice()
                    .reverse()
                    .find((f) => f.kind === 'Final')?.url
                }
              />
            </Field>
            <Field label="Or document offline handoff">
              <Input name="offline" />
            </Field>
          </>
        )}
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <DialogActions>
          <Button
            disabled={
              busy || (role === 'editor' && !['submit', 'start'].includes(mode))
            }
            className="btn primary"
          >
            {busy
              ? 'Saving…'
              : mode === 'create'
                ? 'Create job'
                : mode === 'state' ||
                    mode === 'update' ||
                    mode === 'terms' ||
                    mode === 'details'
                  ? 'Save changes'
                  : titles[mode]}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function FileLink({
  url,
  label,
  share = false,
}: {
  url: string;
  label: string;
  share?: boolean;
}) {
  const [copied, set] = useState(''),
    [message, edit] = useState(label + '\n' + url);
  return (
    <div className="my-2 flex flex-wrap items-center gap-2">
      <a
        className="font-medium text-accent underline"
        href={url}
        target="_blank"
        rel="noreferrer"
      >
        {label} ↗
      </a>
      <Button
        onClick={() =>
          navigator.clipboard.writeText(url).then(
            () => set('Copied'),
            () => set('Copy unavailable'),
          )
        }
      >
        {copied || 'Copy link'}
      </Button>
      {share && (
        <details>
          <summary className="cursor-pointer text-accent">
            Share via WhatsApp
          </summary>
          <Field label="Review link and choose the recipient in WhatsApp">
            <Textarea
              rows={3}
              value={message}
              onChange={(e) => edit(e.target.value)}
            />
          </Field>
          <a
            className="btn mt-2"
            target="_blank"
            rel="noreferrer"
            href={'https://wa.me/?text=' + encodeURIComponent(message)}
          >
            Open WhatsApp ↗
          </a>
        </details>
      )}
    </div>
  );
}
export function EditingDetail() {
  const { id } = useParams(),
    nav = useNavigate(),
    { role, data } = useStudio();
  const { data: j, error, reload, loading } = useQuery<Job>('editing/' + id);
  const [params, set] = useSearchParams();
  const [modal, open] = useState<Context>();
  const editor = role === 'editor';
  const tab = params.get('tab') || tabs[0];
  if (!j || j._id !== id || error)
    return <Loading error={error} reload={reload} />;
  const agreement = data.bookings.find(
    (b) => b.id === j.bookingId && b.acceptedOn,
  );
  const active =
    j.state === 'Active' &&
    (!j.bookingId ||
      data.bookings.find((b) => b.id === j.bookingId)?.status === 'Confirmed');
  const action = (
    mode: Mode,
    o?: Output,
    a?: Task,
    b?: Batch,
    primary = false,
  ) => (
    <Button
      disabled={loading}
      className={primary ? 'btn primary' : 'btn'}
      onClick={() => open({ mode, o, a, b })}
    >
      {titles[mode]}
    </Button>
  );
  const go = (tab: string) => set({ tab });
  const history = (batch?: string) =>
    [...j.history]
      .reverse()
      .filter((h) => !batch || h.batch === batch)
      .map((h, i) => (
        <div className="grid gap-1 border-l-2 border-line pl-3 text-sm" key={i}>
          <strong>{h.message}</strong>
          {h.charge != null && (
            <span>
              {h.agreement} · {money(h.charge)} · Unposted
            </span>
          )}
          {h.details?.preview && (
            <FileLink url={h.details.preview} label="Earlier preview" />
          )}
          <small className="text-muted">
            {h.version ? 'Version ' + h.version + ' · ' : ''}
            {h.actor} ·{' '}
            {new Date(h.at).toLocaleString('en-IN', {
              timeZone: 'Asia/Kolkata',
            })}{' '}
            IST
          </small>
        </div>
      ));
  return (
    <div className="ed stack">
      {modal && (
        <EditDialog
          {...modal}
          job={j}
          close={() => open(undefined)}
          done={(key) => {
            open(undefined);
            if (key !== id) nav('/delivery/' + key);
            else reload();
          }}
        />
      )}
      <Link className="text-accent" to="/delivery">
        ← Editing &amp; Delivery
      </Link>
      {agreement && (
        <BookingOperations
          quoteId={agreement.estimateId}
          version={agreement.version}
          editing
          changed={reload}
        />
      )}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-muted">
            {j.ref} ·{' '}
            {editor
              ? 'Assigned work'
              : j.bookingId
                ? 'Booking-based'
                : 'Standalone'}{' '}
            <Status s={j.stage} />
          </div>
          <h1>{j.name}</h1>
        </div>
        {!editor && (
          <div className="actions">
            <Button onClick={() => open({ mode: 'create' })}>
              Duplicate scope
            </Button>
            {j.stage !== 'Delivered' &&
              j.state !== 'Cancelled' &&
              action('state')}
            {!agreement &&
              active &&
              action('add', undefined, undefined, undefined, true)}
          </div>
        )}
      </header>
      <div className="ed-tabs">
        {tabs
          .filter(
            (_, i) =>
              (!editor || i < 4) &&
              (!j.bookingId || i !== 7) &&
              (i !== 8 || role === 'owner'),
          )
          .map((t) => (
            <button key={t} aria-pressed={tab === t} onClick={() => go(t)}>
              {t}
            </button>
          ))}
      </div>
      {tab === tabs[0] && (
        <div className="grid items-start gap-3 lg:grid-cols-[1.6fr_1fr]">
          <Panel title="Production progress">
            {j.outputs.length ? (
              j.outputs.map((o) => (
                <button
                  key={o.id}
                  className="ed-line text-left hover:text-accent"
                  onClick={() => go(tabs[1])}
                >
                  <div>
                    <strong>{o.name}</strong>
                    <p className="text-sm text-muted">
                      {o.service} · {dates(o.due || j.due)}
                    </p>
                  </div>
                  <Progress value={o.completed} total={o.quantity} />
                  <Status s={o.stage} />
                </button>
              ))
            ) : (
              <p>Add the first deliverable to begin.</p>
            )}
            <div className="actions">
              <Button onClick={() => go(tabs[2])}>
                Assignments ({j.tasks.filter(live).length}) →
              </Button>
              {!editor && (
                <Button onClick={() => go(tabs[4])}>Review batches →</Button>
              )}
            </div>
          </Panel>
          <Panel
            title="Job details"
            action={!editor && active && action('details')}
          >
            {!editor && (
              <Link
                className="font-medium text-accent"
                to={'/clients/' + j.clientId}
              >
                {j.client} ↗
              </Link>
            )}
            <p className={j.overdue ? 'text-danger' : ''}>
              Next due · {dates(j.nextDue)} {j.overdue && '· Overdue'}
            </p>
            <p className="text-muted">
              {j.priority} priority · Received {dates(j.created)}
            </p>
            {j.external && <p>Reference · {j.external}</p>}
            {j.brief && <p className="whitespace-pre-wrap">{j.brief}</p>}
            {!editor &&
              (j.bookingId ? (
                <Link className="text-accent" to={'/bookings/' + j.bookingId}>
                  Included in booking · View contract ↗
                </Link>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                  <strong>
                    {j.amount == null ? 'Price pending' : money(j.amount)}
                  </strong>
                  <Button onClick={() => go('Billing')}>
                    Billing &amp; payments
                  </Button>
                </div>
              ))}
          </Panel>
        </div>
      )}
      {tab === tabs[6] && !editor && (
        <Panel title="Activity History">
          {history()}
          {!j.history.length && (
            <p>
              No editing changes recorded. Original history stays on the
              booking.
            </p>
          )}
        </Panel>
      )}
      {tab === 'Team costs' && role === 'owner' && (
        <TeamPayments project={j._id}>
          <ProjectProfit id={j.bookingId || j._id} />
        </TeamPayments>
      )}
      {tab !== 'Team costs' &&
        tab !== 'Billing' &&
        tab !== tabs[0] &&
        tab !== tabs[6] &&
        !j.outputs.length && <p className="panel">No deliverables yet.</p>}
      {tab === 'Billing' && !editor && !j.bookingId && <Billing job={j._id} />}
      {tab !== 'Team costs' &&
        tab !== 'Billing' &&
        tab !== tabs[0] &&
        tab !== tabs[6] &&
        j.outputs.map((o) => {
          const tasks = j.tasks.filter((a) => a.scope.eventId === o.id);
          const can = active && o.stage !== 'Delivered';
          return (
            <Panel key={o.id} title={o.name} action={<Status s={o.stage} />}>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                <span>{o.service}</span>
                <span>
                  {o.quantity
                    ? o.completed +
                      ' / ' +
                      o.quantity +
                      ' ' +
                      o.unit +
                      ' accepted · ' +
                      (o.quantity - o.completed) +
                      ' remaining'
                    : 'Confirm quantity before assigning'}
                </span>
                {!editor && <span>{o.delivered} delivered</span>}
                <span>
                  {o.start ? dateLabel(o.start) + ' → ' : ''}
                  {dates(o.due || j.due)}
                </span>
              </div>
              {(tab === tabs[1] || tab === tabs[2]) && (
                <>
                  {o.instructions && (
                    <p className="whitespace-pre-wrap">{o.instructions}</p>
                  )}
                  {[o.duration, o.size, o.pages && o.pages + ' pages']
                    .filter(Boolean)
                    .join(' · ')}
                  {o.legacy && (
                    <p className="text-sm text-muted">
                      Original booking · {o.legacy.stage} ·{' '}
                      {o.selected ?? o.legacy.selected} selections{' '}
                      {o.legacy.owner &&
                        '· ' + o.legacy.owner + ' (historical name only)'}
                    </p>
                  )}
                  {!editor && can && (
                    <div className="actions">
                      {!agreement &&
                        !o.batches.length &&
                        (tab === tabs[1] || !o.quantity) &&
                        action('update', o)}
                      {!!o.free && (
                        <>
                          {action('assign', o, undefined, undefined, true)}
                          <span className="text-muted">
                            {o.free} unassigned
                          </span>
                        </>
                      )}
                    </div>
                  )}
                  {tab === tabs[1] && (
                    <div className="actions">
                      <Button onClick={() => go(tabs[2])}>
                        {tasks.length} assignments →
                      </Button>
                      <Button onClick={() => go(tabs[3])}>
                        Files ({o.files.length}) →
                      </Button>
                    </div>
                  )}
                  {tab === tabs[2] &&
                    tasks.map((a) => (
                      <div
                        key={a._id}
                        className="grid gap-2 border-t border-line pt-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <strong>
                              {editor ? (
                                'My work'
                              ) : (
                                <Link
                                  className="text-accent"
                                  to={'/team-members/' + a.memberId}
                                >
                                  {a.memberName} ↗
                                </Link>
                              )}{' '}
                              · {a.editing.batch ? 'Revision' : 'Editing'} ·{' '}
                              {a.editing.accepted} / {a.editing.quantity}{' '}
                              accepted · {a.editing.submitted} pending review
                            </strong>
                            <p className="text-sm text-muted">
                              Due {dates(a.editing.due)}
                            </p>
                          </div>
                          <Status s={a.status} />
                        </div>
                        {a.responsibilities &&
                          a.responsibilities !== o.instructions && (
                            <p>{a.responsibilities}</p>
                          )}
                        {a.editing.preview && (
                          <FileLink
                            url={a.editing.preview}
                            label="Submission"
                          />
                        )}
                        {can && live(a) && (
                          <div className="actions">
                            {a.status === 'Confirmed' && action('start', o, a)}
                            {a.status === 'Submitted' ? (
                              !editor && (
                                <>
                                  {action('accept', o, a, undefined, true)}
                                  {action('return', o, a)}
                                </>
                              )
                            ) : (
                              <>
                                {action('submit', o, a, undefined, true)}
                                {!editor && (
                                  <>
                                    {action('replace', o, a)}
                                    {!a.editing.batch &&
                                      action('release', o, a)}
                                  </>
                                )}
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                </>
              )}
              {tab === tabs[3] && (
                <>
                  {!editor && can && <div>{action('file', o)}</div>}
                  {!o.files.length && (
                    <p className="text-muted">No files shared yet.</p>
                  )}
                  {o.files.map((f, i) => (
                    <div key={i} className="border-t border-line pt-2">
                      <small className="text-muted">
                        {f.kind} · Received {dates(f.received)}{' '}
                        {f.expiry && ' · Expires ' + dates(f.expiry)}
                      </small>
                      <FileLink
                        url={f.url}
                        label={f.label}
                        share={!editor && ['Preview', 'Final'].includes(f.kind)}
                      />
                    </div>
                  ))}
                </>
              )}
              {!editor && (tab === tabs[4] || tab === tabs[5]) && (
                <>
                  {!o.batches.length && (
                    <p className="text-muted">
                      {o.stage === 'Delivered'
                        ? 'Previously delivered through the booking.'
                        : 'Accept submitted quantities in Assignments to create a batch.'}
                    </p>
                  )}
                  {o.batches.map((b, i) => (
                    <div
                      className="grid gap-2 border-t border-line pt-3"
                      key={b.id}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong>
                          Batch {i + 1} · {b.quantity} {o.unit} · Version{' '}
                          {b.version}
                        </strong>
                        <Status s={b.stage} />
                      </div>
                      {b.preview && (
                        <FileLink url={b.preview} label="Preview" share />
                      )}
                      {b.approval && (
                        <p>
                          Approved by {b.approval.approver} ·{' '}
                          {dates(b.approval.approvedOn)} · {b.approval.method}
                        </p>
                      )}
                      {b.delivery && (
                        <div>
                          Delivered to {b.delivery.recipient} ·{' '}
                          {dates(b.delivery.delivered)}
                          {b.delivery.offline && ' · ' + b.delivery.offline}
                          {b.delivery.final && (
                            <FileLink
                              url={b.delivery.final}
                              label="Final delivery"
                              share
                            />
                          )}
                        </div>
                      )}
                      {can &&
                        !b.delivery &&
                        b.stage !== 'Revision required' && (
                          <div className="actions">
                            {tab === tabs[4] ? (
                              <>
                                {!b.approval && (
                                  <>
                                    {action('review', o, undefined, b)}
                                    {action('approve', o, undefined, b, true)}
                                  </>
                                )}
                                {action('revise', o, undefined, b)}
                              </>
                            ) : (
                              action('deliver', o, undefined, b, true)
                            )}
                          </div>
                        )}
                      {tab === tabs[4] && (
                        <details>
                          <summary className="cursor-pointer text-accent">
                            Review history
                          </summary>
                          <div className="mt-2 grid gap-2">{history(b.id)}</div>
                        </details>
                      )}
                    </div>
                  ))}
                </>
              )}
            </Panel>
          );
        })}
    </div>
  );
}
