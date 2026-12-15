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
  scheduleLabel,
  today,
  type Shoot,
} from '../data/model';

function CrewForm({ shoot, onClose }: { shoot: Shoot; onClose: () => void }) {
  const { data, run } = useStudio();
  const [crew, setCrew] = useState(shoot.crew);
  return (
    <Dialog title="Assign crew" onClose={onClose}>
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
        {data.settings.team.map((member) => (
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
          <Button className="btn primary">Save Crew Assignment</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export function Calendar() {
  const { data, run } = useStudio();
  const nav = useNavigate();
  const [add, setAdd] = useState(false);
  const [month, setMonth] = useState(today().slice(0, 7));
  const scheduled = allShoots(data);
  const inMonth = (e: Shoot) =>
    Boolean(
      e.date &&
      e.date.slice(0, 7) <= month &&
      (e.endDate || e.date).slice(0, 7) >= month,
    );
  const shoots = scheduled
    .filter(inMonth)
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
              + Add Shoot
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
              className="calendar-day min-h-16 border-b border-r border-line"
              aria-current={day === today() ? 'date' : undefined}
              key={i}
            >
              {day && (
                <>
                  <span className="text-sm font-medium">
                    {Number(day.slice(-2))}
                  </span>
                  {shoots
                    .filter((e) => {
                      return day >= e.date && day <= (e.endDate || e.date);
                    })
                    .map((e) => (
                      <Link
                        className="mt-1 block rounded-sm bg-surface-muted p-1 text-xs text-accent hover:underline"
                        key={e.id}
                        to={'/calendar/' + e.id}
                      >
                        {e.date === day ? e.start : 'Continues'} {e.name}
                      </Link>
                    ))}
                </>
              )}
            </div>
          ))}
        </div>
      </section>
      <div className="stack md:hidden">
        {shoots.map((e) => (
          <Panel key={e.id} title={e.name}>
            <p>
              {scheduleLabel(e)} · {e.venue}
            </p>
            <Action to={'/calendar/' + e.id}>Shoot Details &amp; Crew</Action>
          </Panel>
        ))}
        {!shoots.length && (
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
                    date: String(fields.get('date')),
                    start: String(fields.get('start')),
                    end: String(fields.get('end')),
                    endDate: String(fields.get('endDate') || '') || undefined,
                    venue: String(fields.get('venue')),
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
              <div className="grid grid-cols-2 gap-3">
                <Field label="Date">
                  <DatePicker name="date" required />
                </Field>
                <Field label="Venue">
                  <Input name="venue" />
                </Field>
                <Field label="Start time">
                  <TimePicker name="start" required />
                </Field>
                <Field label="End time">
                  <TimePicker name="end" required />
                </Field>
                <Field label="End date (if different)">
                  <DatePicker name="endDate" />
                </Field>
              </div>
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
          <Button className="btn primary" onClick={() => setAssign(true)}>
            Assign Crew
          </Button>
        }
      />
      <Panel title={scheduleLabel(shoot)}>
        <Chip>{shoot.coverage.join(', ')}</Chip>
        <p>{shoot.venue || 'Venue TBC'}</p>
        <p>
          {client?.name} · {client?.phone}
        </p>
        <p>
          <strong>Assigned crew</strong> {shoot.crew.join(', ') || 'Unassigned'}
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
      {clashes.length > 0 && (
        <Panel title="Overlapping Crew Conflict">
          {clashes.map((other) => (
            <Action key={other.id} to={'/calendar/' + other.id}>
              {other.name} · {other.start}
            </Action>
          ))}
        </Panel>
      )}
      {assign && <CrewForm shoot={shoot} onClose={() => setAssign(false)} />}
    </>
  );
}
