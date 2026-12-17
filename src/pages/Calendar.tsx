import { onMilestone } from '../data/model';
import { BookingOperations } from './BookingOperations';
import { Crew } from './Assignments';
import { useQuery, businessDay } from '../data/directory';
import { crewText, covers, type Schedule } from '../data/work';
import { monthDays, weekdays } from '../data/calendar';
import { Checkbox, Button, Input } from '../components/controls/Fields';
import {
  MonthPicker,
  Combobox,
  Option,
  DatePicker,
  TimePicker,
} from '../components/controls';
import { useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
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
  const [month, setMonth] = useState(businessDay().slice(0, 7));
  const [member, setMember] = useState(''),
    [kind, setKind] = useState('');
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
  }>('editing/calendar');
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
      : data.bookings
          .filter((b) => b.status === 'Confirmed' && b.acceptedOn)
          .flatMap((b) =>
            b.milestones
              .filter(
                (m) =>
                  m.due?.startsWith(month) &&
                  onMilestone(data, b.id, m.id) < m.amount,
              )
              .map((m) => ({ ...m, booking: b.id })),
          );
  const description = (e: Shoot) =>
    schedule.error
      ? 'Crew unavailable'
      : schedule.loading
        ? 'Checking crew…'
        : [crewText(items, e), ...(e.resources || [])].join(' · ');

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
          items.some((a) => a.memberId === member && covers(a, e.id))),
    )
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const collisions = scheduled.flatMap((a, i) =>
    scheduled
      .slice(i + 1)
      .filter((b) => (inMonth(a) || inMonth(b)) && overlap(a, b))
      .map((b) => [a, b] as const),
  );
  return (
    <>
      <Heading
        title="Shoot Calendar"
        eyebrow="Schedule & Crew"
        actions={
          <>
            <Button
              type="button"
              className="btn primary"
              onClick={() => setAdd(true)}
            >
              Add Shoot
            </Button>{' '}
            <Field label="Month">
              <MonthPicker
                required

                value={month}
                onValueChange={(selectedValue) => {
                  if (selectedValue) setMonth(selectedValue);
                }}
              />
            </Field>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
        <Field label="Member">
          <Combobox value={member} onValueChange={setMember}>
            <Option value="">All members</Option>
            {data.settings.team.map((m) => (
              <Option key={m.id} value={m.id}>
                {m.name}
              </Option>
            ))}
          </Combobox>
        </Field>
        <Field label="Work type">
          <Combobox value={kind} onValueChange={setKind}>
            <Option value="">All work</Option>
            <Option value="booking">Booking</Option>
            <Option value="shoot">Standalone shoot</Option>
            <Option value="delivery">Editing deadlines</Option>
            <Option value="away">Time off</Option>
          </Combobox>
        </Field>
      </div>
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
      <section className="panel hidden md:block">
        <h2 className="mb-3">Month View</h2>
        <div className="grid grid-cols-7 border-l border-t border-line">
          {weekdays.map((day) => (
            <div
              className="border-b border-r border-line bg-surface-muted p-2"
              key={day}
            >
              {day}
            </div>
          ))}
          {monthDays(month).map((day, i) => (
            <div
              className="calendar-day min-h-16 min-w-0 border-b border-r border-line [overflow-wrap:anywhere]"
              aria-current={day === businessDay() ? 'date' : undefined}
              key={i}
            >
              {day && (
                <>
                  <span className="text-sm font-medium">
                    {Number(day.slice(-2))}
                  </span>
                  {payments
                    .filter((m) => m.due === day)
                    .map((m) => (
                      <Link
                        className="block text-xs text-accent"
                        key={m.booking + m.id}
                        to={'/bookings/' + m.booking + '?tab=payments'}
                      >
                        {m.label} due
                      </Link>
                    ))}
                  {early
                    .filter((e) => e.day === day)
                    .map((e) => (
                      <Link
                        key={e.key}
                        to={e.url}
                        className="block text-xs text-accent"
                      >
                        {e.title}
                      </Link>
                    ))}
                  {away
                    .filter((t) => t.from <= day && t.to >= day)
                    .map((t) => (
                      <Link
                        className="block text-xs text-accent"
                        key={t.id + t.from}
                        to={'/team-members/' + t.id}
                      >
                        {t.name} · Off
                      </Link>
                    ))}
                  {due
                    .filter((d) => d.due === day)
                    .map((d) => (
                      <Link
                        className="block text-xs text-muted"
                        key={d.id}
                        to={'/delivery/' + d.job}
                      >
                        {d.name} due · {d.owner}
                      </Link>
                    ))}
                  {shoots
                    .filter((e) => {
                      return (
                        day >= e.date &&
                        day <= (e.endDate || e.date) &&
                        !(
                          hasEventTimes(e) &&
                          e.endDate === day &&
                          e.end === '00:00'
                        )
                      );
                    })
                    .map((e) => (
                      <Link
                        className="mt-1 block rounded-sm bg-surface-muted p-1 text-xs text-accent hover:underline"
                        key={e.id}
                        to={'/calendar/' + e.id}
                      >
                        {hasEventTimes(e)
                          ? e.date === day
                            ? e.start
                            : 'Continues'
                          : 'All day'}{' '}
                        {e.name}
                        <span className="block text-muted [overflow-wrap:anywhere]">
                          {description(e)}
                        </span>
                      </Link>
                    ))}
                </>
              )}
            </div>
          ))}
        </div>
      </section>
      <div className="stack md:hidden">
        {payments.map((m) => (
          <Link
            key={m.booking + m.id}
            to={'/bookings/' + m.booking + '?tab=payments'}
          >
            {m.label} due · {m.due}
          </Link>
        ))}
        {early.map((e) => (
          <Link key={e.key} to={e.url}>
            {dateLabel(e.day)} · {e.title}
          </Link>
        ))}
        {away.map((t) => (
          <Link key={t.id + t.from} to={'/team-members/' + t.id}>
            {t.name} · Off {dateLabel(t.from)} – {dateLabel(t.to)}
          </Link>
        ))}
        {due.map((d) => (
          <Link key={d.id} to={'/delivery/' + d.job}>
            {d.name} due {dateLabel(d.due)} · {d.owner}
          </Link>
        ))}
        {shoots.map((e) => (
          <Panel key={e.id} title={e.name}>
            <p>
              {scheduleLabel(e)} · {e.venue}
              <span className="block text-muted">{description(e)}</span>
            </p>
            <Action to={'/calendar/' + e.id}>Shoot Details &amp; Crew</Action>
          </Panel>
        ))}
        {!shoots.length && !early.length && !away.length && !due.length && (
          <Panel title="No shoots this month">
            <p className="quiet">Choose another month to see its schedule.</p>
          </Panel>
        )}
      </div>
      {add && (
        <Dialog size="default" title="Add Shoot" onClose={() => setAdd(false)}>
          {data.clients.length === 0 ? (
            <Action to="/clients">Create a client first</Action>
          ) : (
            <form
              className="stack"
              onSubmit={async (e) => {
                e.preventDefault();
                const fields = new FormData(e.currentTarget);
                const result = await run({
                  type: 'shoot.create',
                  clientId: String(fields.get('client')),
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
                <Combobox name="client" required>
                  {data.clients.map((c) => (
                    <Option key={c.id} value={c.id}>
                      {c.name}
                    </Option>
                  ))}
                </Combobox>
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
