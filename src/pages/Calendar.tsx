import { ClientPicker } from '../data/sales';
import { BookingOperations } from './BookingOperations';
import { Crew } from './Assignments';
import { useQuery, businessDay } from '../data/directory';
import { crewText, current, type Schedule } from '../data/work';
import { FilterBar, namedChoice } from '../components/FilterBar';
import { formatClockTime } from '../data/timeInput';
import { MonthNavigation, ShootMonth, type CalendarEntry } from './ShootMonth';
import { Checkbox, Button, Input } from '../components/controls/Fields';
import { DatePicker, TimePicker } from '../components/controls';
import { useState } from 'react';
import {
  Link,
  useParams,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import {
  Action,
  Chip,
  Dialog,
  DialogActions,
  Field,
  Heading,
  Missing,
  Panel,
} from '../components/ui';
import { useStudio } from '../data/store';
import {
  allShoots,
  compareSchedules,
  dateLabel,
  overlap,
  hasEventTimes,
  scheduleLabel,
  type Shoot,
} from '../data/model';

function scheduleFrom(fields: FormData) {
  const value = (name: string) => String(fields.get(name) ?? '');
  return {
    date: value('date'),
    start: value('start'),
    end: value('end'),
    endDate: value('endDate') || undefined,
    venue: value('venue'),
  };
}

function ScheduleFields({ shoot }: { shoot?: Shoot }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Date">
        <DatePicker name="date" required defaultValue={shoot?.date} />
      </Field>
      <Field label="Venue">
        <Input name="venue" defaultValue={shoot?.venue} />
      </Field>
      <Field label="Start time (optional)">
        <TimePicker name="start" defaultValue={shoot?.start} />
      </Field>
      <Field label="End time (optional)">
        <TimePicker name="end" defaultValue={shoot?.end} />
      </Field>
      <Field label="End date (if different)">
        <DatePicker name="endDate" defaultValue={shoot?.endDate} />
      </Field>
    </div>
  );
}

function ShootScheduleDialog({
  shoot,
  onClose,
}: {
  shoot: Shoot;
  onClose: () => void;
}) {
  const { run, error, saving } = useStudio();
  return (
    <Dialog title="Reschedule shoot" onClose={onClose}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const schedule = scheduleFrom(new FormData(e.currentTarget));
          if (await run({ type: 'shoot.reschedule', id: shoot.id, schedule }))
            onClose();
        }}
      >
        <ScheduleFields shoot={shoot} />
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <DialogActions>
          <Button className="btn primary" disabled={saving}>
            Save Schedule
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function CrewForm({ shoot, onClose }: { shoot: Shoot; onClose: () => void }) {
  const { data, run } = useStudio();
  const [crew, setCrew] = useState(shoot.crew);
  return (
    <Dialog title="Release legacy crew" onClose={onClose}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await run({ type: 'shoot.crew', id: shoot.id, crew })) onClose();
        }}
      >
        <p>
          {shoot.name} · {scheduleLabel(shoot)}
        </p>
        {data.settings.team
          .filter((m) => shoot.crew.includes(m.name))
          .map((member) => (
            <label className="flex items-center gap-2" key={member.id}>
              <Checkbox
                checked={crew.includes(member.name)}
                onChange={(e) =>
                  setCrew(
                    e.target.checked
                      ? [...crew, member.name]
                      : crew.filter((name) => name !== member.name),
                  )
                }
              />
              {member.name}
            </label>
          ))}
        <DialogActions>
          <Button className="btn primary">Save changes</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export function Calendar() {
  const { data, run } = useStudio();
  const nav = useNavigate();
  const [add, setAdd] = useState(false);
  const [params, set] = useSearchParams();
  const [selection, select] = useState(params);
  const [previous, sync] = useState(params);
  if (previous !== params) {
    sync(params);
    select(params);
  }
  const date = selection.get('date') || businessDay(),
    month = date.slice(0, 7);
  const filters = {
    member: selection.get('member') || '',
    kind: selection.get('kind') || '',
  };
  const { member, kind } = filters;
  const [client, setClient] = useState('');
  function update(values: Record<string, string | undefined>) {
    const next = new URLSearchParams(selection);
    for (const [key, value] of Object.entries(values))
      if (value !== undefined) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
    select(next);
    set(next, { replace: true });
  }
  const selectDate = (date: string) => update({ date });
  const schedule = useQuery<Schedule>('assignments/schedule?month=' + month);
  const items = schedule.data?.items || [];
  const selected = data.settings.team.find((m) => m.id === member);
  const scheduled = allShoots(data);
  const standalone = new Set(data.shoots.map((e) => e.id));
  const editing = useQuery<{
    deadlines: {
      job: string;
      id: string;
      due: string;
      owner: string;
      memberId?: string;
      name: string;
    }[];
  }>('editing/calendar?month=' + month);
  const due = (editing.data?.deadlines || []).filter(
    (d) =>
      d.due.startsWith(month) &&
      (!member || member === d.memberId) &&
      (!kind || kind === 'delivery'),
  );
  const away = (schedule.data?.members || [])
    .filter((m) => !member || member === m._id)
    .flatMap((m) =>
      m.unavailable
        .filter(
          (t) =>
            t.from.slice(0, 7) <= month &&
            t.to.slice(0, 7) >= month &&
            (!kind || kind === 'away'),
        )
        .map((t) => ({ ...t, id: m._id, name: m.name })),
    );
  const early = items
    .filter(
      (a) =>
        (!member || a.memberId === member) && (!kind || kind === a.scope.kind),
    )
    .flatMap((a) =>
      a.intervals
        .filter(
          (i) =>
            !i.allDay &&
            i.report.startsWith(month) &&
            i.report.slice(0, 10) < i.start.slice(0, 10),
        )
        .map((i) => ({
          key: a._id + i.eventId,
          url: '/assignments/' + a._id,
          day: i.report.slice(0, 10),
          title:
            i.report.slice(11) +
            ' report · ' +
            (a.memberName || 'Unassigned') +
            ' · ' +
            i.name,
        })),
    );
  const payments =
    member || kind
      ? []
      : data.bookings.flatMap((b) =>
          b.milestones
            .filter((m) => m.due?.startsWith(month))
            .map((m) => ({ ...m, booking: b.id })),
        );
  const byEvent = new Map<string, typeof items>();
  for (const item of items) {
    for (const id of new Set(item.intervals.map((i) => i.eventId))) {
      const group = byEvent.get(id) ?? [];
      group.push(item);
      byEvent.set(id, group);
    }
  }
  const description = (e: Shoot) =>
    schedule.error
      ? 'Crew unavailable'
      : schedule.loading
        ? 'Checking crew…'
        : [crewText(byEvent.get(e.id) ?? [], e), ...(e.resources || [])].join(
            ' · ',
          );

  const inMonth = (e: Shoot) =>
    Boolean(
      e.date &&
      e.date.slice(0, 7) <= month &&
      (e.endDate || e.date).slice(0, 7) >= month,
    );
  const shoots = scheduled
    .filter(inMonth)
    .filter(
      (e) =>
        (!kind || kind === (standalone.has(e.id) ? 'shoot' : 'booking')) &&
        (!selected ||
          e.crew.includes(selected.name) ||
          byEvent.get(e.id)?.some((a) => a.memberId === member)),
    )
    .sort(compareSchedules);
  const collisions = data.conflicts ?? [];
  function entriesFor(day: string): CalendarEntry[] {
    const rows = [
      ...payments
        .filter((m) => m.due === day)
        .map((m) => ({
          url: '/bookings/' + m.booking + '?tab=payments',
          title: m.label + ' due',
        })),
      ...early.filter((e) => e.day === day),
      ...away
        .filter((t) => t.from <= day && t.to >= day)
        .map((t) => ({
          url: '/team-members/' + t.id,
          title: t.name + ' · Off',
          schedule: dateLabel(t.from) + ' – ' + dateLabel(t.to),
        })),
      ...due
        .filter((d) => d.due === day)
        .map((d) => ({
          url: '/delivery/' + d.job,
          title: d.name + ' due · ' + d.owner,
        })),
      ...shoots
        .filter(
          (e) =>
            day >= e.date &&
            day <= (e.endDate || e.date) &&
            !(hasEventTimes(e) && e.endDate === day && e.end === '00:00'),
        )
        .map((e) => {
          const detail = description(e);
          const assignments = (byEvent.get(e.id) ?? []).filter(current);
          return {
            url: '/calendar/' + e.id,
            title: e.name,
            time: e.date === day ? formatClockTime(e.start) : undefined,
            detail,
            schedule: [scheduleLabel(e), e.venue].filter(Boolean).join(' · '),
            warning:
              !!schedule.error ||
              (!schedule.loading &&
                ((!e.crew.length && !assignments.length) ||
                  assignments.some((a) => !a.memberName))),
          };
        }),
    ];
    return rows;
  }
  return (
    <>
      <header className="page-heading shoot-heading">
        <div>
          <h1>Shoot Calendar</h1>
          <p className="text-sm text-muted">Shoots, crew and deadlines · IST</p>
        </div>
        <Button
          type="button"
          className="btn primary"
          onClick={() => setAdd(true)}
        >
          Add Shoot
        </Button>
      </header>
      {schedule.error && (
        <p role="alert">
          {schedule.error} <Button onClick={schedule.reload}>Retry</Button>
        </p>
      )}
      {collisions.map(([a, b]) => (
        <Panel key={a.id + b.id} title={'Crew Conflict · ' + dateLabel(a.date)}>
          <p>
            {a.name} overlaps {b.name}.
          </p>
          <div className="actions">
            <Action to={'/calendar/' + a.id}>Open {a.name}</Action>
            <Action to={'/calendar/' + b.id}>Resolve {b.name}</Action>
          </div>
        </Panel>
      ))}
      <section className="shoot-calendar" aria-label="Monthly schedule">
        <div className="shoot-toolbar">
          <MonthNavigation date={date} select={selectDate} />
          <FilterBar
            values={filters}
            onChange={({ member, kind }) => update({ member, kind })}
            fields={[
              {
                ...namedChoice('member', 'Member', data.settings.team),
                empty: 'All members',
              },
              {
                key: 'kind',
                label: 'Work type',
                empty: 'All work',
                options: [
                  { value: 'booking', label: 'Booking' },
                  { value: 'shoot', label: 'Standalone shoot' },
                  { value: 'delivery', label: 'Editing deadlines' },
                  { value: 'away', label: 'Time off' },
                ],
              },
            ]}
          />
        </div>
        <ShootMonth date={date} select={selectDate} entriesFor={entriesFor} />
      </section>
      {add && (
        <Dialog
          size="default"
          title="Add Shoot"
          onClose={() => {
            setAdd(false);
            setClient('');
          }}
        >
          {!(data.hasClients ?? data.clients.length) ? (
            <Action to="/clients">Create a client first</Action>
          ) : (
            <form
              className="stack"
              onSubmit={async (e) => {
                e.preventDefault();
                const fields = new FormData(e.currentTarget);
                const result = await run({
                  type: 'shoot.create',
                  clientId: client,
                  event: {
                    name: String(fields.get('name')),
                    ...scheduleFrom(fields),
                    coverage: ['Photography'],
                  },
                });
                if (result?.id) nav('/calendar/' + result.id);
              }}
            >
              <Field label="Client">
                <ClientPicker
                  required
                  name="client"
                  label="Client"
                  value={client}
                  empty="Choose client"
                  onChange={(c) => setClient(c?.id || '')}
                />
              </Field>
              <Field label="Shoot name">
                <Input name="name" required />
              </Field>
              <ScheduleFields />
              <DialogActions>
                <Button className="btn primary">Save Shoot</Button>
              </DialogActions>
            </form>
          )}
        </Dialog>
      )}
    </>
  );
}
export function ShootDetails() {
  const { id } = useParams();
  const { data } = useStudio();
  const [assign, setAssign] = useState(false);
  const [reschedule, setReschedule] = useState(false);
  const all = allShoots(data);
  const shoot = all.find((e) => e.id === id);
  if (!shoot) return <Missing label="Shoot not found" />;
  const client = data.clients.find((c) => c.id === shoot.clientId);
  const booking = data.bookings.find((b) =>
    b.events.some((e) => e.id === shoot.id),
  );
  const clashes = all.filter((other) => overlap(shoot, other));
  return (
    <>
      <Link to="/calendar" className="text-accent">
        ← Shoot Calendar
      </Link>
      <Heading
        title={shoot.name}
        eyebrow="Shoot Details"
        actions={
          <>
            {!booking && (
              <Button onClick={() => setReschedule(true)}>Reschedule</Button>
            )}
            {shoot.crew.length > 0 && (
              <Button onClick={() => setAssign(true)}>
                Release legacy crew
              </Button>
            )}
          </>
        }
      />
      <Panel title={scheduleLabel(shoot)}>
        <Chip>{shoot.coverage.join(', ')}</Chip>
        <p>{shoot.venue || 'Venue TBC'}</p>
        <p>
          {client?.name} · {client?.phone}
        </p>
        <p>
          {shoot.crew.length > 0 && <>Legacy crew · {shoot.crew.join(', ')}</>}
        </p>
        <div className="actions">
          {shoot.venue && (
            <a
              className="btn"
              target="_blank"
              rel="noreferrer"
              href={
                'https://www.google.com/maps/search/?api=1&query=' +
                encodeURIComponent(shoot.venue)
              }
            >
              Open Directions
            </a>
          )}
          {client?.phone && (
            <a className="btn" href={'tel:' + client.phone.replace(/\s/g, '')}>
              Call Client
            </a>
          )}
          {booking && (
            <Action to={'/bookings/' + booking.id}>Open Booking</Action>
          )}
        </div>
      </Panel>
      {booking?.acceptedOn && (
        <BookingOperations
          quoteId={booking.estimateId}
          version={booking.version}
          eventId={shoot.id}
        />
      )}
      {clashes.length > 0 && (
        <Panel title="Overlapping Crew Conflict">
          {clashes.map((other) => (
            <Action key={other.id} to={'/calendar/' + other.id}>
              {other.name} · {scheduleLabel(other)}
            </Action>
          ))}
        </Panel>
      )}
      <Crew
        scope={{ projectId: booking?.id || shoot.id, eventId: shoot.id }}
        allow={!booking || booking.status === 'Confirmed'}
      />
      {reschedule && (
        <ShootScheduleDialog
          shoot={shoot}
          onClose={() => setReschedule(false)}
        />
      )}
      {assign && <CrewForm shoot={shoot} onClose={() => setAssign(false)} />}
    </>
  );
}
