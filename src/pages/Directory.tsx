import { useState } from 'react';
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import {
  Action,
  Chip,
  Dialog,
  Field,
  Heading,
  Metric,
  Missing,
  Panel,
  Rows,
} from '../components/ui';
import { useStudio } from '../data/store';
import {
  dateLabel,
  money,
  netReceived,
  outstanding,
  quoteTotal,
  today,
} from '../data/model';

export function Clients() {
  const { data, run } = useStudio();
  const navigate = useNavigate();
  const [add, setAdd] = useState(false);
  const [query, setQuery] = useState('');
  const clients = data.clients.filter((c) =>
    [c.name, c.phone, c.address]
      .join(' ')
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <>
      <Heading
        title="Clients"
        eyebrow="Client Directory"
        actions={
          <button className="btn primary" onClick={() => setAdd(true)}>
            + New Client
          </button>
        }
      />
      <Panel>
        <Field label="Search clients">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name, mobile or city"
          />
        </Field>
        <Rows
          head={[
            'Client & Contact',
            'Linked Bookings',
            'Total Paid',
            'Outstanding',
          ]}
          filtered={!!query.trim()}
          emptyLabel="No clients yet."
          rows={clients.map((c) => {
            const bookings = data.bookings.filter((b) => b.clientId === c.id);
            return [
              <Link
                className="font-semibold hover:underline"
                to={'/clients/' + c.id}
              >
                {c.name}
                <small className="quiet block">
                  {c.phone} · {c.address}
                </small>
              </Link>,
              bookings.length,
              money(bookings.reduce((a, b) => a + netReceived(data, b.id), 0)),
              money(bookings.reduce((a, b) => a + outstanding(data, b), 0)),
            ];
          })}
        />
      </Panel>
      {add && (
        <Dialog title="New Client" onClose={() => setAdd(false)}>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const fields = new FormData(e.currentTarget);
              const result = await run({
                type: 'client.create',
                client: {
                  name: String(fields.get('name')),
                  phone: String(fields.get('phone')),
                  couple: String(fields.get('couple')),
                  address: String(fields.get('address')),
                },
              });
              if (result?.id) navigate('/clients/' + result.id);
            }}
          >
            <Field label="Client name">
              <input name="name" required />
            </Field>
            <Field label="Mobile number">
              <input name="phone" type="tel" />
            </Field>
            <Field label="Couple">
              <input name="couple" />
            </Field>
            <Field label="Address">
              <textarea name="address" />
            </Field>
            <button className="btn primary">Save Client</button>
          </form>
        </Dialog>
      )}
    </>
  );
}

export function ClientProfile() {
  const { id } = useParams();
  const { data } = useStudio();
  const c = data.clients.find((c) => c.id === id);
  if (!c) return <Missing label="Client not found" />;
  const bookings = data.bookings.filter((b) => b.clientId === id);
  const payments = data.payments.filter((p) =>
    bookings.some((b) => b.id === p.bookingId),
  );
  return (
    <>
      <Link to="/clients" className="text-accent">
        ← Back to Clients
      </Link>
      <Heading
        eyebrow="Client Record"
        title={c.name}
        actions={
          <Action to={'/estimates/new?client=' + id} primary>
            + New Booking for Client
          </Action>
        }
      />
      <p className="quiet">
        {c.phone} · {c.couple} · {c.address}
      </p>
      <div className="grid grid-cols-3 gap-3">
        <Metric
          title="Total Billed"
          value={money(
            bookings
              .filter((b) => b.status !== 'Cancelled')
              .reduce((a, b) => a + b.total, 0),
          )}
        />
        <Metric
          title="Paid"
          value={money(payments.reduce((a, p) => a + p.amount, 0))}
        />
        <Metric
          title="Outstanding"
          value={money(bookings.reduce((a, b) => a + outstanding(data, b), 0))}
        />
      </div>
      <Panel title="Linked Bookings">
        <Rows
          head={['Booking', 'Schedule', 'Balance due']}
          rows={bookings.map((b) => [
            <Action to={'/bookings/' + b.id}>
              {b.status} · {b.events[0]?.name ?? 'Booking'}
            </Action>,
            b.events.map((e) => dateLabel(e.date)).join(' · '),
            money(outstanding(data, b)),
          ])}
        />
      </Panel>
      <Panel title="Estimate History">
        <Rows
          head={['Estimate', 'Status', 'Total']}
          rows={data.quotes
            .filter((q) => q.clientId === id)
            .map((q) => [
              <Action to={'/estimates/' + q.id}>View Estimate</Action>,
              q.accepted ? 'Accepted' : 'Draft',
              money(quoteTotal(q.versions.at(-1)!)),
            ])}
        />
      </Panel>
      <Panel
        title="Payments"
        action={
          bookings[0] && (
            <Action
              to={'/bookings/' + bookings[0].id + '?tab=payments&payment=1'}
            >
              + Record Payment
            </Action>
          )
        }
      >
        <Rows
          head={['Date', 'Mode', 'Amount', 'Receipt']}
          rows={payments.map((p) => [
            dateLabel(p.date),
            p.mode,
            money(p.amount),
            <Action to={'/documents/' + p.receiptId}>View Receipt</Action>,
          ])}
        />
      </Panel>
    </>
  );
}

export function Enquiries() {
  const { data, run } = useStudio();
  const navigate = useNavigate();
  const [filter, setFilter] = useState('All Enquiries');
  const [params, setParams] = useSearchParams();
  const target = params.get('lead');
  const [linkedClient, setLinkedClient] = useState('');
  const [dialog, setDialog] = useState(false);
  const [followupId, setFollowupId] = useState<string>();
  const followup = data.leads.find((lead) => lead.id === followupId);
  const leads = data.leads
    .slice()
    .reverse()
    .filter((l) =>
      target
        ? l.id === target
        : filter === 'All Enquiries' || l.source === filter,
    );
  return (
    <>
      <Heading
        title="Enquiries & Follow-ups"
        eyebrow="Lead Tracking"
        actions={
          <button className="btn primary" onClick={() => setDialog(true)}>
            + Log Manual Enquiry
          </button>
        }
      />
      <Panel>
        <div className="actions">
          {['All Enquiries', 'Website', 'WhatsApp', 'Phone', 'Walk-in'].map(
            (tab) => (
              <button
                className={
                  'btn ' + (!target && filter === tab ? 'primary' : '')
                }
                aria-pressed={!target && filter === tab}
                key={tab}
                onClick={() => {
                  setFilter(tab);
                  if (target) setParams({});
                }}
              >
                {tab}
              </button>
            ),
          )}
        </div>
        <Rows
          head={[
            'Client & Source',
            'Requested Shoot',
            'Next Follow-up',
            'Status',
            'Action',
          ]}
          filtered={!!target || filter !== 'All Enquiries'}
          emptyLabel="No enquiries yet."
          rows={leads.map((lead) => {
            const c = data.clients.find((c) => c.id === lead.clientId);
            const q = data.quotes.find((q) => q.id === lead.estimateId);
            return [
              <Link to={'/clients/' + lead.clientId}>
                {c?.name}
                <small className="quiet block">
                  {lead.source} · {c?.phone}
                </small>
              </Link>,
              lead.request,
              <div className="grid gap-1">
                <span>{dateLabel(lead.followup)}</span>
                {lead.followupNote && (
                  <small className="quiet">{lead.followupNote}</small>
                )}
                {!q?.bookingId && (
                  <button
                    type="button"
                    className="justify-self-start text-xs text-accent underline"
                    onClick={() => setFollowupId(lead.id)}
                  >
                    Update Follow-up
                  </button>
                )}
              </div>,
              <Chip>
                {q?.bookingId
                  ? 'Converted'
                  : q
                    ? 'Quoted'
                    : lead.followup && lead.followup <= today()
                      ? 'Follow-up Due'
                      : 'New'}
              </Chip>,
              <div className="actions">
                <Action
                  to={
                    q?.bookingId
                      ? '/bookings/' + q.bookingId
                      : q
                        ? '/estimates/' + q.id
                        : '/estimates/new?client=' +
                          lead.clientId +
                          '&lead=' +
                          lead.id
                  }
                >
                  {q?.bookingId
                    ? 'Open Booking'
                    : q
                      ? 'View Estimate'
                      : 'Create Estimate'}
                </Action>
                {q?.bookingId && (
                  <Action to={'/estimates/' + q.id}>View Estimate</Action>
                )}
              </div>,
            ];
          })}
        />
      </Panel>
      {followup && (
        <Dialog
          title="Update Follow-up"
          onClose={() => setFollowupId(undefined)}
        >
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const values = new FormData(e.currentTarget);
              const result = await run({
                type: 'lead.followup',
                id: followup.id,
                followup: String(values.get('date')),
                note: String(values.get('note')),
              });
              if (!result) return;
              setFollowupId(undefined);
            }}
          >
            <Field label="Next follow-up date">
              <input
                name="date"
                type="date"
                defaultValue={followup.followup}
                required
              />
            </Field>
            <Field label="Follow-up note">
              <textarea name="note" defaultValue={followup.followupNote} />
            </Field>
            <button className="btn primary">Save Follow-up</button>
          </form>
        </Dialog>
      )}
      {dialog && (
        <Dialog title="Log Manual Enquiry" onClose={() => setDialog(false)}>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(
                e.currentTarget,
                (e.nativeEvent as SubmitEvent).submitter,
              );
              const clientId = String(f.get('clientId') || '') || undefined;
              const result = await run({
                type: 'lead.create',
                clientId,
                client: clientId
                  ? undefined
                  : {
                      name: String(f.get('name')),
                      phone: String(f.get('phone')),
                      couple: '',
                      address: String(f.get('city')),
                    },
                source: String(f.get('source')),
                request: String(f.get('request')),
                city: String(f.get('city') ?? ''),
                followup: String(f.get('date')),
              });
              if (!result) return;
              setDialog(false);
              if (f.get('convert'))
                navigate(
                  '/estimates/new?client=' +
                    result.clientId +
                    '&lead=' +
                    result.id,
                );
            }}
          >
            <Field label="Existing client">
              <select
                name="clientId"
                value={linkedClient}
                onChange={(e) => setLinkedClient(e.target.value)}
              >
                <option value="">Create new client</option>
                {data.clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            {!linkedClient && (
              <Field label="Client name">
                <input name="name" required />
              </Field>
            )}
            <div className="grid grid-cols-2 gap-3">
              {!linkedClient && (
                <>
                  <Field label="Mobile number">
                    <input type="tel" name="phone" required />
                  </Field>
                  <Field label="City">
                    <input name="city" />
                  </Field>
                </>
              )}
              <Field label="Enquiry source">
                <select name="source">
                  <option>WhatsApp</option>
                  <option>Phone</option>
                  <option>Walk-in</option>
                </select>
              </Field>
              <Field label="Next follow-up date">
                <input type="date" name="date" required />
              </Field>
            </div>
            <Field label="Requested shoot">
              <textarea name="request" required />
            </Field>
            <div className="actions">
              <button className="btn" type="submit">
                Save Enquiry
              </button>
              <button className="btn primary" name="convert" value="yes">
                Save &amp; Create Estimate
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
