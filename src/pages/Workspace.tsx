import { NumberInput } from '../components/controls/NumberInput';
import { numericDraftError } from '../data/numericInput';
import WorkspaceIcon from '../components/WorkspaceIcon';
import { Tabs } from '../components/controls/Fields';
import { Button, Input, Textarea } from '../components/controls/Fields';
import { Select, Option } from '../components/controls';
import { DeliverablesEditor } from '../components/DeliverablesEditor';
import { useState } from 'react';
import { portfolioUrl } from './SignIn';
import { Link } from 'react-router-dom';
import { Action, Field, Heading, Panel } from '../components/ui';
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
  const { data, role } = useStudio();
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
  const metrics = [
    {
      title: 'Upcoming shoots',
      value: shoots.length,
      icon: 'calendar',
      to: '/calendar',
    },
    {
      title: 'Follow-ups due',
      value: due.length,
      icon: 'inbox',
      to: '/enquiries',
    },
    {
      title: 'Received this month',
      value: money(received),
      icon: 'payment',
      to: '/payments',
    },
    {
      title: 'Outstanding payments',
      value: money(balances),
      icon: 'balance',
      to: '/payments',
    },
  ] as const;

  return (
    <div className="crm-dashboard">
      <Heading
        eyebrow={dateLabel(today())}
        title="Studio overview"
        actions={
          <Action to="/estimates/new" primary>
            + New estimate
          </Action>
        }
      />
      <nav className="crm-commands" aria-label="Quick actions">
        <Link to="/enquiries">
          <WorkspaceIcon name="inbox" />
          Open enquiries
        </Link>
        <Link to="/calendar">
          <WorkspaceIcon name="calendar" />
          Plan a shoot
        </Link>
        <Link to="/payments?new=1">
          <WorkspaceIcon name="payment" />
          Record payment
        </Link>
        {role === 'owner' && (
          <Link to="/media">
            <WorkspaceIcon name="photos" />
            Manage website photos
          </Link>
        )}
        <a href={portfolioUrl}>
          <WorkspaceIcon name="external" />
          Open public website
        </a>
      </nav>
      <section className="crm-metrics" aria-label="Business metrics">
        {metrics.map(({ title, value, icon, to }) => (
          <Link to={to} key={title} className={'crm-metric crm-metric-' + icon}>
            <span className="crm-metric-icon">
              <WorkspaceIcon name={icon} />
            </span>
            <span className="crm-metric-label">{title}</span>
            <strong>{value}</strong>
            <span className="crm-metric-arrow">
              <WorkspaceIcon name="arrow" />
            </span>
          </Link>
        ))}
      </section>
      <div className="crm-work">
        <section className="crm-priority" aria-labelledby="crm-follow-ups">
          <header>
            <div>
              <h2 id="crm-follow-ups">Follow-ups</h2>
              <p className="quiet">Enquiries due today or earlier</p>
            </div>
            <Action to="/enquiries">View enquiries</Action>
          </header>
          {due.length ? (
            <ul className="crm-followups">
              {[...due]
                .sort((a, b) => a.followup.localeCompare(b.followup))
                .slice(0, 5)
                .map((lead) => {
                  const name =
                    data.clients.find((client) => client.id === lead.clientId)
                      ?.name || 'Client';
                  const overdue = lead.followup < today();
                  return (
                    <li key={lead.id}>
                      <Link to={'/enquiries?lead=' + lead.id}>
                        <span className="crm-client-initial" aria-hidden="true">
                          {name[0]}
                        </span>
                        <span className="crm-client-name">
                          <strong>{name}</strong>
                          <small>{lead.source}</small>
                        </span>
                        <span
                          className={overdue ? 'crm-due is-overdue' : 'crm-due'}
                        >
                          {overdue ? dateLabel(lead.followup) : 'Due today'}
                        </span>
                        <WorkspaceIcon name="arrow" />
                      </Link>
                    </li>
                  );
                })}
            </ul>
          ) : (
            <p className="crm-empty">No follow-ups due.</p>
          )}
        </section>
        <section className="crm-activity" aria-labelledby="crm-operations">
          <h2 id="crm-operations">Schedule &amp; operations</h2>
          <div className="crm-operation">
            <header>
              <WorkspaceIcon name="calendar" />
              <h3>Upcoming shoots</h3>
              <Link to="/calendar">
                Calendar <span aria-hidden="true">↗</span>
              </Link>
            </header>
            {shoots.length ? (
              shoots.slice(0, 3).map((shoot) => (
                <Link
                  className="queue-link"
                  key={shoot.id}
                  to={'/calendar/' + shoot.id}
                >
                  <span>
                    <strong className="block">{shoot.name}</strong>
                    <small className="quiet">
                      {shoot.venue || 'Venue to confirm'}
                    </small>
                  </span>
                  <span className="text-right">
                    {dateLabel(shoot.date)}
                    <small className="quiet block">
                      {shoot.start || 'Time to confirm'}
                    </small>
                  </span>
                </Link>
              ))
            ) : (
              <p className="crm-empty">No upcoming shoots.</p>
            )}
          </div>
          <div className="crm-operation">
            <header>
              <WorkspaceIcon name="balance" />
              <h3>Outstanding payments</h3>
              <Link to="/payments?new=1">
                Record <span aria-hidden="true">↗</span>
              </Link>
            </header>
            {balanceBookings.length ? (
              balanceBookings.slice(0, 3).map((booking) => (
                <Link
                  className="queue-link"
                  key={booking.id}
                  to={'/bookings/' + booking.id + '?tab=payments'}
                >
                  <span>
                    <strong className="block">
                      {
                        data.clients.find(
                          (client) => client.id === booking.clientId,
                        )?.name
                      }
                    </strong>
                    <small className="quiet">
                      {
                        data.documents.find(
                          (document) => document.id === booking.orderId,
                        )?.number
                      }
                    </small>
                  </span>
                  <strong className="tabular-nums">
                    {money(outstanding(data, booking))}
                  </strong>
                </Link>
              ))
            ) : (
              <p className="crm-empty">All client balances are settled.</p>
            )}
          </div>
          <div className="crm-operation">
            <header>
              <WorkspaceIcon name="delivery" />
              <h3>Editing &amp; delivery</h3>
              <Link to="/delivery">
                Queue <span aria-hidden="true">↗</span>
              </Link>
            </header>
            {deliveries.length ? (
              deliveries.slice(0, 3).map(({ b, d }) => (
                <Link
                  className="queue-link"
                  key={b.id + d.id}
                  to={'/bookings/' + b.id + '?tab=delivery'}
                >
                  <span>
                    <strong className="block">{d.name}</strong>
                    <small className="quiet">
                      {
                        data.clients.find((client) => client.id === b.clientId)
                          ?.name
                      }
                    </small>
                  </span>
                  <span className="status-chip status-pending">{d.stage}</span>
                </Link>
              ))
            ) : (
              <p className="crm-empty">No delivery work pending.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export function StudioSettings() {
  const { data, run, saving } = useStudio();
  const [draft, setDraft] = useState(data.settings);
  const [packagePrices, setPackagePrices] = useState<Record<string, string>>(
    {},
  );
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
          <Button form="settings" className="btn primary" disabled={saving}>
            Save Settings
          </Button>
        }
      />
      <Tabs
        values={[
          'Branding & Numbering',
          'Service Packages',
          'Team & Role Views',
        ]}
        value={tab}
        onChange={(label) => {
          setTab(label);
          setMessage('');
        }}
        label="Settings sections"
      />
      {message && <p role="status">{message}</p>}
      <form
        id="settings"
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          setMessage('');
          const packages = draft.packages.map((item) => ({
            ...item,
            price: Number(packagePrices[item.id] ?? item.price),
          }));
          if (
            draft.packages.some((item) => {
              const price = packagePrices[item.id];
              return (
                price !== undefined &&
                (!price || numericDraftError(price, { decimals: 2 }))
              );
            })
          ) {
            setTab('Service Packages');
            setMessage('Enter a valid price for each service package.');
            return;
          }
          if (
            await run({
              type: 'settings.save',
              settings: { ...draft, packages },
            })
          )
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
                    <Input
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
                    <Input
                      required
                      maxLength={32}
                      value={draft[key]}
                      onChange={(e) => set({ [key]: e.target.value })}
                    />
                  </Field>
                ))}
              </div>
              <Field label="Default Estimate & Order Terms">
                <Textarea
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
              <Button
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
              </Button>
            }
          >
            <p>Package updates apply to future estimates.</p>
            {draft.packages.map((p) => (
              <div
                className="grid items-end gap-3 border-t border-line pt-3 md:grid-cols-[1fr_1fr_auto_auto]"
                key={p.id}
              >
                <Field label="Package name">
                  <Input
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
                  <NumberInput
                    required
                    decimals={2}
                    value={packagePrices[p.id] ?? String(p.price)}
                    onChange={(event) => {
                      const value = event.target.value;
                      setPackagePrices((prices) => ({
                        ...prices,
                        [p.id]: value,
                      }));
                      setMessage('');
                    }}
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
                <Button
                  type="button"
                  className="btn"
                  onClick={() =>
                    set({
                      packages: draft.packages.filter((x) => x.id !== p.id),
                    })
                  }
                >
                  Remove
                </Button>
              </div>
            ))}
          </Panel>
        )}
        {tab === 'Team & Role Views' && (
          <Panel
            title="Team & Access"
            action={
              <Button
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
              </Button>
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
                  <Input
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
                  <Select
                    value={member.role}
                    onValueChange={(selectedValue) =>
                      set({
                        team: draft.team.map((x) =>
                          x.id === member.id
                            ? { ...x, role: selectedValue }
                            : x,
                        ),
                      })
                    }
                  >
                    <Option>Owner</Option>
                    <Option>Editor</Option>
                    <Option>Freelancer</Option>
                  </Select>
                </Field>
                <Button
                  type="button"
                  className="btn"
                  onClick={() =>
                    set({ team: draft.team.filter((x) => x.id !== member.id) })
                  }
                >
                  Remove
                </Button>
              </div>
            ))}
          </Panel>
        )}
      </form>
    </>
  );
}
