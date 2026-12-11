import { studioBrand } from '../data/model';
import { DeliverablesEditor } from '../components/DeliverablesEditor';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Action, Dialog, Field, Heading, Panel, Rows } from '../components/ui';
import { studioRequest } from '../data/api';
import { useStudio } from '../data/store';
import {
  allShoots,
  dateLabel,
  money,
  outstanding,
  today,
  uid,
  type Settings,
} from '../data/model';

export function Dashboard() {
  const { data } = useStudio();
  const shoots = allShoots(data)
    .filter((s) => s.date >= today())
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const due = data.leads.filter(
    (l) =>
      l.followup <= today() &&
      !data.quotes.some((q) => q.id === l.estimateId && q.bookingId),
  );
  const balances = data.bookings.reduce((a, b) => a + outstanding(data, b), 0);
  const currentMonth = today().slice(0, 7);
  const received = data.payments
    .filter((p) => p.date.startsWith(currentMonth))
    .reduce((a, p) => a + p.amount, 0);
  const deliveries = data.bookings
    .filter((b) => b.status === 'Confirmed')
    .flatMap((b) =>
      b.deliverables
        .filter((d) => d.stage !== 'Delivered')
        .map((d) => ({ b, d })),
    );
  const balanceBookings = data.bookings
    .filter((b) => outstanding(data, b) > 0)
    .sort((a, b) => outstanding(data, b) - outstanding(data, a));
  return (
    <>
      <Heading
        eyebrow={dateLabel(today()) + ' · ' + studioBrand.name}
        title="Your studio at a glance"
        actions={
          <Action to="/estimates/new" primary>
            New estimate
          </Action>
        }
      />
      <div className="metric-strip">
        <Link to="/calendar">
          <span className="eyebrow">Upcoming shoots</span>
          <strong>{shoots.length}</strong>
        </Link>
        <Link to="/enquiries">
          <span className="eyebrow">Follow-ups due</span>
          <strong>{due.length}</strong>
        </Link>
        <Link to="/payments">
          <span className="eyebrow">Received this month</span>
          <strong>{money(received)}</strong>
        </Link>
        <Link to="/payments">
          <span className="eyebrow">Outstanding</span>
          <strong>{money(balances)}</strong>
        </Link>
      </div>
      <div className="dashboard-queues">
        <Panel
          title="Upcoming shoots"
          action={<Action to="/calendar">View calendar</Action>}
        >
          {shoots.slice(0, 4).map((shoot) => (
            <Link
              className="queue-link"
              key={shoot.id}
              to={'/calendar/' + shoot.id}
            >
              <div>
                <strong className="block">{shoot.name}</strong>
                <span className="quiet">
                  {shoot.venue || 'Venue to confirm'}
                </span>
              </div>
              <span className="shrink-0 text-right">
                <strong className="block">{dateLabel(shoot.date)}</strong>
                <span className="quiet">
                  {shoot.start || 'Time to confirm'} →
                </span>
              </span>
            </Link>
          ))}
          {!shoots.length && <p className="quiet">No upcoming shoots.</p>}
        </Panel>
        <Panel
          title="Outstanding payments"
          action={<Action to="/payments?new=1">Record payment</Action>}
        >
          {balanceBookings.slice(0, 4).map((booking) => (
            <Link
              className="queue-link"
              key={booking.id}
              to={'/bookings/' + booking.id + '?tab=payments'}
            >
              <div>
                <strong className="block">
                  {data.clients.find((c) => c.id === booking.clientId)?.name}
                </strong>
                <span className="quiet">
                  {data.documents.find((d) => d.id === booking.orderId)?.number}
                </span>
              </div>
              <strong className="tabular-nums">
                {money(outstanding(data, booking))} →
              </strong>
            </Link>
          ))}
          {!balanceBookings.length && (
            <p className="quiet">All client balances are settled.</p>
          )}
        </Panel>
        <Panel
          title="Follow-ups"
          action={<Action to="/enquiries">View enquiries</Action>}
        >
          {due.slice(0, 4).map((lead) => (
            <Link
              className="queue-link"
              key={lead.id}
              to={'/enquiries?lead=' + lead.id}
            >
              <div>
                <strong className="block">
                  {data.clients.find((c) => c.id === lead.clientId)?.name}
                </strong>
                <span className="quiet">{lead.source}</span>
              </div>
              <span>{dateLabel(lead.followup)} →</span>
            </Link>
          ))}
          {!due.length && (
            <div className="rounded-lg bg-low p-4 text-sm text-muted">
              You're up to date. No follow-ups due.
            </div>
          )}
        </Panel>
        <Panel
          title="Editing & delivery"
          action={<Action to="/delivery">View all work</Action>}
        >
          {deliveries.slice(0, 4).map(({ b, d }) => (
            <Link
              className="queue-link"
              key={b.id + d.id}
              to={'/bookings/' + b.id + '?tab=delivery'}
            >
              <div>
                <strong className="block">{d.name}</strong>
                <span className="quiet">
                  {data.clients.find((c) => c.id === b.clientId)?.name}
                </span>
              </div>
              <span className="status-chip status-pending">{d.stage}</span>
            </Link>
          ))}
          {!deliveries.length && (
            <p className="quiet">No delivery work pending.</p>
          )}
        </Panel>
      </div>
    </>
  );
}

export function StudioSettings() {
  const { data, run, saving } = useStudio();
  const [draft, setDraft] = useState(data.settings);
  const [tab, setTab] = useState('Branding & Numbering');
  const [message, setMessage] = useState('');
  const set = (patch: Partial<Settings>) => {
    setDraft({ ...draft, ...patch });
    setMessage('');
  };
  return (
    <>
      <Heading
        title="Studio Settings & Team Access"
        eyebrow="Studio Configuration"
        actions={
          <button form="settings" className="btn primary" disabled={saving}>
            Save Settings
          </button>
        }
      />
      <div className="actions">
        {['Branding & Numbering', 'Service Packages', 'Team & Role Views'].map(
          (label) => (
            <button
              className={'btn ' + (tab === label ? 'primary' : '')}
              key={label}
              onClick={() => {
                setTab(label);
                setMessage('');
              }}
            >
              {label}
            </button>
          ),
        )}
      </div>
      {message && <p role="status">{message}</p>}
      <form
        id="settings"
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          setMessage('');
          if (await run({ type: 'settings.save', settings: draft }))
            setMessage('Settings saved.');
        }}
      >
        {tab === 'Branding & Numbering' && (
          <>
            <Panel title="Studio Branding & Contact">
              <div className="grid gap-4 md:grid-cols-2">
                {(
                  [
                    ['name', 'Studio Name'],
                    ['contacts', 'Studio Contacts'],
                    ['email', 'Studio Email'],
                    ['address', 'Address'],
                  ] as const
                ).map(([key, label]) => (
                  <Field key={key} label={label}>
                    <input
                      required={key === 'name'}
                      type={key === 'email' ? 'email' : 'text'}
                      value={draft[key]}
                      onChange={(e) => set({ [key]: e.target.value })}
                    />
                  </Field>
                ))}
              </div>
            </Panel>
            <Panel title="Document Numbering & Default Terms">
              <div className="grid gap-4 md:grid-cols-2">
                {(
                  [
                    ['estimatePrefix', 'Estimate Prefix'],
                    ['orderPrefix', 'Order Form Prefix'],
                    ['receiptPrefix', 'Receipt Prefix'],
                    ['billPrefix', 'Final Bill Prefix'],
                  ] as const
                ).map(([key, label]) => (
                  <Field label={label} key={key}>
                    <input
                      required
                      maxLength={32}
                      value={draft[key]}
                      onChange={(e) => set({ [key]: e.target.value })}
                    />
                  </Field>
                ))}
              </div>
              <Field label="Default Estimate & Order Terms">
                <textarea
                  value={draft.terms}
                  onChange={(e) => set({ terms: e.target.value })}
                />
              </Field>
            </Panel>
          </>
        )}
        {tab === 'Service Packages' && (
          <Panel
            title="Service Packages"
            action={
              <button
                type="button"
                className="btn"
                onClick={() =>
                  set({
                    packages: [
                      ...draft.packages,
                      { id: uid(), name: '', price: 0 },
                    ],
                  })
                }
              >
                Add Package
              </button>
            }
          >
            <p>Package updates apply to future estimates.</p>
            {draft.packages.map((p) => (
              <div
                className="grid items-end gap-3 border-t border-line pt-3 md:grid-cols-[1fr_1fr_auto_auto]"
                key={p.id}
              >
                <Field label="Package name">
                  <input
                    required
                    value={p.name}
                    onChange={(e) =>
                      set({
                        packages: draft.packages.map((x) =>
                          x.id === p.id ? { ...p, name: e.target.value } : x,
                        ),
                      })
                    }
                  />
                </Field>
                <Field label="Package price (₹)">
                  <input
                    type="number"
                    required
                    min="0"
                    step=".01"
                    value={p.price}
                    onChange={(e) =>
                      set({
                        packages: draft.packages.map((x) =>
                          x.id === p.id
                            ? { ...p, price: Number(e.target.value) }
                            : x,
                        ),
                      })
                    }
                  />
                </Field>
                <div className="md:col-span-full">
                  <DeliverablesEditor
                    value={p.deliverableSelections ?? []}
                    onChange={(items) =>
                      set({
                        packages: draft.packages.map((x) =>
                          x.id === p.id
                            ? { ...p, deliverableSelections: items }
                            : x,
                        ),
                      })
                    }
                  />
                </div>
                {data.settings.packages.some((x) => x.id === p.id) && (
                  <Action to={'/estimates/new?package=' + p.id}>
                    Use in New Estimate
                  </Action>
                )}
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    set({
                      packages: draft.packages.filter((x) => x.id !== p.id),
                    })
                  }
                >
                  Remove
                </button>
              </div>
            ))}
          </Panel>
        )}
        {tab === 'Team & Role Views' && (
          <Panel
            title="Team & Access"
            action={
              <button
                className="btn"
                type="button"
                onClick={() =>
                  set({
                    team: [
                      ...draft.team,
                      { id: uid(), name: '', role: 'Editor' },
                    ],
                  })
                }
              >
                Add Team Member
              </button>
            }
          >
            <p>
              Editors can update their assigned selections and designs. Owner
              approval is required for print and delivery.
            </p>
            {draft.team.map((member) => (
              <div
                key={member.id}
                className="grid items-end gap-3 md:grid-cols-[1fr_1fr_auto]"
              >
                <Field label="Name">
                  <input
                    required
                    value={member.name}
                    onChange={(e) =>
                      set({
                        team: draft.team.map((x) =>
                          x.id === member.id
                            ? { ...x, name: e.target.value }
                            : x,
                        ),
                      })
                    }
                  />
                </Field>
                <Field label="Role">
                  <select
                    value={member.role}
                    onChange={(e) =>
                      set({
                        team: draft.team.map((x) =>
                          x.id === member.id
                            ? { ...x, role: e.target.value }
                            : x,
                        ),
                      })
                    }
                  >
                    <option>Owner</option>
                    <option>Editor</option>
                    <option>Freelancer</option>
                  </select>
                </Field>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    set({ team: draft.team.filter((x) => x.id !== member.id) })
                  }
                >
                  Remove
                </button>
              </div>
            ))}
          </Panel>
        )}
      </form>
      {tab === 'Team & Role Views' && <EditorAccess />}
    </>
  );
}

function EditorAccess() {
  const { data } = useStudio();
  const [accounts, setAccounts] = useState<
    { email: string; memberId: string }[]
  >([]);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void studioRequest<typeof accounts>('editors', undefined, controller.signal)
      .then(setAccounts)
      .catch(() => {
        if (!controller.signal.aborted)
          setError('Could not load editor accounts.');
      });
    return () => controller.abort();
  }, [reload]);
  const available = data.settings.team.filter(
    (m) => m.role === 'Editor' && !accounts.some((a) => a.memberId === m.id),
  );
  async function revoke(email: string) {
    if (!window.confirm('Revoke Studio sign-in for this editor?')) return;
    setBusy(true);
    setError('');
    try {
      await studioRequest('editors/revoke', { email });
      setAccounts((current) => current.filter((a) => a.email !== email));
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Could not revoke access.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel
      title="Editor Sign-in"
      action={
        <button
          className="btn"
          type="button"
          disabled={!available.length || busy}
          onClick={() => {
            setOpen(true);
            setError('');
          }}
        >
          Grant Editor Access
        </button>
      }
    >
      {!available.length && (
        <p>Save a team member with the Editor role to enable editor sign-in.</p>
      )}
      {error && !open && (
        <p role="alert">
          {error}{' '}
          <button
            type="button"
            className="underline"
            onClick={() => {
              setError('');
              setReload((n) => n + 1);
            }}
          >
            Refresh
          </button>
        </p>
      )}
      <Rows
        head={['Team member', 'Email', 'Action']}
        rows={accounts.map((a) => [
          data.settings.team.find((m) => m.id === a.memberId)?.name ??
            'Former editor',
          a.email,
          <button
            className="btn"
            disabled={busy}
            onClick={() => void revoke(a.email)}
          >
            Revoke Access
          </button>,
        ])}
      />
      {open && (
        <Dialog
          title="Grant Editor Access"
          onClose={() => {
            if (!busy) setOpen(false);
          }}
        >
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              const form = e.currentTarget,
                fields = new FormData(form);
              setBusy(true);
              setError('');
              try {
                const account = await studioRequest<(typeof accounts)[number]>(
                  'editors',
                  {
                    email: fields.get('email'),
                    memberId: fields.get('member'),
                    password: fields.get('password'),
                  },
                );
                form.reset();
                setAccounts([...accounts, account]);
                setOpen(false);
              } catch (cause) {
                setError(
                  cause instanceof Error
                    ? cause.message
                    : 'Could not grant access.',
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            <Field label="Editor">
              <select name="member" required>
                {available.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Editor email">
              <input name="email" type="email" required />
            </Field>
            <Field label="Initial password">
              <input
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={256}
                required
              />
            </Field>
            <p className="quiet">
              Share the initial password privately with the assigned editor.
            </p>
            {error && <p role="alert">{error}</p>}
            <button className="btn primary" disabled={busy}>
              Create Editor Sign-in
            </button>
          </form>
        </Dialog>
      )}
    </Panel>
  );
}
