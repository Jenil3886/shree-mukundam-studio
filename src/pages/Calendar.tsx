import { useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
  Action,
  Chip,
  Dialog,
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
            <input
              type="checkbox"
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
        <button className="btn primary">Save Crew Assignment</button>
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
  const first = new Date(month + '-01T00:00:00Z');
  const offset = (first.getUTCDay() + 6) % 7;
  const days = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return (
    <>
      <Heading
        title="Shoot Calendar"
        eyebrow="Schedule & Crew"
        actions={
          <>
            <button
              type="button"
              className="btn primary"
              onClick={() => setAdd(true)}
            >
              + Add Shoot
            </button>{' '}
            <Field label="Month">
              <input
                type="month"
                value={month}
                onChange={(e) => {
                  if (e.target.value) setMonth(e.target.value);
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
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
            <div className="border-b border-r border-line bg-low p-2" key={day}>
              {day}
            </div>
          ))}
          {Array.from({ length: offset + days }, (_, i) => {
            const day = i - offset + 1;
            return (
              <div
                className="min-h-20 border-b border-r border-line p-2"
                key={i}
              >
                {day > 0 && (
                  <>
                    <span>{day}</span>
                    {shoots
                      .filter((e) => {
                        const dayDate =
                          month + '-' + String(day).padStart(2, '0');
                        return (
                          dayDate >= e.date && dayDate <= (e.endDate || e.date)
                        );
                      })
                      .map((e) => (
                        <Link
                          className="mt-1 block rounded-sm bg-low p-1 text-xs text-accent hover:underline"
                          key={e.id}
                          to={'/calendar/' + e.id}
                        >
                          {e.date === month + '-' + String(day).padStart(2, '0')
                            ? e.start
                            : 'Continues'}{' '}
                          {e.name}
                        </Link>
                      ))}
                  </>
                )}
              </div>
            );
          })}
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
        <Dialog title="Add Shoot" onClose={() => setAdd(false)}>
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
                    venue: String(fields.get('venue')),
                    coverage: ['Photography'],
                  },
                });
                if (result?.id) nav('/calendar/' + result.id);
              }}
            >
              <Field label="Client">
                <select name="client" required>
                  {data.clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Shoot name">
                <input name="name" required />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Date">
                  <input type="date" name="date" required />
                </Field>
                <Field label="Venue">
                  <input name="venue" />
                </Field>
                <Field label="Start time">
                  <input name="start" type="time" required />
                </Field>
                <Field label="End time">
                  <input name="end" type="time" required />
                </Field>
              </div>
              <button className="btn primary">Save Shoot</button>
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
          <button className="btn primary" onClick={() => setAssign(true)}>
            Assign Crew
          </button>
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
