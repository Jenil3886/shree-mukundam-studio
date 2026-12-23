import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { studioRequest } from '../data/api';
import { useStudio } from '../data/store';
import { money, uid } from '../data/model';
import { Panel } from '../components/ui';
import './booking-operations.css';

const url = 'quotations/operations';
type Gear = {
  id: string;
  event: string;
  name: string;
  quantity: number;
  variant: string;
  state: string;
  source: string;
  asset?: string;
  bookingId?: string;
  start: number;
  end: number;
  proof?: string;
};
type Asset = {
  reservations: number;
  free?: number;
  _id: string;
  name: string;
  variant: string;
  serial: string;
  capacity: number;
  condition: string;
  prep: number;
  transport: number;
  downtime: { start: string; end: string }[];
};
type View = {
  inventory: { id: string; label: string }[];
  availableCrew: Record<string, number>;
  status: string;
  number: string;
  title: string;
  version: number;
  client: string;
  acceptedAt: string;
  bookingId?: string;
  total: number;
  received: number;
  expectedAdvance: number;
  required?: number;
  advance?: number;
  paid: number;
  unverified: boolean;
  fingerprint: string;
  schedule: boolean;
  positions: number;
  history: string[];
  exceptions?: string[];
  estimated: number | null;
  actual?: { incurred: number; teamDue: number; reasons: string[] };
  supplierDue: number;
  advances: {
    net: number;
    payment: string;
    receipt: string;
    date: string;
    mode: string;
    reference: string;
    verified?: string;
  }[];
  equipment: Gear[];
  tasks: { name?: string; role: string; status: string; event: string }[];
  events: {
    id: string;
    name: string;
    date: string;
    endDate?: string;
    start: string;
    end: string;
    venue: string;
    completed?: string;
    crewRequirements: { quantity: number; label: string }[];
  }[];
  milestones: {
    id: string;
    name: string;
    basis: string;
    due: string;
    allocated: number;
    amountPaise: number;
    status: string;
    date?: string;
    anchor: string;
  }[];
  outputs: {
    id: string;
    name: string;
    quantity: number;
    unit: string;
    assigned: boolean;
    deliveryMethod: string;
    scope: string;
    dependencies: string;
    specifications: { label: string; value: string }[];
    deadline: string;
    anchor: string;
    due?: string;
    work?: { stages: string[]; current: string; trigger?: string };
    delivery: ({
      recipient: string;
      delivered: string;
      offline?: string;
    } | null)[];
  }[];
};
const inr = (n: number) => money(n / 100);
const err = (e: unknown) =>
  e instanceof Error ? e.message : 'Operation failed';
const when = (time: number) =>
  new Date(time).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  });
type Field = [string, string, (string | string[])?, boolean?];
function Form({
  initial,
  fields,
  label,
  submit,
}: {
  initial?: Record<string, string>;
  fields: Field[];
  label: string;
  submit: (values: Record<string, string>) => Promise<boolean>;
}) {
  return (
    <form
      className="op-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = e.currentTarget;
        if (
          await submit(
            Object.fromEntries(new FormData(f)) as Record<string, string>,
          )
        )
          f.reset();
      }}
    >
      {fields.map(([name, title, kind, optional]) => (
        <label key={name}>
          {title}
          {Array.isArray(kind) ? (
            <select name={name} required>
              {kind.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          ) : (
            <input
              defaultValue={initial?.[name]}
              type={kind || 'text'}
              name={name}
              min={kind === 'number' ? 0 : undefined}
              step={kind === 'number' ? '.01' : undefined}
              required={!optional}
              maxLength={280}
            />
          )}
        </label>
      ))}
      <button className="btn">{label}</button>
    </form>
  );
}
const reason: Field = ['reason', 'Reason or evidence reference'],
  date: Field = ['date', 'Actual date', 'date'],
  paise = (v: string) => Math.round(Number(v) * 100);
const dependency = (a: string) =>
  ['approval', 'selections', 'dependency'].includes(a);
export function BookingOperations({
  quoteId,
  version,
  eventId,
  editing = false,
  changed,
}: {
  quoteId: string;
  version: number;
  eventId?: string;
  editing?: boolean;
  changed?: () => void;
}) {
  const { refresh, role } = useStudio();
  const [view, set] = useState<View>(),
    [error, report] = useState(''),
    [busy, lock] = useState(false),
    [revision, reload] = useState(0);
  const last = useRef({ data: '', id: '' });
  useEffect(() => {
    if (role !== 'owner') return;
    const ac = new AbortController();
    void studioRequest<View>(
      url,
      { quoteId, version, requestId: uid(), action: { type: 'preview' } },
      ac.signal,
    )
      .then((v) => {
        if (!ac.signal.aborted) {
          set(v);
          lock(false);
        }
      })
      .catch((e) => {
        if (!ac.signal.aborted) {
          report(err(e));
          lock(false);
        }
      });
    return () => ac.abort();
  }, [quoteId, version, revision, role]);
  async function run(action: object) {
    if (busy) return false;
    lock(true);
    report('');
    const data = JSON.stringify({ quoteId, version, action });
    if (last.current.data !== data) last.current = { data, id: uid() };
    try {
      await studioRequest(url, {
        quoteId,
        version,
        requestId: last.current.id,
        action,
      });
      last.current.data = '';
      refresh();
      changed?.();
      reload((x) => x + 1);
      return true;
    } catch (e) {
      report(err(e));
      lock(false);
      return false;
    }
  }
  if (role !== 'owner') return null;
  const v = view,
    booked = !!v?.bookingId,
    live = v?.status === 'Confirmed';
  const feedback = error && (
    <p role="alert" className="text-danger">
      {error}{' '}
      <button
        className="btn"
        onClick={() => {
          report('');
          reload((n) => n + 1);
        }}
      >
        Reload
      </button>
    </p>
  );
  if (!v) return feedback || <p>Checking accepted agreement…</p>;
  const pending = v.equipment.some((g) => g.state === 'Pending');
  const action = (
    type: string,
    label: string,
    item: string,
    fields: Field[] = [reason],
  ) => (
    <Form
      label={label}
      fields={fields}
      submit={(values) => run({ type, item, ...values })}
    />
  );
  const outputs = (
    <details open={editing}>
      <summary>
        Editing & delivery ·{' '}
        {v.outputs.filter((o) => o.work?.current === 'Delivered').length} /{' '}
        {v.outputs.length} delivered
      </summary>
      {v.outputs.map((o) => (
        <div className="op-row" key={o.id}>
          <b>
            {o.name} · {o.quantity} {o.unit}
          </b>
          <p>
            {o.scope} · {o.deliveryMethod} ·{' '}
            {o.specifications.map((s) => s.label + ' ' + s.value).join(' · ')}
          </p>
          <p>
            {o.deadline} {o.due ? ' · Due ' + o.due : ' · Trigger pending'}{' '}
            {o.dependencies && ' · ' + o.dependencies}
          </p>
          {o.work && (
            <strong>
              {o.work.current}
              {o.work.trigger ? ' · Input received ' + o.work.trigger : ''}
            </strong>
          )}
          {o.delivery?.map(
            (x, i) =>
              x && (
                <p key={i}>
                  Delivered to {x.recipient} · {x.delivered} · {x.offline}
                </p>
              ),
          )}
          {live && o.work && o.work.current !== 'Delivered' && (
            <details>
              <summary>Progress and handoff</summary>
              {dependency(o.anchor) &&
                !o.work.trigger &&
                action('trigger', 'Record input', o.id, [date, reason])}
              {o.work.current === 'Pending' && (
                <Form
                  fields={[['stages', 'Approved stages, separated by commas']]}
                  label="Set custom stages"
                  submit={(x) =>
                    run({
                      type: 'workflow',
                      item: o.id,
                      stages: x.stages.split(',').map((s) => s.trim()),
                    })
                  }
                />
              )}
              {action('stage', 'Update stage', o.id, [
                ['stage', 'Production stage', o.work.stages],
              ])}
              {action('deadline', 'Record operational change', o.id, [
                ['date', 'Revised target', 'date'],
                reason,
              ])}
              <p>
                Use Editing & Delivery for assigned batches. For unassigned work
                approved and handed over together, record the signed handoff
                here.
              </p>
              {!o.assigned &&
                action('handoff', 'Record final delivery', o.id, [
                  date,
                  ['approver', 'Approved by'],
                  ['recipient', 'Recipient'],
                  reason,
                ])}
            </details>
          )}
        </div>
      ))}
    </details>
  );
  const gear = v.equipment.filter((g) => !eventId || g.event === eventId);
  const equipment = (
    <details open={!!eventId || pending}>
      <summary>
        Equipment · {gear.length} lines{' '}
        {gear.some((g) => g.state === 'Pending')
          ? ' · Availability unresolved'
          : ''}
      </summary>
      {gear.map((g, i) => (
        <div key={i} className="op-row">
          <b>
            {g.quantity} × {g.name} {g.variant} ·{' '}
            {!booked && g.state === 'Reserved'
              ? 'Available · tentative'
              : g.state}
          </b>
          <p>
            {g.asset && v.inventory.find((a) => a.id === g.asset)?.label} ·{' '}
            {v.events.find((e) => e.id === g.event)?.name} · {g.source}{' '}
            {g.proof} · {when(g.start)} to {when(g.end)}
          </p>
          {g.state === 'Pending' &&
            g.source !== 'studio' &&
            (!booked || live) &&
            action('supplier', 'Record supplier confirmation', g.id)}
          {((live && ['Reserved', 'Supplier confirmed'].includes(g.state)) ||
            g.state === 'Prepared') && (
            <button
              className="btn"
              onClick={() =>
                run({
                  type: 'equipment',
                  item: g.id,
                  state: g.state === 'Prepared' ? 'Returned' : 'Prepared',
                })
              }
            >
              {g.state === 'Prepared' ? 'Mark returned' : 'Mark prepared'}
            </button>
          )}
        </div>
      ))}
      {live && pending && (
        <button className="btn" onClick={() => run({ type: 'reserve' })}>
          Check and reserve outstanding equipment
        </button>
      )}
    </details>
  );
  const events = v.events
    .filter((e) => !eventId || eventId === e.id)
    .map((e) => {
      const tasks = v.tasks.filter(
        (x) =>
          x.event === e.id && !['Cancelled', 'Replaced'].includes(x.status),
      );
      return (
        <div key={e.id} className="op-row">
          <b>
            {e.name} · {e.date} {e.start} –{' '}
            {e.endDate !== e.date ? e.endDate : ''} {e.end}
          </b>
          <p>
            {e.venue} ·{' '}
            {e.crewRequirements
              .map((r) => r.quantity + ' × ' + r.label)
              .join(' · ')}
          </p>
          {!booked && v.schedule && (
            <p>
              {v.availableCrew[e.id]} team members free in this window. Review
              qualifications and staffing before confirmation.
            </p>
          )}
          {!booked && (!e.venue || !e.start) && (
            <Form
              fields={[
                ['start', 'Start', 'time'],
                ['end', 'End', 'time'],
                ['venue', 'Venue'],
                reason,
              ]}
              label="Complete tentative schedule"
              submit={(x) => run({ ...x, item: e.id, type: 'timing' })}
            />
          )}
          {live && v.inventory.length > 0 && (
            <details>
              <summary>Reserve internal equipment</summary>
              <Form
                fields={[
                  [
                    'asset',
                    'Studio inventory',
                    v.inventory.map((x, i) => i + 1 + ' · ' + x.label),
                  ],
                  ['quantity', 'Units', 'number'],
                ]}
                label="Reserve units"
                submit={(x) =>
                  run({
                    type: 'internal',
                    item: e.id,
                    asset: v.inventory[parseInt(x.asset) - 1].id,
                    quantity: Number(x.quantity),
                  })
                }
              />
            </details>
          )}
          {booked && (
            <p>
              {tasks.filter((t) => t.name).length} / {tasks.length} staffed ·{' '}
              {tasks
                .map((t) => t.name)
                .filter(Boolean)
                .join(', ') || 'No crew assigned'}{' '}
              {e.completed && ' · Completed ' + e.completed}
            </p>
          )}
          {live && !e.completed && (
            <details>
              <summary>Record coverage completion</summary>
              {action('completeEvent', 'Complete event', e.id, [date])}
            </details>
          )}
        </div>
      );
    });
  const cost = v.actual;
  return (
    <Panel
      title={
        editing
          ? 'Production stages'
          : eventId
            ? 'Event resources'
            : booked
              ? 'Accepted agreement'
              : 'Booking conversion preview'
      }
    >
      <fieldset className="op-panel" disabled={busy}>
        {feedback}
        {editing ? (
          outputs
        ) : eventId ? (
          <>
            {events}
            {equipment}
          </>
        ) : (
          <>
            <div className="op-head">
              <strong>
                {v.number} · V{version} · {v.status}
              </strong>
              <span>
                {v.client} · Accepted {when(Date.parse(v.acceptedAt))}
              </span>
              <div className="actions">
                <a
                  className="text-accent"
                  href={
                    (import.meta.env.VITE_API_BASE_URL || '/api').replace(
                      /\/$/,
                      '',
                    ) +
                    '/workspace/quotations/' +
                    quoteId +
                    '/' +
                    version +
                    '/pdf'
                  }
                >
                  Archived PDF
                </a>
                {booked && (
                  <Link className="text-accent" to={'/bookings/' + v.bookingId}>
                    Booking details
                  </Link>
                )}
              </div>
            </div>
            <div className="op-metrics">
              {[
                ['Agreed', v.total],
                [
                  booked ? 'Advance at confirmation' : 'Verified advance',
                  v.advance ?? v.paid,
                ],
                ['Received', v.received],
                [
                  v.status === 'Cancelled'
                    ? 'Unsettled balance'
                    : 'Outstanding',
                  Math.max(0, v.total - v.received),
                ],
              ].map(([name, n]) => (
                <div key={name}>
                  {name}
                  <strong>{inr(Number(n))}</strong>
                </div>
              ))}
            </div>
            {!booked && v.received > v.total && (
              <p>
                {inr(v.received - v.total)} will remain as client credit after
                confirmation.
              </p>
            )}
            {!booked && (
              <>
                <p>
                  Confirmation creates one booking and order, {v.events.length}{' '}
                  events, {v.positions} crew positions, {v.milestones.length}{' '}
                  instalments and one editing job with {v.outputs.length}{' '}
                  outputs. Equipment holds are listed below.
                </p>
                <details open={v.required === undefined}>
                  <summary>
                    Owner approval ·{' '}
                    {v.required === undefined
                      ? 'Advance undecided'
                      : inr(v.required) + ' required'}
                  </summary>
                  <Form
                    fields={[
                      ['required', 'Required advance (₹)', 'number'],
                      reason,
                    ]}
                    initial={{
                      required: String((v.required ?? v.expectedAdvance) / 100),
                    }}
                    label="Approve threshold"
                    submit={(x) =>
                      run({
                        type: 'approve',
                        required: paise(x.required),
                        reason: x.reason,
                      })
                    }
                  />
                </details>
                <details open>
                  <summary>Advance reconciliation</summary>
                  <p>
                    Expected by confirmation · {inr(v.expectedAdvance)}. Record
                    each payment separately, then verify it.
                  </p>
                  <Form
                    fields={[
                      ['paise', 'Amount (₹)', 'number'],
                      date,
                      ['mode', 'Method', ['UPI', 'Cash', 'Bank Transfer']],
                      ['reference', 'Transaction reference'],
                      reason,
                    ]}
                    label="Record payment"
                    submit={(x) =>
                      run({ ...x, type: 'collect', paise: paise(x.paise) })
                    }
                  />
                  {v.advances.map((x) => (
                    <div className="op-row" key={x.payment}>
                      <Link
                        to={'/documents/' + x.receipt}
                        className="text-accent"
                      >
                        {x.reference} · {inr(x.net)} · {x.mode} · {x.date}
                      </Link>{' '}
                      {x.verified ? 'Verified' : 'Pending reconciliation'}
                      {!x.verified && x.net > 0 && (
                        <Form
                          fields={[reason]}
                          label="Verify payment"
                          submit={(y) =>
                            run({ ...y, type: 'verify', payment: x.payment })
                          }
                        />
                      )}
                      {x.net > 0 && (
                        <details>
                          <summary>Record actual refund</summary>
                          <Form
                            fields={[
                              ['paise', 'Amount refunded (₹)', 'number'],
                              reason,
                            ]}
                            label="Record refund"
                            submit={(y) =>
                              run({
                                type: 'refund',
                                payment: x.payment,
                                paise: paise(y.paise),
                                reason: y.reason,
                              })
                            }
                          />
                        </details>
                      )}
                    </div>
                  ))}
                </details>
              </>
            )}
            <details open={!booked}>
              <summary>Coverage · {v.positions} crew positions</summary>
              {events}
            </details>
            <details open>
              <summary>Payment schedule</summary>
              {v.milestones.map((m) => (
                <div key={m.id} className="op-row">
                  <b>
                    {m.name} · {inr(m.amountPaise)} · {m.status}
                  </b>
                  <p>
                    {m.basis} · {m.due} {m.date && ' · ' + m.date} · Remaining{' '}
                    {inr(m.amountPaise - m.allocated)}
                  </p>
                  {live &&
                    !m.date &&
                    dependency(m.anchor) &&
                    action('trigger', 'Record trigger', m.id, [date, reason])}
                </div>
              ))}
            </details>
            {equipment}
            {v.exceptions?.map((x, i) => (
              <p key={i}>Owner exception · {x}</p>
            ))}
            {outputs}
            {cost && (
              <details>
                <summary>Owner profitability · provisional</summary>
                <p>
                  Estimated cost{' '}
                  {v.estimated === null ? 'unknown' : inr(v.estimated)} ·
                  Estimated gross profit{' '}
                  {v.estimated === null
                    ? 'unknown'
                    : inr(v.total - v.estimated)}
                </p>
                <p>
                  Recorded cost {inr(cost.incurred)} · Team due{' '}
                  {inr(cost.teamDue)} · Suppliers due {inr(v.supplierDue)}
                </p>
                <p>
                  Recorded gross profit{' '}
                  {v.status === 'Cancelled'
                    ? 'pending settlement'
                    : inr(v.total - cost.incurred)}{' '}
                  {v.total > 0 &&
                    v.status !== 'Cancelled' &&
                    ' · ' +
                      (((v.total - cost.incurred) * 100) / v.total).toFixed(1) +
                      '% margin'}
                </p>
                <p>
                  {cost.reasons.join(' · ') ||
                    'Verify outstanding costs before close.'}
                </p>
              </details>
            )}
            {!booked &&
              (!v.schedule ? (
                <p>
                  Complete timing, venue and studio timezone review before
                  scheduling.
                </p>
              ) : (
                v.required !== undefined &&
                !v.unverified && (
                  <Form
                    fields={[
                      ...(v.paid < v.required
                        ? [
                            [
                              'advanceException',
                              'Owner exception for advance shortfall',
                            ] as Field,
                          ]
                        : []),
                      ...(pending
                        ? [
                            [
                              'resourceException',
                              'Owner exception for unresolved equipment',
                            ] as Field,
                          ]
                        : []),
                      [
                        'reviewed',
                        'I reviewed staffing, availability and the accepted commitments',
                        'checkbox',
                      ],
                    ]}
                    label="Confirm booking"
                    submit={(x) =>
                      run({
                        type: 'confirm',
                        reviewed: true,
                        advanceException: x.advanceException || '',
                        resourceException: x.resourceException || '',
                        fingerprint: v.fingerprint,
                      })
                    }
                  />
                )
              ))}
            <details>
              <summary>Operational history</summary>
              {v.history.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
            </details>
            {live && (
              <details>
                <summary>Cancel booking</summary>
                <p>
                  Unfinished work will stop. Return prepared equipment
                  separately. No refund is issued.
                </p>
                <Form
                  fields={[reason]}
                  label="Confirm cancellation"
                  submit={(x) => run({ type: 'cancel', reason: x.reason })}
                />
              </details>
            )}
          </>
        )}
      </fieldset>
    </Panel>
  );
}

export function Equipment() {
  const [data, set] = useState<{
      assets: Asset[];
      reservations: Gear[];
      more: boolean;
    }>(),
    [page, turn] = useState(1),
    [rev, reload] = useState(0),
    [error, report] = useState(''),
    [range, windowRange] = useState(''),
    [asset, edit] = useState<Asset>();
  useEffect(() => {
    const abort = new AbortController();
    void studioRequest<NonNullable<typeof data>>(
      url + '/equipment' + range + (range ? '&' : '?') + 'page=' + page,
      undefined,
      abort.signal,
    )
      .then((x) => {
        if (!abort.signal.aborted) {
          set(x);
          report('');
        }
      })
      .catch((e) => {
        if (!abort.signal.aborted) report(err(e));
      });
    return () => abort.abort();
  }, [rev, range, page]);
  return (
    <Panel title="Equipment inventory">
      <div className="op-panel">
        {error && <p role="alert">{error}</p>}
        <p>
          Match accepted equipment by name and variant. Leave the serial blank
          for pooled stock. Timings use India Standard Time.
        </p>
        <form
          className="op-form"
          key={asset?._id || rev}
          onSubmit={async (e) => {
            e.preventDefault();
            const x = Object.fromEntries(
              new FormData(e.currentTarget),
            ) as Record<string, string>;
            try {
              await studioRequest(url + '/equipment', {
                _id: asset?._id || uid(),
                name: x.name,
                variant: x.variant,
                serial: x.serial,
                condition: x.condition,
                capacity: +x.capacity,
                prep: +x.prep,
                transport: +x.transport,
                downtime: [
                  ...(asset?.downtime || []).filter((_, i) => !x['remove' + i]),
                  ...(x.start || x.end ? [{ start: x.start, end: x.end }] : []),
                ],
              });
              report('');
              edit(undefined);
              reload((n) => n + 1);
            } catch (e) {
              report(err(e));
            }
          }}
        >
          {(
            [
              'name',
              'variant',
              'serial',
              'capacity',
              'prep',
              'transport',
            ] as const
          ).map((k) => (
            <label key={k}>
              {k === 'prep'
                ? 'Preparation (min)'
                : k === 'transport'
                  ? 'Transport (min)'
                  : k}
              <input
                name={k}
                required={!['serial', 'variant'].includes(k)}
                type={
                  ['name', 'variant', 'serial'].includes(k) ? 'text' : 'number'
                }
                min={0}
                defaultValue={
                  asset?.[k] ??
                  (k === 'capacity'
                    ? 1
                    : ['prep', 'transport'].includes(k)
                      ? 0
                      : '')
                }
              />
            </label>
          ))}
          <label>
            Condition
            <select name="condition" defaultValue={asset?.condition}>
              {['Ready', 'Unavailable', 'Maintenance'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Unavailable from
            <input type="datetime-local" name="start" />
          </label>
          <label>
            Until
            <input type="datetime-local" name="end" />
          </label>
          <button className="btn">
            {asset ? 'Save asset' : 'Add inventory'}
          </button>
          {asset?.downtime.map((d, i) => (
            <label key={d.start + i}>
              <input type="checkbox" name={'remove' + i} />
              Remove {d.start} to {d.end}
            </label>
          ))}
          {asset && (
            <button
              type="button"
              className="btn"
              onClick={() => edit(undefined)}
            >
              Cancel edit
            </button>
          )}
        </form>
        <h3>Check availability including buffers</h3>
        <Form
          label="Check capacity"
          fields={[
            ['start', 'From', 'datetime-local'],
            ['end', 'Until', 'datetime-local'],
          ]}
          submit={async (x) => {
            turn(1);
            windowRange('?' + new URLSearchParams(x));
            reload((n) => n + 1);
            return false;
          }}
        />
        {data?.assets.map((a) => (
          <div className="op-row" key={a._id}>
            <b>
              {a.name} · {a.variant} · {a.serial || 'Pooled'} · {a.capacity}{' '}
              units
            </b>
            <p>
              {a.free !== undefined && <strong>{a.free} available · </strong>}
              {a.condition} · {a.prep} min prep · {a.transport} min transport ·{' '}
              {a.reservations} reservations
            </p>
            {a.downtime.map((d, i) => (
              <p key={i}>
                {d.start} to {d.end}
              </p>
            ))}
            <button className="btn" onClick={() => edit(a)}>
              Edit inventory
            </button>
          </div>
        ))}
        <h3>Booking reservations and rental requirements</h3>
        {data?.reservations
          .sort((a, b) => a.start - b.start)
          .map((r, i) => (
            <div className="op-row" key={i}>
              <Link className="text-accent" to={'/bookings/' + r.bookingId}>
                {r.name} · {r.variant} × {r.quantity} · {r.state}
              </Link>
              <p>
                {r.source} · {when(r.start)} to {when(r.end)}
              </p>
            </div>
          ))}
        {(page > 1 || data?.more) && (
          <div className="actions">
            <button
              className="btn"
              disabled={page === 1}
              onClick={() => turn(page - 1)}
            >
              Previous
            </button>
            <button
              className="btn"
              disabled={!data?.more}
              onClick={() => turn(page + 1)}
            >
              Next
            </button>
          </div>
        )}
      </div>
    </Panel>
  );
}
