import { useAccount } from '../data/account';
import { useConfirmation } from '../data/confirmation';
import { BookingOperations } from './BookingOperations';
import { eventTimingError } from '../data/timeInput';
import { ProjectProfit } from './Reports';
import TeamPayments from './TeamPayments';
import { Staffing } from '../components/Staffing';
import { Crew } from './Assignments';
import { businessDay, useQuery } from '../data/directory';
import { crewText, type Assignment } from '../data/work';
import { JobLinks } from './Editing';
import { Tabs } from '../components/controls/Fields';
import { Button, Input, Checkbox } from '../components/controls/Fields';
import { Option, DatePicker, Select, TimePicker } from '../components/controls';
import { useState } from 'react';
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import {
  Action,
  Dialog,
  DialogActions,
  Field,
  Heading,
  Metric,
  Missing,
  Panel,
  Rows,
} from '../components/ui';
import { Billing } from './Billing';
import { splits, estimatePaymentTriggers, toPaise } from '../data/model';
import { useStudio } from '../data/store';
import {
  compareSchedules,
  dateLabel,
  expensesFor,
  expensesPaid,
  money,
  netReceived,
  onMilestone,
  outstanding,
  scheduleDateLabel,
  scheduleLabel,
  scheduleTimeLabel,
  type Booking,
  type Shoot,
} from '../data/model';

type Change = 'Reschedule' | 'Revise Coverage' | 'Cancel Booking';
function ChangeDialog({
  booking,
  clientName,
  change,
  onClose,
}: {
  booking: Booking;
  clientName: string;
  change: Change;
  onClose: () => void;
}) {
  const { run, saving } = useStudio();
  const { notify } = useAccount();
  const [eventId, setEventId] = useState(booking.events[0]?.id ?? '');
  const original = booking.events.find((e) => e.id === eventId);
  const [draft, setDraft] = useState<Partial<Shoot>>({});
  const [reason, setReason] = useState('');
  const preview = useQuery<{ items: Assignment[] }>(
    'assignments/project/' + booking.id,
  );
  const updated = original && { ...original, ...draft };
  const timingError =
    change === 'Reschedule' && updated ? eventTimingError(updated) : undefined;
  return (
    <Dialog
      size={change === 'Reschedule' ? 'wide' : 'default'}
      title={change}
      subtitle={clientName}
      busyLabel={
        change === 'Cancel Booking'
          ? 'Cancelling booking…'
          : 'Saving booking change…'
      }
      onClose={onClose}
    >
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if ((change !== 'Cancel Booking' && !updated) || timingError) return;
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
          ) {
            notify({
              kind: 'success',
              text:
                change === 'Cancel Booking'
                  ? 'Booking cancelled.'
                  : 'Booking updated.',
            });
            onClose();
          }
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
              <div className="grid gap-3 sm:grid-cols-2">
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
                <Field label="New start time (optional)">
                  <TimePicker
                    value={updated.start}
                    onValueChange={(selectedValue) =>
                      setDraft({ ...draft, start: selectedValue })
                    }
                  />
                </Field>
                <Field label="New end time (optional)">
                  <TimePicker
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
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="panel">
            <h3>Before</h3>
            <p>
              {change === 'Cancel Booking'
                ? booking.status
                : change === 'Reschedule'
                  ? original &&
                    [scheduleLabel(original), original.venue]
                      .filter(Boolean)
                      .join(' · ')
                  : original?.coverage.join(', ')}
            </p>
          </div>
          <div className="panel">
            <h3>After</h3>
            <p>
              {change === 'Cancel Booking'
                ? 'Cancelled · removed from active calendar'
                : change === 'Reschedule'
                  ? updated &&
                    [scheduleLabel(updated), updated.venue]
                      .filter(Boolean)
                      .join(' · ')
                  : updated?.coverage.join(', ')}
            </p>
          </div>
        </div>
        {timingError && (
          <p role="alert">
            {timingError === 'end-date'
              ? 'Choose an end date on or after the event date.'
              : 'Choose a later end time or set a later end date.'}
          </p>
        )}
        <DialogActions>
          <div className="text-sm text-muted">
            {change !== 'Revise Coverage' && (
              <p>
                Affected crew ·{' '}
                {preview.error ||
                  (!preview.data
                    ? 'Checking…'
                    : (change === 'Reschedule' && original
                        ? [original]
                        : booking.events
                      )
                        .map(
                          (e) =>
                            e.name +
                            ' · ' +
                            crewText(
                              preview.data!.items.filter(
                                (a) => a.status !== 'Completed',
                              ),
                              e,
                            ),
                        )
                        .join(' / '))}
              </p>
            )}
          </div>
          <Button
            disabled={
              !!timingError ||
              (change !== 'Revise Coverage' &&
                (preview.loading || !!preview.error))
            }
            className={
              change === 'Cancel Booking'
                ? 'btn security-danger'
                : 'btn primary'
            }
          >
            {saving
              ? 'Saving…'
              : change === 'Cancel Booking'
                ? 'Cancel booking'
                : 'Confirm Change'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
export default function BookingDetails() {
  const confirm = useConfirmation();
  const { notify } = useAccount();
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const { data, run, role } = useStudio();
  const nav = useNavigate();
  const booking = data.bookings.find((b) => b.id === id);
  const client = data.clients.find((c) => c.id === booking?.clientId);
  const [pay, setPay] = useState(params.has('payment'));
  const [change, setChange] = useState<Change>();
  const [timing, setTiming] = useState(false);
  const tab = params.get('tab') ?? 'overview';
  const roster = useQuery<{ items: Assignment[] }>(
    'assignments/project/' +
      id +
      '?tab=' +
      tab +
      '&version=' +
      encodeURIComponent(booking?.activity.length || 0),
  );
  if (!booking || !client) return <Missing label="Booking not found" />;
  const b = booking;
  const scheduledEvents = [...b.events].sort(compareSchedules);
  const currentDay = businessDay();
  const nextEvent = scheduledEvents.find(
    (event) => event.date && (event.endDate || event.date) >= currentDay,
  );
  const lead = data.leads.find((item) => item.estimateId === b.estimateId);
  const order = data.documents.find((d) => d.id === b.orderId);
  const received = netReceived(data, b.id);
  const progress = b.total
    ? Math.min(100, Math.floor((toPaise(received) * 100) / toPaise(b.total)))
    : 100;
  const timings =
    data.finance?.filter((e) => e.type === 'timing' && e.project === b.id) ??
    [];
  const payments = data.payments.flatMap((p) => {
    const lines = splits(p).filter((s) => s.project === b.id);
    return lines.length
      ? [{ ...p, applied: lines.reduce((sum, s) => sum + s.paise, 0) / 100 }]
      : [];
  });
  const expenses = data.expenses.filter((e) => e.bookingId === id);
  const bill = data.documents
    .filter((d) => d.bookingId === b.id && d.kind === 'Final Bill')
    .at(-1);
  const currentBill =
    bill && !data.finance?.some((e) => e.type === 'void' && e.doc === bill.id)
      ? bill
      : undefined;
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
        <Link
          to={
            (b.acceptedOn ? '/estimates/structured/' : '/estimates/') +
            b.estimateId
          }
          className="text-accent"
        >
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
        eyebrow={b.status + ' Booking' + (order ? ' · ' + order.number : '')}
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
          value={nextEvent ? scheduleDateLabel(nextEvent) : 'No upcoming event'}
          detail={
            nextEvent &&
            [nextEvent.name, scheduleTimeLabel(nextEvent)]
              .filter(Boolean)
              .join(' · ')
          }
        />
        <Metric
          title={
            b.status === 'Cancelled'
              ? 'Unsettled balance'
              : 'Balance to collect'
          }
          value={money(outstanding(data, b))}
          detail={'Received ' + money(netReceived(data, b.id))}
        />
      </div>
      <div className="actions">
        {!b.acceptedOn &&
          b.status === 'Confirmed' &&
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
        {currentBill ? (
          <Action to={'/documents/' + currentBill.id}>View Final Bill</Action>
        ) : (
          <Button className="btn" onClick={issueBill}>
            Issue Final Bill
          </Button>
        )}
      </div>
      <Tabs
        values={[
          ['overview', 'Overview & Schedule'],
          ['crew', 'Crew'],
          ['delivery', 'Editing & Delivery'],
          ['payments', 'Payments & Schedule'],
          ...(role === 'owner' ? [['costs', 'Team costs'] as const] : []),
          ['activity', 'Activity & Documents'],
        ]}
        value={tab}
        onChange={(key) => setParams({ tab: key })}
        label="Booking sections"
        className="booking-tabs border-b border-line pb-3"
      />
      {tab === 'costs' && role === 'owner' && (
        <TeamPayments project={b.id}>
          <ProjectProfit id={b.id} />
        </TeamPayments>
      )}
      {(tab === 'overview' || tab === 'crew') && (
        <Staffing
          booking={b}
          items={roster.loading ? undefined : roster.data?.items}
          error={roster.error}
        />
      )}
      {tab === 'crew' && (
        <Crew
          changed={roster.reload}
          scope={{ projectId: b.id }}
          allow={b.status === 'Confirmed'}
        />
      )}
      {tab === 'overview' && (
        <>
          {b.acceptedOn && (
            <BookingOperations
              quoteId={b.estimateId}
              version={b.version}
              changed={roster.reload}
            />
          )}
          <Panel
            title="Event Schedule & Crew"
            action={<Action to="/calendar">Open Calendar</Action>}
          >
            <Rows
              head={['Function', 'Schedule', 'Venue', 'Crew']}
              rows={scheduledEvents.map((e) => [
                <Link to={'/calendar/' + encodeURIComponent(e.id)}>
                  {e.name}
                </Link>,
                scheduleLabel(e),
                e.venue,
                roster.error ||
                  (!roster.data ? 'Checking…' : crewText(roster.data.items, e)),
              ])}
            />
          </Panel>
          <Panel
            title="Linked Expenses & Vendor Payables"
            action={<Action to={'/expenses?booking=' + id}>Add Expense</Action>}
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
                title="Revenue less vendor expenses"
                value={money(b.total - expensesFor(data, b.id))}
              />
            </div>
          </Panel>
        </>
      )}
      {tab === 'delivery' && (
        <Panel title="Editing & Delivery">
          <JobLinks bookingId={b.id} />
          {b.status === 'Confirmed' &&
            b.deliverables.length > 0 &&
            b.deliverables.every((d) => d.stage === 'Delivered') && (
              <Button
                className="btn"
                onClick={() =>
                  confirm({
                    title: 'Mark booking complete?',
                    description:
                      'All deliverables are marked delivered. This action changes the booking status to Completed.',
                    confirmLabel: 'Complete booking',
                    busyLabel: 'Completing booking…',
                    icon: 'check',
                    details: [
                      { label: 'Client', value: client.name },
                      { label: 'Deliverables', value: b.deliverables.length },
                    ],
                    onConfirm: async () => {
                      if (await run({ type: 'booking.complete', id: b.id }))
                        notify({ kind: 'success', text: 'Booking completed.' });
                      else
                        throw new Error(
                          'The booking could not be completed. Check the booking status and try again.',
                        );
                    },
                  })
                }
              >
                Mark Booking Completed
              </Button>
            )}
        </Panel>
      )}
      {tab === 'payments' && (
        <>
          <Panel title="Payment progress">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(
                [
                  ['Booking total', money(b.total)],
                  ['Received', money(received)],
                  ['Remaining', money(Math.max(0, outstanding(data, b)))],
                  ['Paid', progress + '%'],
                ] as const
              ).map(([label, value]) => (
                <div key={label}>
                  <p className="text-xs text-muted">{label}</p>
                  <strong className="tabular-nums">{value}</strong>
                </div>
              ))}
            </div>
            <progress
              aria-label="Payment progress"
              className="quotation-setup-progress my-3 w-full"
              value={progress}
              max={100}
            />
            {b.milestones.map((m) => {
              const applied = onMilestone(data, b.id, m.id);
              const left = Math.max(0, toPaise(m.amount) - toPaise(applied));
              const exception = timings
                .slice()
                .reverse()
                .find((e) => e.source === m.id);
              return (
                <div
                  className="grid items-center gap-2 border-t border-line py-3 lg:grid-cols-2"
                  key={m.id}
                >
                  <div>
                    <div className="flex flex-wrap items-baseline gap-2">
                      <strong>{m.label}</strong>
                      <span
                        className={
                          'text-xs ' +
                          (!left
                            ? 'text-success'
                            : applied
                              ? 'text-accent'
                              : 'text-muted')
                        }
                      >
                        {!left
                          ? 'Paid'
                          : applied
                            ? 'Partially paid'
                            : 'Pending'}
                      </span>
                    </div>
                    <p className="text-xs text-muted">
                      {[
                        m.percentage != null ? m.percentage + '%' : m.basis,
                        m.paymentTrigger &&
                          estimatePaymentTriggers[m.paymentTrigger],
                        m.due,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    {exception?.due && (
                      <p className="text-xs text-accent">
                        Approved date · {dateLabel(exception.due)}
                      </p>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-1 text-sm tabular-nums [overflow-wrap:anywhere]">
                    {(
                      [
                        ['Expected', m.amount],
                        ['Received', applied],
                        ['Remaining', left / 100],
                      ] as const
                    ).map(([label, value]) => (
                      <div key={label}>
                        <p className="text-xs text-muted">{label}</p>
                        {money(value)}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
            {role === 'owner' &&
              b.status === 'Confirmed' &&
              outstanding(data, b) > 0 && (
                <Button className="btn" onClick={() => setTiming(true)}>
                  Approve timing exception
                </Button>
              )}
            {!!timings.length && (
              <details className="mt-2 text-sm">
                <summary>Timing history</summary>
                {timings.map((e, i) => (
                  <p className="py-1" key={i}>
                    {b.milestones.find((m) => m.id === e.source)?.label} ·{' '}
                    {e.due} · {e.reason} · {e.actor} ·{' '}
                    {new Date(e.at).toLocaleString('en-IN')}
                  </p>
                ))}
              </details>
            )}
          </Panel>
          <Panel title="Payments & Receipts">
            <Rows
              head={['Date', 'Type', 'Transaction', 'Applied here', 'Receipt']}
              rows={payments.map((p) => [
                dateLabel(p.date),
                p.kind,
                money(p.amount),
                money(p.applied),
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
          <Action
            to={
              (b.acceptedOn ? '/estimates/structured/' : '/estimates/') +
              b.estimateId
            }
          >
            Accepted Estimate · V{b.version}
          </Action>
        </Panel>
      )}
      {(pay || timing) && (
        <Billing
          booking={b.id}
          timing={timing}
          close={() => {
            setPay(false);
            setTiming(false);
          }}
        />
      )}
      {change && (
        <ChangeDialog
          booking={b}
          clientName={client.name}
          change={change}
          onClose={() => setChange(undefined)}
        />
      )}
    </>
  );
}
