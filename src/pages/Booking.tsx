import { Tabs } from '../components/controls/Fields';
import { Button, Input, Checkbox } from '../components/controls/Fields';
import {
  Combobox,
  Option,
  DatePicker,
  Select,
  TimePicker,
} from '../components/controls';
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
  DialogActions,
  Field,
  Heading,
  Metric,
  Missing,
  Panel,
  Rows,
} from '../components/ui';
import PaymentDialog from '../components/PaymentDialog';
import { useStudio } from '../data/store';
import {
  dateLabel,
  expensesFor,
  expensesPaid,
  money,
  netReceived,
  onMilestone,
  outstanding,
  scheduleLabel,
  today,
  type Booking,
  type Delivery,
  type Shoot,
} from '../data/model';

const stages: Delivery['stage'][] = [
  'In editing',
  'Selections ready',
  'Design sent',
  'Approved',
  'Printing',
  'Delivered',
];
export function DeliveryList({ booking }: { booking: Booking }) {
  const { data, run, role, clearError } = useStudio();
  const [active, setActive] = useState<Delivery>();
  const [error, setError] = useState('');
  async function saveDelivery(value: Delivery) {
    const result = await run({
      type: 'delivery.update',
      bookingId: booking.id,
      id: value.id,
      owner: value.owner,
      due: value.due,
      selected: value.selected,
      stage: value.stage,
    });
    if (result) setActive(undefined);
  }
  return (
    <>
      <Rows
        head={['Deliverable', 'Owner / Due', 'Selections', 'Status', 'Action']}
        rows={booking.deliverables.map((d) => [
          d.name,
          d.owner + ' · ' + dateLabel(d.due),
          d.selected,
          <Chip>{d.stage}</Chip>,
          <Button
            disabled={
              booking.status !== 'Confirmed' ||
              (role === 'editor' && stages.indexOf(d.stage) > 2)
            }
            className="btn"
            onClick={() => {
              clearError();
              setActive(d);
              setError('');
            }}
          >
            Update Delivery
          </Button>,
        ])}
      />
      {active && (
        <Dialog title={active.name} onClose={() => setActive(undefined)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const selected = Number(f.get('selected'));
              const stage = String(f.get('stage')) as Delivery['stage'];
              if (stage === 'Selections ready' && selected < 1) {
                setError(
                  'Record at least one photo selection before continuing.',
                );
                return;
              }
              saveDelivery({
                ...active,
                owner:
                  role === 'editor' ? active.owner : String(f.get('owner')),
                due: role === 'editor' ? active.due : String(f.get('due')),
                stage,
                selected,
              });
            }}
          >
            <Field label="Selected photos">
              <Input
                name="selected"
                type="number"
                min="0"
                step="1"
                required
                defaultValue={active.selected}
              />
            </Field>
            {role === 'owner' && (
              <>
                <Field label="Owner">
                  <Combobox name="owner" defaultValue={active.owner}>
                    <Option value="">Unassigned</Option>
                    {data.settings.team.map((m) => (
                      <Option key={m.id}>{m.name}</Option>
                    ))}
                  </Combobox>
                </Field>
                <Field label="Due date">
                  <DatePicker name="due" defaultValue={active.due} />
                </Field>
              </>
            )}
            <Field label="Delivery status">
              <Select name="stage" defaultValue={active.stage}>
                {stages
                  .filter(
                    (_, i) =>
                      i >= stages.indexOf(active.stage) &&
                      i <= stages.indexOf(active.stage) + 1 &&
                      (role === 'owner' || i <= 2),
                  )
                  .map((s) => (
                    <Option key={s}>{s}</Option>
                  ))}
              </Select>
            </Field>
            {error && <p role="alert">{error}</p>}
            <DialogActions>
              <Button className="btn primary">Save Delivery</Button>
            </DialogActions>
          </form>
        </Dialog>
      )}
    </>
  );
}
export function DeliveryPage() {
  const { data, role } = useStudio();
  return (
    <>
      <Heading
        title="Editing & Delivery"
        eyebrow="Selections, Albums & Films"
      />
      {data.bookings
        .filter((b) => b.status !== 'Cancelled')
        .map((b) => (
          <Panel
            key={b.id}
            title={
              role === 'editor'
                ? 'Assigned Deliveries'
                : data.clients.find((c) => c.id === b.clientId)?.name
            }
            action={
              role === 'owner' && (
                <Action to={'/bookings/' + b.id + '?tab=activity'}>
                  Activity History
                </Action>
              )
            }
          >
            <DeliveryList booking={b} />
          </Panel>
        ))}
      {!data.bookings.some((b) => b.status !== 'Cancelled') && (
        <Panel title="No deliveries yet">
          {role === 'owner' ? (
            <Action to="/bookings">Open Bookings</Action>
          ) : (
            <p>There are no deliveries assigned to you.</p>
          )}
        </Panel>
      )}
    </>
  );
}
type Change = 'Reschedule' | 'Revise Coverage' | 'Cancel Booking';
function ChangeDialog({
  booking,
  change,
  onClose,
}: {
  booking: Booking;
  change: Change;
  onClose: () => void;
}) {
  const { run } = useStudio();
  const [eventId, setEventId] = useState(booking.events[0]?.id ?? '');
  const original = booking.events.find((e) => e.id === eventId);
  const [draft, setDraft] = useState<Partial<Shoot>>({});
  const [reason, setReason] = useState('');
  const updated = original && { ...original, ...draft };
  return (
    <Dialog
      size={change === 'Reschedule' ? 'wide' : 'default'}
      title={change}
      onClose={onClose}
    >
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (change !== 'Cancel Booking' && !updated) return;
          const payload =
            change === 'Cancel Booking'
              ? { kind: 'cancel' as const }
              : change === 'Reschedule'
                ? {
                    kind: 'schedule' as const,
                    eventId,
                    date: updated!.date,
                    start: updated!.start,
                    end: updated!.end,
                    endDate: updated!.endDate,
                    venue: updated!.venue,
                  }
                : {
                    kind: 'coverage' as const,
                    eventId,
                    coverage: updated!.coverage,
                  };
          if (
            await run({
              type: 'booking.change',
              id: booking.id,
              change: payload,
              reason,
            })
          )
            onClose();
        }}
      >
        {change !== 'Cancel Booking' && original && updated && (
          <>
            <Field label="Event">
              <Select
                value={eventId}
                onValueChange={(selectedValue) => {
                  setEventId(selectedValue);
                  setDraft({});
                }}
              >
                {booking.events.map((e) => (
                  <Option value={e.id} key={e.id}>
                    {e.name}
                  </Option>
                ))}
              </Select>
            </Field>
            {change === 'Reschedule' ? (
              <div className="grid grid-cols-2 gap-3">
                <Field label="New date">
                  <DatePicker
                    required
                    value={updated.date}
                    onValueChange={(selectedValue) =>
                      setDraft({ ...draft, date: selectedValue })
                    }
                  />
                </Field>
                <Field label="New venue">
                  <Input
                    value={updated.venue}
                    onChange={(e) =>
                      setDraft({ ...draft, venue: e.target.value })
                    }
                  />
                </Field>
                <Field label="New start time">
                  <TimePicker
                    required

                    value={updated.start}
                    onValueChange={(selectedValue) =>
                      setDraft({ ...draft, start: selectedValue })
                    }
                  />
                </Field>
                <Field label="New end time">
                  <TimePicker
                    required

                    value={updated.end}
                    onValueChange={(selectedValue) =>
                      setDraft({ ...draft, end: selectedValue })
                    }
                  />
                </Field>
                <Field label="New end date (optional)">
                  <DatePicker
                    min={updated.date}
                    value={updated.endDate ?? ''}
                    onValueChange={(selectedValue) =>
                      setDraft({ ...draft, endDate: selectedValue })
                    }
                  />
                </Field>
              </div>
            ) : (
              <fieldset className="actions">
                <legend>New coverage</legend>
                {['Photography', 'Video', 'Drone'].map((name) => (
                  <label key={name} className="flex gap-2">
                    <Checkbox
                      checked={updated.coverage.includes(name)}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          coverage: e.target.checked
                            ? [...updated.coverage, name]
                            : updated.coverage.filter((s) => s !== name),
                        })
                      }
                    />
                    {name}
                  </label>
                ))}
              </fieldset>
            )}
          </>
        )}
        <Field label="Reason">
          <Input
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <div className="panel">
            <h3>Before</h3>
            <p>
              {change === 'Cancel Booking'
                ? booking.status
                : change === 'Reschedule'
                  ? dateLabel(original?.date ?? '') +
                    ' · ' +
                    original?.start +
                    ' · ' +
                    original?.venue
                  : original?.coverage.join(', ')}
            </p>
          </div>
          <div className="panel">
            <h3>After</h3>
            <p>
              {change === 'Cancel Booking'
                ? 'Cancelled · removed from active calendar'
                : change === 'Reschedule'
                  ? dateLabel(updated?.date ?? '') +
                    ' · ' +
                    updated?.start +
                    ' · ' +
                    updated?.venue
                  : updated?.coverage.join(', ')}
            </p>
          </div>
        </div>
        {updated?.start &&
          updated.end &&
          (!updated.endDate || updated.endDate === updated.date) &&
          updated.start >= updated.end && (
            <p role="alert">End time must be after start time.</p>
          )}
        <DialogActions>
          <Button className="btn primary">Confirm Change</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
export default function BookingDetails() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const { data, run } = useStudio();
  const nav = useNavigate();
  const booking = data.bookings.find((b) => b.id === id);
  const client = data.clients.find((c) => c.id === booking?.clientId);
  const [pay, setPay] = useState(params.has('payment'));
  const [change, setChange] = useState<Change>();
  const tab = params.get('tab') ?? 'overview';
  if (!booking || !client) return <Missing label="Booking not found" />;
  const b = booking;
  const nextEvent = [...b.events]
    .filter((event) => event.date >= today())
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))[0];
  const lead = data.leads.find((item) => item.estimateId === b.estimateId);
  const order = data.documents.find((d) => d.id === b.orderId);
  const payments = data.payments.filter((p) => p.bookingId === id);
  const expenses = data.expenses.filter((e) => e.bookingId === id);
  async function issueBill() {
    const result = await run({ type: 'bill.issue', id: b.id });
    if (result?.id) nav('/documents/' + result.id);
  }
  return (
    <>
      <div className="actions">
        <Link to="/bookings" className="text-accent">
          Back to Bookings
        </Link>
        <Link to={'/estimates/' + b.estimateId} className="text-accent">
          View Estimate
        </Link>
        {lead && (
          <Link to={'/enquiries?lead=' + lead.id} className="text-accent">
            View Enquiry
          </Link>
        )}
      </div>
      <Heading
        title={client.name}
        eyebrow={b.status + ' Booking · ' + order?.number}
      />
      <p>
        {[
          client.couple !== client.name ? client.couple : '',
          client.phone,
          'Package: ' + money(b.total),
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Metric
          title="Booking status"
          value={b.status}
          detail={order?.number}
        />
        <Metric
          title="Next event"
          value={nextEvent ? dateLabel(nextEvent.date) : 'No upcoming event'}
          detail={nextEvent?.name}
        />
        <Metric
          title="Balance to collect"
          value={money(outstanding(data, b))}
          detail={'Received ' + money(netReceived(data, b.id))}
        />
      </div>
      <div className="actions">
        {b.status === 'Confirmed' &&
          (['Reschedule', 'Revise Coverage', 'Cancel Booking'] as const).map(
            (item) => (
              <Button
                key={item}
                className="btn"
                onClick={() => setChange(item)}
              >
                {item}
              </Button>
            ),
          )}
        <Button
          className={outstanding(data, b) > 0 ? 'btn primary' : 'btn'}
          onClick={() => setPay(true)}
        >
          Record Payment
        </Button>
        <Action
          to={'/documents/' + b.orderId}
          primary={outstanding(data, b) === 0}
        >
          View Order Form
        </Action>
        <Button className="btn" onClick={issueBill}>
          Issue Final Bill
        </Button>
      </div>
      <Tabs
        values={[
          ['overview', 'Overview & Schedule'],
          ['delivery', 'Editing & Delivery'],
          ['payments', 'Payments & Schedule'],
          ['activity', 'Activity & Documents'],
        ]}
        value={tab}
        onChange={(key) => setParams({ tab: key })}
        label="Booking sections"
        className="booking-tabs border-b border-line pb-3"
      />
      {tab === 'overview' && (
        <>
          <Panel
            title="Event Schedule & Crew"
            action={<Action to="/calendar">Open Calendar</Action>}
          >
            <Rows
              head={['Function', 'Schedule', 'Venue', 'Crew']}
              rows={b.events.map((e) => [
                <Link to={'/calendar/' + encodeURIComponent(e.id)}>
                  {e.name}
                </Link>,
                scheduleLabel(e),
                e.venue,
                e.crew.join(', ') || 'Unassigned',
              ])}
            />
          </Panel>
          <Panel
            title="Linked Expenses & Vendor Payables"
            action={
              <Action to={'/expenses?booking=' + id}>+ Add Expense</Action>
            }
          >
            <Rows
              head={['Vendor', 'Total', 'Paid', 'Payable']}
              rows={expenses.map((e) => [
                e.vendor,
                money(e.total),
                money(expensesPaid(e)),
                money(e.total - expensesPaid(e)),
              ])}
            />
            <div className="grid grid-cols-2 gap-3">
              <Metric
                title="Direct Expenses"
                value={money(expensesFor(data, b.id))}
              />
              <Metric
                title="Booking Profit"
                value={money(b.total - expensesFor(data, b.id))}
              />
            </div>
          </Panel>
        </>
      )}
      {tab === 'delivery' && (
        <Panel title="Editing & Delivery">
          <DeliveryList booking={b} />
          {b.status === 'Confirmed' &&
            b.deliverables.length > 0 &&
            b.deliverables.every((d) => d.stage === 'Delivered') && (
              <Button
                className="btn"
                onClick={() => void run({ type: 'booking.complete', id: b.id })}
              >
                Mark Booking Completed
              </Button>
            )}
        </Panel>
      )}
      {tab === 'payments' && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Metric title="Received" value={money(netReceived(data, b.id))} />
            <Metric title="Outstanding" value={money(outstanding(data, b))} />
          </div>
          <Panel title="Milestone Schedule">
            <Rows
              head={['Milestone', 'Agreed', 'Received', 'Remaining']}
              rows={b.milestones.map((m) => [
                m.label,
                money(m.amount),
                money(onMilestone(data, b.id, m.id)),
                money(m.amount - onMilestone(data, b.id, m.id)),
              ])}
            />
          </Panel>
          <Panel title="Payments & Receipts">
            <Rows
              head={['Date', 'Type', 'Amount', 'Receipt']}
              rows={payments.map((p) => [
                dateLabel(p.date),
                p.kind,
                money(p.amount),
                <Action to={'/documents/' + p.receiptId}>View Receipt</Action>,
              ])}
            />
          </Panel>
        </>
      )}
      {tab === 'activity' && (
        <Panel title="Activity & Documents">
          <ul className="list-inside list-disc">
            {b.activity.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
          <div className="actions">
            {data.documents
              .filter((d) => d.bookingId === id)
              .map((d) => (
                <Action key={d.id} to={'/documents/' + d.id}>
                  {d.number}
                </Action>
              ))}
          </div>
          <Action to={'/estimates/' + b.estimateId}>
            Accepted Estimate · V{b.version}
          </Action>
        </Panel>
      )}
      {pay && <PaymentDialog booking={b} onClose={() => setPay(false)} />}
      {change && (
        <ChangeDialog
          booking={b}
          change={change}
          onClose={() => setChange(undefined)}
        />
      )}
    </>
  );
}
