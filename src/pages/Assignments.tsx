import {
  FilterBar,
  choice,
  namedChoice,
  range,
  updateQuery,
} from '../components/FilterBar';
import { ProjectPicker, type Project } from '../components/ProjectPicker';
import { useAccount } from '../data/account';
import { Avatar } from '../components/ProfileMenu';
import TeamPayments from './TeamPayments';
import { hasEventTimes, scheduleLabel } from '../data/model';
import { Navigate, useLocation } from 'react-router-dom';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Link,
  useSearchParams,
  useNavigate,
  useParams,
} from 'react-router-dom';
import { studioRequest } from '../data/api';
import { useStudio } from '../data/store';
import { Staffing } from '../components/Staffing';
import { crewTotal } from '../data/crew';
import { businessDay, professions, useQuery } from '../data/directory';
import {
  assignmentSlotLabel,
  reportTime,
  slotLabel,
  isClosed,
  current,
  covers,
  type Assignment,
  type History,
  type Schedule,
} from '../data/work';
import { dateLabel } from '../data/model';
import { Field, Dialog, DialogActions, Panel } from '../components/ui';
import {
  Checkbox,
  Input,
  Button,
  Textarea,
} from '../components/controls/Fields';
import { Option, Select, Combobox } from '../components/controls';

import './assignments.css';

const states = [
  'Vacant',
  'Planned',
  'Confirmed',
  'In progress',
  'Submitted',
  'Completed',
  'Cancelled',
  'Replaced',
];
const views = [
  'All work',
  'Today',
  'Upcoming',
  'In progress',
  'Overdue',
  'Completed',
  'Unassigned',
];
function AssignmentMember({
  item,
}: {
  item: { memberId?: string; memberName?: string };
}) {
  const { session } = useAccount();
  if (!session.memberId || session.memberId !== item.memberId)
    return <>{item.memberName || 'Unassigned'}</>;
  return (
    <span className="inline-flex max-w-full items-center gap-2 align-middle">
      <Avatar small />
      <span className="min-w-0 [overflow-wrap:anywhere]">
        {session.name || item.memberName}
        {session.name &&
          item.memberName &&
          session.name !== item.memberName && (
            <small className="block font-normal text-muted">
              Roster · {item.memberName}
            </small>
          )}
      </span>
    </span>
  );
}

function Badge({ value }: { value: string }) {
  const style =
    value === 'Vacant'
      ? 'bg-selected text-selected-ink'
      : ['Completed', 'Confirmed'].includes(value)
        ? 'bg-success-surface text-success'
        : ['In progress', 'Submitted'].includes(value)
          ? 'bg-selected text-selected-ink'
          : 'bg-surface-muted text-muted';
  return (
    <span
      className={
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-1 text-xs font-medium ' +
        style
      }
    >
      <span className="size-1.5 rounded-full bg-current" />
      {value}
    </span>
  );
}
function Pending({ error, reload }: { error?: string; reload: () => void }) {
  return error ? (
    <div className="flex flex-wrap items-center gap-3 p-4" role="alert">
      {error}
      <Button onClick={reload}>Retry</Button>
    </div>
  ) : (
    <p className="p-4 text-muted" role="status">
      Loading assignments…
    </p>
  );
}
function useSave() {
  const [busy, saving] = useState(false),
    [error, fail] = useState('');
  const pending = useRef({ id: '', body: '' });
  const { refresh } = useStudio();
  async function save(operation: object, done: (id: string) => void) {
    if (busy) return;
    const body = JSON.stringify(operation);
    if (body !== pending.current.body)
      pending.current = { body, id: crypto.randomUUID() };
    saving(true);
    fail('');
    try {
      const { id } = await studioRequest<{ id: string }>('assignments', {
        requestId: pending.current.id,
        operation,
      });
      pending.current = { id: '', body: '' };
      refresh();
      done(id);
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Could not update assignment.');
    } finally {
      saving(false);
    }
  }
  return { busy, error, save };
}
function LoadProject({
  id,
  select,
}: {
  id: string;
  select: (p: Project) => void;
}) {
  const { data, error } = useQuery<{ selected?: Project }>(
    'operations/projects?active=1&id=' + encodeURIComponent(id),
  );
  useEffect(() => {
    if (data?.selected?.id === id) select(data.selected);
  }, [data, id, select]);
  return error ? <p role="alert">{error}</p> : null;
}
type Context = { projectId?: string; eventId?: string };
type Mode =
  'create' | 'assign' | 'replace' | 'cancel' | 'edit' | 'return' | 'confirm';
function Plan({
  item,
  scope,
  mode,
  close,
  done,
}: {
  item?: Assignment;
  scope?: Context;
  mode: Mode;
  close: () => void;
  done: (id: string) => void;
}) {
  const [selection, select] = useState<Project>();
  const { data } = useStudio();
  const [projectId, project] = useState(
    item?.scope.projectId || scope?.projectId || '',
  );
  const [eventId, event] = useState(
    item?.scope.eventId || scope?.eventId || '',
  );
  const [role, setRole] = useState(item?.role || '');
  const [memberId, member] = useState(
    mode === 'replace' ? '' : item?.memberId || '',
  );
  const [lead, setLead] = useState(String(item?.leadMinutes || 0));
  const existing = data.bookings.find((b) => b.id === projectId);
  const standalone = data.shoots.find((s) => s.id === projectId);
  const selected =
    mode === 'create'
      ? selection?.id === projectId
        ? selection
        : undefined
      : existing
        ? { kind: 'booking' as const, events: existing.events }
        : standalone
          ? { kind: 'shoot' as const, events: [standalone] }
          : selection;

  const events =
    selected?.events.filter((s) =>
      item ? covers(item, s.id) : !eventId || s.id === eventId,
    ) || [];
  const { data: schedule } = useQuery<Schedule>(
    'assignments/schedule?month=' +
      (events[0]?.date || businessDay()).slice(0, 7),
  );
  const candidate = schedule?.members.find((m) => m._id === memberId);
  const [accepted, accept] = useState<string[]>([]);
  const availability = useQuery<{ warning?: string; deadlines: string[] }>(
    memberId && selected && mode !== 'cancel' && mode !== 'return'
      ? 'assignments/availability?' +
          new URLSearchParams({
            memberId,
            role,
            lead,
            kind: selected.kind,
            projectId,
            ...(selected.kind === 'booking' && eventId && { eventId }),
            ...(item && { source: item._id }),
            ...{ accepted: accepted.join(',') },
          })
      : '',
  );
  const warning = availability.loading
    ? ''
    : availability.data?.warning || availability.error;

  const editing = mode === 'edit' || mode === 'create';
  const picking = ['assign', 'replace', 'create'].includes(mode);
  const { busy, error, save } = useSave();
  const title = {
    create: 'New assignment',
    assign: 'Fill vacancy',
    replace: 'Reassign work',
    cancel: 'Cancel assignment',
    edit: 'Edit plan',
    return: 'Return for changes',
    confirm: 'Confirm assignment',
  }[mode];
  const options = [
    ...new Set([
      ...professions,
      ...(schedule?.members.flatMap((m) => [...m.roles, ...(m.skills || [])]) ||
        []),
      ...(item ? [item.role] : []),
    ]),
  ];
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const value = (k: string) => String(f.get(k) || '').trim();
    const change = { id: item?._id, revision: item?.revision };
    const brief = {
      role: item?.crewSource
        ? item.role
        : role === 'custom'
          ? value('custom')
          : role,
      leadMinutes: Number(lead),
      responsibilities: value('responsibilities'),
      notes: value('notes'),
    };
    const reason = value('reason') || undefined;
    if (mode === 'create' && selected)
      void save(
        {
          type: mode,
          ...brief,
          memberId: memberId || undefined,
          scope: {
            projectId,
            kind: selected.kind,
            eventId: (selected.kind === 'booking' && eventId) || undefined,
          },
        },
        done,
      );
    else if (mode === 'edit')
      void save({ type: mode, ...change, ...brief }, done);
    else if (mode === 'confirm' || mode === 'return')
      void save(
        {
          type: 'advance',
          ...change,
          status: mode === 'confirm' ? 'Confirmed' : 'In progress',
          compatible: f.has('compatible'),
          reason,
        },
        done,
      );
    else
      void save(
        {
          type: mode,
          ...change,
          memberId: picking ? memberId : undefined,
          reason,
          ...(mode === 'replace' && {
            accepted,
            compatible: f.has('compatible'),
          }),
        },
        done,
      );
  }
  return (
    <Dialog title={title} onClose={close} busy={busy} size="default">
      <form onSubmit={submit} className="grid gap-3 [overflow-wrap:anywhere]">
        {mode === 'create' ? (
          <>
            <Field label="Booking or standalone shoot">
              <ProjectPicker
                value={projectId}
                active
                onSelect={select}
                onValueChange={(v) => {
                  project(v);
                  event('');
                }}
              />
            </Field>
            {selected?.kind === 'booking' && (
              <Field label="Coverage">
                <Select value={eventId} onValueChange={event}>
                  <Option value="">Whole booking</Option>
                  {selected.events.map((s) => (
                    <Option key={s.id} value={s.id}>
                      {s.name + ' · ' + dateLabel(s.date)}
                    </Option>
                  ))}
                </Select>
              </Field>
            )}
          </>
        ) : (
          <p className="font-semibold">
            {item?.project} · {item?.role} · {item?.memberName || 'Unassigned'}
          </p>
        )}
        {events.length > 0 && (
          <div className="grid max-h-40 gap-2 overflow-auto rounded-md bg-surface-muted p-3 text-sm">
            {events.map((s) => (
              <div key={s.id}>
                <strong>{s.name}</strong> · {scheduleLabel(s)}
                {hasEventTimes(s) && ' IST'}
                <p className="text-xs text-muted">{s.venue || 'Venue TBC'}</p>
              </div>
            ))}
          </div>
        )}
        {mode !== 'create' && !existing && !standalone && projectId && (
          <LoadProject id={projectId} select={select} />
        )}
        {editing && item?.crewSource && <p>Role from estimate · {item.role}</p>}
        {editing && !item?.crewSource && (
          <>
            <Field label="Professional role">
              <Select required value={role} onValueChange={setRole}>
                <Option value="">Choose role</Option>
                {options.map((r) => (
                  <Option key={r} value={r}>
                    {r}
                  </Option>
                ))}
                <Option value="custom">Other role…</Option>
              </Select>
            </Field>
            {role === 'custom' && (
              <Field label="Custom role">
                <Input required name="custom" maxLength={64} />
              </Field>
            )}
          </>
        )}
        {picking && (
          <Field label="Team member">
            <Combobox
              value={memberId}
              required={mode !== 'create'}
              onValueChange={member}
            >
              <Option value="">
                {mode === 'create' ? 'Leave unassigned' : 'Choose member'}
              </Option>
              {data.settings.team
                .filter((m) => !m.inactive && m.id !== item?.memberId)
                .map((m) => {
                  const profile = schedule?.members.find((x) => x._id === m.id);
                  return (
                    <Option key={m.id} value={m.id}>
                      {profile && profile.name !== m.name
                        ? profile.name + ' · ' + m.name
                        : m.name}
                    </Option>
                  );
                })}
            </Combobox>
          </Field>
        )}
        {candidate && (
          <p className="text-xs text-muted">
            {[
              ...new Set([...candidate.roles, ...(candidate.skills || [])]),
            ].join(' · ')}
          </p>
        )}
        {mode === 'replace' &&
          item?.status === 'Submitted' &&
          item.intervals.length > 1 && (
            <fieldset className="grid gap-2">
              <legend>Accept completed functions for {item.memberName}</legend>
              {item.intervals.map((i) => (
                <label className="flex items-center gap-2" key={i.eventId}>
                  <Checkbox
                    checked={accepted.includes(i.eventId)}
                    onChange={(e) =>
                      accept(
                        e.target.checked
                          ? [...accepted, i.eventId]
                          : accepted.filter((id) => id !== i.eventId),
                      )
                    }
                  />
                  {i.name} · {slotLabel(i)}
                </label>
              ))}
              <p className="text-xs text-muted">
                Only unchecked functions move to the new member.
              </p>
            </fieldset>
          )}
        {warning && warning !== error && (
          <p className="text-accent" role="status">
            {warning}
          </p>
        )}
        {!availability.loading &&
          availability.data?.deadlines.map((d, i) => (
            <p key={i} className="text-accent">
              Editing deadline · {d} (flexible)
            </p>
          ))}
        {editing && (
          <>
            <Field
              label="Report early (minutes)"
              description="Applies to each covered function. Times follow the shoot schedule."
            >
              <Input
                type="number"
                min="0"
                max="1440"
                required
                value={lead}
                onChange={(e) => setLead(e.target.value)}
              />
            </Field>
            <Field label="Responsibilities">
              <Input
                name="responsibilities"
                maxLength={500}
                defaultValue={item?.responsibilities}
              />
            </Field>
            <Field label="Notes">
              <Textarea
                rows={2}
                maxLength={1000}
                name="notes"
                defaultValue={item?.notes}
              />
            </Field>
          </>
        )}
        {['cancel', 'replace', 'return'].includes(mode) && (
          <Field label="Reason">
            <Input name="reason" required maxLength={300} />
          </Field>
        )}
        {mode === 'confirm' && (
          <p>
            Confirm this reservation including reporting time. Other functions
            and time off cannot overlap.
          </p>
        )}
        {(mode === 'confirm' || mode === 'replace') &&
          (error || warning || '').includes('compatible roles') && (
            <label className="flex items-center gap-2">
              <Checkbox name="compatible" required />I confirm these roles are
              compatible at this function.
            </label>
          )}
        {mode === 'create' && (
          <p className="text-xs text-muted">
            {memberId
              ? 'Save as a plan, then confirm to reserve time.'
              : 'A vacancy records staffing needs without reserving a person.'}
          </p>
        )}
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <DialogActions>
          <Button
            className="btn primary"
            disabled={busy || (mode === 'create' && !selected)}
          >
            {busy
              ? 'Saving…'
              : mode === 'create'
                ? memberId
                  ? 'Save plan'
                  : 'Create vacancy'
                : mode === 'edit'
                  ? 'Save changes'
                  : title}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export function Crew({
  scope,
  allow = true,
  changed,
}: {
  scope: Context;
  allow?: boolean;
  changed?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const { data: studio } = useStudio();
  const path = new URLSearchParams();
  if (scope.projectId) path.set('projectId', scope.projectId);
  if (scope.eventId) path.set('eventId', scope.eventId);
  const { data, error, loading, reload } = useQuery<{ items: Assignment[] }>(
    'assignments/project/' + scope.projectId,
  );
  const [last, created] = useState('');
  const rows =
    data?.items
      .filter(current)
      .filter((a) => !scope.eventId || covers(a, scope.eventId)) || [];
  const slots = (a: Assignment) =>
    a.intervals.filter((i) => !scope.eventId || scope.eventId === i.eventId);
  return (
    <Panel
      title="Work Assignments"
      action={
        allow && (
          <Button className="btn primary" onClick={() => setOpen(true)}>
            Add crew
          </Button>
        )
      }
    >
      {open && (
        <Plan
          mode="create"
          scope={scope}
          close={() => setOpen(false)}
          done={(id) => {
            created(id);
            setOpen(false);
            reload();
            changed?.();
          }}
        />
      )}
      {last && (
        <Link className="text-accent underline" to={'/assignments/' + last}>
          Open saved assignment
        </Link>
      )}
      {loading || error ? (
        <Pending error={error} reload={reload} />
      ) : rows.length ? (
        rows.map((a) => (
          <Link
            key={a._id}
            className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-2 hover:text-accent"
            to={'/assignments/' + a._id}
          >
            <div>
              <strong>
                <AssignmentMember item={a} />
              </strong>{' '}
              · {a.role}
              <p className="text-xs text-muted">
                {!scope.eventId &&
                  a.scope.kind === 'booking' &&
                  !a.scope.eventId &&
                  !a.previousId &&
                  'Whole booking · '}
                {slots(a)
                  .map(
                    (i) =>
                      i.name +
                      ' · ' +
                      assignmentSlotLabel(studio, a, i) +
                      (i.allDay ? '' : ' · Report ' + reportTime(i)),
                  )
                  .join(' / ')}
              </p>
            </div>
            <Badge value={a.status} />
          </Link>
        ))
      ) : (
        <p className="text-muted">No current staffing requirements.</p>
      )}
      <Link
        className="text-sm text-accent underline"
        to={'/assignments?' + path}
      >
        All assignments and history (
        {data?.items.filter((a) => !scope.eventId || covers(a, scope.eventId))
          .length || 0}
        )
      </Link>
    </Panel>
  );
}

export function AssignmentDetails() {
  const { data: studio } = useStudio();
  const { state } = useLocation();
  const { id } = useParams(),
    nav = useNavigate();
  const {
    data: a,
    error,
    reload,
  } = useQuery<Assignment & { history: History[] }>('assignments/' + id);
  const [mode, show] = useState<Mode>();
  const { error: failure, busy, save } = useSave();
  if (!a || a._id !== id) return <Pending error={error} reload={reload} />;
  if (a.editing)
    return (
      <Navigate
        replace
        state={state}
        to={'/delivery/' + a.scope.projectId + '?tab=Assignments'}
      />
    );
  const next = (
    {
      Confirmed: 'In progress',
      'In progress': 'Submitted',
      Submitted: 'Completed',
    } as Record<string, string>
  )[a.status];
  const done = (result: string) => {
    show(undefined);
    if (result !== id) nav('/assignments/' + result);
    else reload();
  };
  const message = [
    a.memberName,
    a.role,
    ...a.intervals.map((i) =>
      [
        i.name,
        assignmentSlotLabel(studio, a, i),
        !i.allDay && 'Report ' + reportTime(i),
        i.venue,
      ]
        .filter(Boolean)
        .join(' · '),
    ),
    a.responsibilities,
  ]
    .filter(Boolean)
    .join('\n');
  return (
    <div className="stack min-w-0 [overflow-wrap:anywhere]">
      <Link
        to={{ pathname: '/assignments', search: state?.assignmentQuery || '' }}
        className="text-accent"
      >
        ← Work Assignments
      </Link>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1>{a.role}</h1>
          <Link
            className="text-accent hover:underline"
            to={
              a.scope.kind === 'booking'
                ? '/bookings/' + a.scope.projectId
                : '/calendar/' + a.scope.projectId
            }
          >
            {a.project} ·{' '}
            {a.scope.kind === 'booking' && !a.scope.eventId
              ? a.previousId
                ? 'Booking coverage'
                : 'Whole booking'
              : a.intervals[0].name}
          </Link>
        </div>
        <Badge value={a.status} />
      </header>
      {mode && (
        <Plan mode={mode} item={a} close={() => show(undefined)} done={done} />
      )}
      <div className="grid items-start gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Panel title="Crew & schedule">
          {a.memberId ? (
            <Link
              className="font-semibold text-accent"
              to={'/team-members/' + a.memberId}
            >
              <AssignmentMember item={a} /> ↗
            </Link>
          ) : (
            <span>Unassigned</span>
          )}
          {a.intervals.map((i) => (
            <div className="border-t border-line pt-3" key={i.eventId}>
              <strong>
                {i.name}
                {a.accepted?.includes(i.eventId) && ' · Accepted'}
              </strong>
              <p>{assignmentSlotLabel(studio, a, i)}</p>
              <p className="text-sm text-muted">
                {!i.allDay && 'Report ' + reportTime(i) + ' · '}
                {i.venue || 'Venue TBC'}
              </p>
            </div>
          ))}
          {a.responsibilities && <p>Responsibilities · {a.responsibilities}</p>}
          {a.notes && (
            <p className="whitespace-pre-wrap text-muted">
              Internal notes · {a.notes}
            </p>
          )}
          {!isClosed(a) && (
            <div className="actions">
              {a.status === 'Vacant' && (
                <Button className="btn primary" onClick={() => show('assign')}>
                  Fill vacancy
                </Button>
              )}
              {a.status === 'Planned' && (
                <Button className="btn primary" onClick={() => show('confirm')}>
                  Confirm assignment
                </Button>
              )}
              {next && (
                <Button
                  className="btn primary"
                  disabled={busy}
                  onClick={() =>
                    save(
                      {
                        type: 'advance',
                        id,
                        revision: a.revision,
                        status: next,
                      },
                      done,
                    )
                  }
                >
                  {next === 'Completed'
                    ? 'Mark complete'
                    : next === 'Submitted'
                      ? 'Submit work'
                      : 'Start work'}
                </Button>
              )}
              {a.status === 'Submitted' && (
                <Button onClick={() => show('return')}>
                  Return for changes
                </Button>
              )}
              {['Vacant', 'Planned'].includes(a.status) && (
                <Button onClick={() => show('edit')}>Edit plan</Button>
              )}
              {a.memberId && (
                <Button onClick={() => show('replace')}>Reassign</Button>
              )}
              <Button onClick={() => show('cancel')}>Cancel assignment</Button>
            </div>
          )}
          {failure && (
            <p role="alert" className="text-danger">
              {failure}
            </p>
          )}
          {a.memberId && !isClosed(a) && (
            <details>
              <summary className="cursor-pointer text-accent">
                Share via WhatsApp
              </summary>
              <Share key={a.revision} message={message} />
            </details>
          )}
        </Panel>
        <Panel title="Assignment history">
          {a.previousId && (
            <Link
              className="text-accent underline"
              to={'/assignments/' + a.previousId}
            >
              Previous assignment
            </Link>
          )}
          {a.nextId && (
            <Link
              className="text-accent underline"
              to={'/assignments/' + a.nextId}
            >
              Replacement assignment
            </Link>
          )}
          {[...a.history].reverse().map((h, i) => (
            <div key={i} className="border-l-2 border-line pl-3 text-sm">
              <strong>{h.status}</strong>
              {h.message !== h.status && <p>{h.message}</p>}
              <p className="text-xs text-muted">
                {h.actor} ·{' '}
                {new Date(h.at).toLocaleString('en-IN', {
                  timeZone: 'Asia/Kolkata',
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}{' '}
                IST
              </p>
              {h.before?.map((s) => (
                <p className="text-xs text-muted" key={s.eventId}>
                  Previously {slotLabel(s)} · {s.venue}
                </p>
              ))}
            </div>
          ))}
        </Panel>
      </div>
      {a.memberId && <TeamPayments key={a.revision} assignment={a._id} />}
    </div>
  );
}

export default function Assignments() {
  const [params, set] = useSearchParams(),
    nav = useNavigate();
  const { data } = useStudio();
  const projects = [
    ...data.bookings,
    ...data.shoots.map((s) => ({ events: [s] })),
  ];

  const [open, show] = useState(false);
  const get = (k: string) => params.get(k) || '';
  const page = Number(get('page') || 1),
    size = Number(get('size') || 25);
  const {
    data: list,
    error,
    loading,
    reload,
  } = useQuery<{
    items: Assignment[];
    total: number;
    roles: string[];
  }>('assignments?' + params);
  function apply(patch: Record<string, string>) {
    const next = updateQuery(params, patch);
    if ('projectId' in patch && patch.projectId !== get('projectId'))
      next.delete('eventId');
    if ('view' in patch) next.delete('status');
    if (patch.status) next.delete('view');
    set(next, { replace: true });
  }
  const change = (key: string, value: string) => apply({ [key]: value });
  const filtered = [
    'q',
    'memberId',
    'projectId',
    'role',
    'status',
    'from',
    'to',
    'kind',
    'eventId',
  ].some((k) => get(k));
  const team = data.settings.team;
  const booking = data.bookings.find(
    (b) => b.id === get('projectId') && crewTotal(b.events),
  );
  const roster = useQuery<{ items: Assignment[] }>(
    booking ? 'assignments/project/' + booking.id : '',
  );
  return (
    <div className="stack work-index">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1>Work Assignments</h1>
          <p className="text-sm text-muted">
            Crew planning and reservations · IST
          </p>
        </div>
        <Button className="btn primary" onClick={() => show(true)}>
          New assignment
        </Button>
      </header>
      {booking && (
        <Staffing
          booking={booking}
          items={roster.loading ? undefined : roster.data?.items}
          error={roster.error}
        />
      )}
      {open && (
        <Plan
          mode="create"
          close={() => show(false)}
          done={(id) =>
            nav('/assignments/' + id, {
              state: { assignmentQuery: params.toString() },
            })
          }
        />
      )}
      <div className="flex flex-wrap gap-1 border-b border-line pb-2">
        {views.map((v, i) => (
          <button
            type="button"
            className="rounded-md px-3 py-2 text-sm text-muted hover:bg-surface-muted aria-pressed:bg-selected aria-pressed:font-semibold aria-pressed:text-selected-ink"
            key={v}
            aria-pressed={get('view') === (i ? v : '')}
            onClick={() => change('view', i ? v : '')}
          >
            {v}
          </button>
        ))}
      </div>
      <FilterBar
        label="Search assignments"
        placeholder="Search assignments"
        maxLength={100}
        values={Object.fromEntries(params)}
        onChange={apply}
        fields={[
          namedChoice('memberId', 'Member', team),
          {
            key: 'projectId',
            label: 'Project',
            options: data.projectTitle
              ? [{ value: get('projectId'), label: data.projectTitle }]
              : [],
            control: (value, change) => (
              <ProjectPicker value={value} onValueChange={change} />
            ),
          },
          choice(
            'role',
            'Role / Required Skill',
            list?.roles || [],
            undefined,
            true,
          ),
          choice('status', 'Status', states),
          choice('kind', 'Work type', ['booking', 'shoot', 'editing'], (k) =>
            k === 'shoot'
              ? 'Standalone shoot'
              : k === 'editing'
                ? 'Editing'
                : 'Booking',
          ),
          ...range(),
          ...(get('eventId')
            ? [
                {
                  key: 'eventId',
                  label: 'Event',
                  hidden: true,
                  options: projects.flatMap((p) =>
                    p.events.map((e) => ({ value: e.id, label: e.name })),
                  ),
                },
              ]
            : []),
        ]}
      />
      <section className="overflow-hidden rounded-lg border border-line bg-surface">
        <div className="work-row work-labels">
          <span>Project / scope</span>
          <span>Member / role</span>
          <span>Schedule / venue</span>
          <span>Status</span>
        </div>
        {loading || error || !list ? (
          <Pending error={loading ? undefined : error} reload={reload} />
        ) : !list.total ? (
          <p className="p-6 text-center text-muted">
            {filtered
              ? 'No assignments match your search or filters.'
              : get('view')
                ? 'No assignments in this view.'
                : 'No assignments yet.'}
          </p>
        ) : (
          list.items.map((a) => {
            if (a.editing)
              return (
                <Link
                  className="work-row border-t border-line hover:bg-surface-muted"
                  key={a._id}
                  state={{ assignmentQuery: params.toString() }}
                  to={'/delivery/' + a.scope.projectId + '?tab=Assignments'}
                >
                  <div>
                    <strong>{a.project}</strong>
                    <p>Editing · {a.editing.name}</p>
                  </div>
                  <div>
                    <strong>
                      <AssignmentMember item={a} />
                    </strong>
                    <p>{a.role}</p>
                  </div>
                  <div>
                    Due {dateLabel(a.editing.due)}
                    <p>
                      {a.editing.accepted} / {a.editing.quantity}{' '}
                      {a.editing.unit} accepted
                    </p>
                  </div>
                  <Badge value={a.status} />
                </Link>
              );
            const s =
              a.intervals.find(
                (s) =>
                  (!get('eventId') || get('eventId') === s.eventId) &&
                  s.end.slice(0, 10) >=
                    (get('from') ||
                      (['Upcoming', 'Today'].includes(get('view'))
                        ? businessDay()
                        : '')),
              ) || a.intervals[0];
            return (
              <Link
                key={a._id}
                className="work-row border-t border-line hover:bg-surface-muted focus-visible:outline-offset-[-2px]"
                state={{ assignmentQuery: params.toString() }}
                to={'/assignments/' + a._id}
              >
                <div>
                  <strong>{a.project}</strong>
                  <p>
                    {a.scope.kind === 'shoot'
                      ? 'Standalone shoot'
                      : a.scope.eventId
                        ? s.name
                        : (a.previousId
                            ? 'Booking coverage'
                            : 'Whole booking') +
                          ' · ' +
                          a.intervals.length +
                          (a.intervals.length === 1
                            ? ' function'
                            : ' functions')}
                  </p>
                </div>
                <div>
                  <strong className={!a.memberId ? 'text-accent' : ''}>
                    <AssignmentMember item={a} />
                  </strong>
                  <p>{a.role}</p>
                </div>
                <div>
                  {assignmentSlotLabel(data, a, s)}
                  <p>
                    {!s.allDay && 'Report ' + reportTime(s) + ' · '}
                    {s.venue || 'Venue TBC'}
                  </p>
                </div>
                <Badge value={a.status} />
              </Link>
            );
          })
        )}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-sm text-muted">
          <span>
            {loading ? '…' : (list?.total ?? '…')}{' '}
            {list?.total === 1 ? 'assignment' : 'assignments'}
          </span>
          <div className="flex items-center gap-2">
            <Select
              aria-label="Rows"
              value={String(size)}
              onValueChange={(v) => change('size', v)}
            >
              {['10', '25', '50'].map((n) => (
                <Option key={n} value={n}>
                  {n}
                </Option>
              ))}
            </Select>
            <Button
              disabled={loading || page <= 1}
              onClick={() => change('page', String(page - 1))}
            >
              Previous
            </Button>
            {page}
            <Button
              disabled={loading || page * size >= (list?.total || 0)}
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

function Share({ message }: { message: string }) {
  const [text, edit] = useState(message);
  return (
    <div className="mt-2 grid gap-2">
      <Field label="Check dates and recipient before sharing">
        <Textarea
          rows={4}
          value={text}
          onChange={(e) => edit(e.target.value)}
        />
      </Field>
      <a
        className="btn"
        rel="noreferrer"
        target="_blank"
        href={'https://wa.me/?text=' + encodeURIComponent(text)}
      >
        Choose recipient in WhatsApp ↗
      </a>
    </div>
  );
}
