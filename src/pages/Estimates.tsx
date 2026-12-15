import { NumberInput } from '../components/controls/NumberInput';
import { draftAmount } from '../data/numericInput';
import { normalizeDeliverableQuantities } from '../data/deliverables';
import { eventTimingError } from '../data/timeInput';
import { Tabs } from '../components/controls/Fields';
import {
  Input,
  Button,
  Checkbox,
  Textarea,
} from '../components/controls/Fields';
import {
  Combobox,
  Option,
  DatePicker,
  TimePicker,
} from '../components/controls';
import { studioBrand } from '../data/model';
import { DeliverablesEditor } from '../components/DeliverablesEditor';
import {
  deliverableSummaries,
  initialDeliverables,
} from '../data/deliverables';
import { useState, type FormEvent } from 'react';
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
import { useStudio } from '../data/store';
import {
  dateLabel,
  estimateNumber,
  nextDay,
  scheduleLabel,
  money,
  outstanding,
  quoteTotal,
  today,
  uid,
  type Client,
  type Lead,
  type Quote,
  type QuoteVersion,
  type Shoot,
} from '../data/model';

export function Bookings() {
  const { data } = useStudio();
  const [query, setQuery] = useState('');
  return (
    <>
      <Heading
        title="Bookings"
        eyebrow={studioBrand.name + ' · Bookings'}
        actions={
          <Action to="/estimates/new" primary>
            + New Estimate
          </Action>
        }
      />
      <Panel>
        <Field label="Search records">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Client, event or document number"
          />
        </Field>
        {data.bookings.length > 0 && (
          <Rows
            head={[
              'Client & Document',
              'Next Event Date',
              'Status',
              'Amount / Balance Due',
            ]}
            filtered={!!query.trim()}
            emptyLabel="No bookings yet."
            rows={data.bookings
              .map((b) => {
                const c = data.clients.find((c) => c.id === b.clientId);
                const doc = data.documents.find((d) => d.id === b.orderId);
                return {
                  search: [
                    c?.name,
                    doc?.number,
                    ...b.events.map((e) => e.name),
                  ].join(' '),
                  row: [
                    <Link
                      className="font-semibold hover:underline"
                      to={'/bookings/' + b.id}
                    >
                      {c?.name}
                      <small className="quiet block">{doc?.number}</small>
                    </Link>,
                    dateLabel(b.events[0]?.date ?? ''),
                    <Chip>{b.status}</Chip>,
                    money(outstanding(data, b)) + ' due',
                  ],
                };
              })
              .filter((o) =>
                o.search.toLowerCase().includes(query.toLowerCase()),
              )
              .map((o) => o.row)}
          />
        )}
        {!data.bookings.length && (
          <div className="py-6 text-center">
            <h2>No bookings yet</h2>
            <p className="quiet mb-4">
              Prepare an estimate for an upcoming shoot.
            </p>
            <Action to="/estimates">Open Estimates</Action>
          </div>
        )}
      </Panel>
    </>
  );
}

export function Estimates() {
  const { data } = useStudio();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All Estimates');
  const rows = data.quotes
    .slice()
    .reverse()
    .flatMap((quote) => {
      const version =
        quote.versions.find((item) => item.number === quote.accepted) ??
        quote.versions.at(-1);
      if (!version) return [];
      const client =
        data.clients.find((item) => item.id === quote.clientId)?.name ??
        'Client unavailable';
      const number = estimateNumber(data, quote);
      const status = quote.bookingId ? 'Accepted' : 'Draft';
      if (
        (filter !== 'All Estimates' &&
          filter !== (quote.bookingId ? 'Accepted' : 'Drafts')) ||
        ![client, number, status, ...version.events.map((event) => event.name)]
          .join(' ')
          .toLowerCase()
          .includes(query.trim().toLowerCase())
      )
        return [];
      return [
        [
          <Link
            className="font-semibold hover:underline"
            to={'/estimates/' + quote.id}
          >
            {number}
          </Link>,
          client,
          dateLabel(version.date),
          money(quoteTotal(version)),
          <Chip>{status}</Chip>,
        ],
      ];
    });
  return (
    <>
      <Heading
        title="Estimates"
        actions={
          <Action to="/estimates/new" primary>
            New Estimate
          </Action>
        }
      />
      <Panel>
        <Field label="Search estimates">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Client or estimate number"
          />
        </Field>
        <Tabs
          values={['All Estimates', 'Drafts', 'Accepted']}
          value={filter}
          onChange={setFilter}
          label="Estimate status"
        />
        <Rows
          head={['Estimate', 'Client', 'Date', 'Amount', 'Status']}
          filtered={!!query.trim() || filter !== 'All Estimates'}
          emptyLabel="No estimates yet."
          rows={rows}
        />
      </Panel>
    </>
  );
}

function blankEvent(clientId: string): Shoot {
  return {
    id: uid(),
    clientId,
    name: '',
    date: '',
    start: '',
    end: '',
    venue: '',
    coverage: ['Photography'],
    crew: [],
  };
}
export function EstimateEditor() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { data, run } = useStudio();
  const navigate = useNavigate();
  const quote = data.quotes.find((q) => q.id === id);
  if (id && !quote) return <Missing label="Estimate not found" />;
  if (quote?.bookingId)
    return <Missing label="An accepted estimate is locked" />;
  return (
    <EstimateForm
      key={id ?? params.toString()}
      quote={quote}
      lead={data.leads.find((item) => item.id === params.get('lead'))}
      client={data.clients.find(
        (c) => c.id === (quote?.clientId ?? params.get('client')),
      )}
      clientId={quote?.clientId ?? params.get('client') ?? undefined}
      onSave={async (client, v) => {
        const result = await run({
          type: 'quote.save',
          id: quote?.id,
          clientId: quote?.clientId ?? params.get('client') ?? undefined,
          leadId: params.get('lead') ?? undefined,
          client,
          version: v,
        });
        if (result?.id) navigate('/estimates/' + result.id);
      }}
    />
  );
}

function EstimateForm({
  quote,
  client,
  clientId,
  lead,
  onSave,
}: {
  quote?: Quote;
  client?: Client;
  clientId?: string;
  lead?: Lead;
  onSave: (c: Client, v: QuoteVersion) => void;
}) {
  const { data, saving } = useStudio();
  const [params, setParams] = useSearchParams();
  const prior = quote?.versions.at(-1);
  const pack = data.settings.packages.find(
    (p) => p.id === params.get('package'),
  );
  const [c, setClient] = useState<Client>(
    () => client ?? { id: uid(), name: '', phone: '', couple: '', address: '' },
  );
  const [v, setVersion] = useState<QuoteVersion>(() =>
    prior
      ? { ...prior, change: '' }
      : {
          number: 1,
          events: [
            {
              ...blankEvent(c.id),
              name: lead?.shoot?.category ?? '',
              date: lead?.shoot?.date ?? '',
              venue: lead?.shoot?.city ?? lead?.city ?? '',
            },
          ],
          deliverables: [],
          price: pack?.price ?? 0,
          extras: 0,
          discount: 0,
          terms: [lead?.request, data.settings.terms]
            .filter(Boolean)
            .join('\n\n'),
          change: '',
          date: today(),
        },
  );
  const [pricing, setPricing] = useState(() => ({
    price: String(v.price),
    extras: String(v.extras),
    discount: String(v.discount),
  }));
  const pricedVersion = {
    ...v,
    price: draftAmount(pricing.price),
    extras: draftAmount(pricing.extras),
    discount: draftAmount(pricing.discount),
  };
  const [selections, setSelections] = useState(() =>
    initialDeliverables(prior, pack?.deliverableSelections),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const revision = (prior?.number ?? 0) + 1;
  function event(id: string, patch: Partial<Shoot>) {
    const fieldErrors = [
      ...('name' in patch ? [id + '-name'] : []),
      ...('coverage' in patch ? [id + '-coverage'] : []),
      ...('date' in patch || 'endDate' in patch
        ? [id + '-end-date', id + '-end']
        : []),
      ...('start' in patch || 'end' in patch ? [id + '-end'] : []),
    ];
    if (fieldErrors.length)
      setErrors((current) => {
        if (!fieldErrors.some((key) => key in current)) return current;
        const next = { ...current };
        for (const key of fieldErrors) delete next[key];
        return next;
      });
    setVersion((current) => ({
      ...current,
      events: current.events.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    }));
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const invalid: Record<string, string> = {};
    if (!c.name.trim()) invalid['client-name'] = 'Enter the client name.';
    for (const item of v.events) {
      if (!item.name.trim())
        invalid[item.id + '-name'] = 'Enter the event name.';
      const timingError = eventTimingError(item);
      if (timingError === 'end-date')
        invalid[item.id + '-end-date'] =
          'Choose an end date on or after the event date.';
      if (timingError === 'end')
        invalid[item.id + '-end'] =
          'Choose a later end time or select Ends next day.';
      if (!item.coverage.length)
        invalid[item.id + '-coverage'] =
          'Choose at least one type of coverage.';
    }
    if (quoteTotal(pricedVersion) < 0)
      invalid['price-discount'] =
        'Discount cannot exceed the price and extras.';
    setErrors(invalid);
    const first = Object.keys(invalid)[0];
    if (first) {
      document.getElementById(first)?.focus();
      return;
    }
    const deliverableSelections = normalizeDeliverableQuantities(
      selections,
    ).filter((item) => item.kind !== 'Custom' || item.name?.trim());
    onSave(c, {
      ...pricedVersion,
      number: revision,
      date: today(),
      deliverables: deliverableSummaries(deliverableSelections),
      deliverableSelections,
    });
  }
  return (
    <>
      <Link
        to={quote ? '/estimates/' + quote.id : '/estimates'}
        className="text-accent"
      >
        {quote ? 'Back to estimate' : 'Back to Estimates'}
      </Link>
      <Heading
        eyebrow={'Estimate · Version ' + revision}
        title={
          quote
            ? 'Edit Estimate · ' + estimateNumber(data, quote)
            : 'New Estimate'
        }
      />
      <nav
        className="estimate-sections print-hidden"
        aria-label="Estimate sections"
      >
        <a href="#estimate-client">Client</a>
        <a href="#estimate-events">Events</a>
        <a href="#estimate-deliverables">Deliverables</a>
        <a href="#estimate-pricing">Pricing</a>
      </nav>
      <form
        className="estimate-form grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]"
        onSubmit={submit}
      >
        <div className="stack">
          <Panel id="estimate-client" title="1. Client Details">
            {!quote && !clientId && data.clients.length > 0 && (
              <Field label="Select existing client">
                <Combobox
                  value=""
                  onValueChange={(selectedValue) => {
                    const id = selectedValue;
                    if (!id) return;
                    const next = new URLSearchParams(params);
                    next.set('client', id);
                    setParams(next);
                  }}
                >
                  <Option value="">Enter new client</Option>
                  {data.clients.map((client) => (
                    <Option key={client.id} value={client.id}>
                      {client.name}
                    </Option>
                  ))}
                </Combobox>
              </Field>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              {(
                [
                  ['name', 'Client name'],
                  ['phone', 'Mobile number'],
                  ['couple', 'Bride & Groom names (optional)'],
                  ['address', 'Address (optional)'],
                ] as const
              ).map(([key, label]) => (
                <Field key={key} label={label} error={errors['client-' + key]}>
                  <Input
                    value={c[key]}
                    id={'client-' + key}
                    onChange={(e) => setClient({ ...c, [key]: e.target.value })}
                  />
                </Field>
              ))}
            </div>
          </Panel>
          <Panel
            id="estimate-events"
            title="2. Events & Coverage"
            action={
              <Button
                type="button"
                className="btn"
                onClick={() =>
                  setVersion({ ...v, events: [...v.events, blankEvent(c.id)] })
                }
              >
                + Add Event
              </Button>
            }
          >
            {v.events.map((item, index) => (
              <fieldset
                className="grid gap-3 border-t border-line pt-3"
                key={item.id}
              >
                <legend className="eyebrow">Event {index + 1}</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Event name" error={errors[item.id + '-name']}>
                    <Input
                      id={item.id + '-name'}
                      value={item.name}
                      onChange={(e) => event(item.id, { name: e.target.value })}
                    />
                  </Field>
                  <Field label="Date">
                    <DatePicker
                      value={item.date}
                      onValueChange={(selectedValue) => {
                        const date = selectedValue;
                        event(item.id, {
                          date,
                          endDate:
                            item.endDate &&
                            item.date &&
                            item.endDate === nextDay(item.date)
                              ? date
                                ? nextDay(date)
                                : undefined
                              : item.endDate,
                        });
                      }}
                    />
                  </Field>
                  <Field label="Start time">
                    <TimePicker
                      value={item.start}
                      onValueChange={(selectedValue) =>
                        event(item.id, { start: selectedValue })
                      }
                    />
                  </Field>
                  <Field label="End time" error={errors[item.id + '-end']}>
                    <TimePicker
                      id={item.id + '-end'}
                      value={item.end}
                      onValueChange={(selectedValue) =>
                        event(item.id, { end: selectedValue })
                      }
                    />
                  </Field>
                  <label className="flex items-center gap-2">
                    <Checkbox
                      disabled={!nextDay(item.date)}
                      checked={Boolean(
                        item.date && item.endDate === nextDay(item.date),
                      )}
                      onChange={(e) =>
                        event(item.id, {
                          endDate: e.target.checked
                            ? nextDay(item.date)
                            : undefined,
                        })
                      }
                    />
                    Ends next day
                  </label>
                  <Field
                    label="Choose an end date (optional)"
                    error={errors[item.id + '-end-date']}
                  >
                    <DatePicker
                      id={item.id + '-end-date'}

                      value={item.endDate ?? ''}
                      onValueChange={(selectedValue) =>
                        event(item.id, { endDate: selectedValue || undefined })
                      }
                    />
                  </Field>
                  {item.endDate && (
                    <p className="quiet sm:col-span-2">{scheduleLabel(item)}</p>
                  )}
                  <Field label="Venue (or TBC)">
                    <Input
                      value={item.venue}
                      onChange={(e) =>
                        event(item.id, { venue: e.target.value })
                      }
                    />
                  </Field>
                </div>
                <div className="actions">
                  {['Photography', 'Video', 'Drone'].map(
                    (check, coverageIndex) => (
                      <label key={check} className="flex gap-1">
                        <Checkbox
                          id={
                            coverageIndex === 0
                              ? item.id + '-coverage'
                              : undefined
                          }
                          aria-describedby={
                            errors[item.id + '-coverage']
                              ? item.id + '-coverage-error'
                              : undefined
                          }
                          checked={item.coverage.includes(check)}
                          onChange={(e) =>
                            event(item.id, {
                              coverage: e.target.checked
                                ? [...item.coverage, check]
                                : item.coverage.filter((s) => s !== check),
                            })
                          }
                        />
                        {check}
                      </label>
                    ),
                  )}
                  {errors[item.id + '-coverage'] && (
                    <p
                      id={item.id + '-coverage-error'}
                      className="text-danger"
                      role="alert"
                    >
                      {errors[item.id + '-coverage']}
                    </p>
                  )}
                  {v.events.length > 1 && (
                    <Button
                      type="button"
                      className="btn ml-auto"
                      onClick={() =>
                        setVersion({
                          ...v,
                          events: v.events.filter((e) => e.id !== item.id),
                        })
                      }
                    >
                      Remove event
                    </Button>
                  )}
                </div>
              </fieldset>
            ))}
          </Panel>
          <Panel id="estimate-deliverables" title="3. Deliverables">
            <DeliverablesEditor value={selections} onChange={setSelections} />
          </Panel>
          <Panel id="estimate-pricing" title="4. Pricing & Terms">
            <div className="grid gap-3 sm:grid-cols-3">
              {(
                [
                  ['price', 'Combined package price'],
                  ['extras', 'Extras'],
                  ['discount', 'Discount'],
                ] as const
              ).map(([key, label]) => (
                <Field
                  key={key}
                  label={label + ' (₹)'}
                  error={errors['price-' + key]}
                >
                  <NumberInput
                    required={key === 'price'}
                    id={'price-' + key}
                    decimals={2}
                    value={pricing[key]}
                    onChange={(e) => {
                      const value = e.target.value;
                      setPricing((current) => ({ ...current, [key]: value }));
                      setErrors((current) => {
                        if (!('price-discount' in current)) return current;
                        const next = { ...current };
                        delete next['price-discount'];
                        return next;
                      });
                    }}
                  />
                </Field>
              ))}
            </div>
            <Field label="Notes & Studio Terms">
              <Textarea
                value={v.terms}
                onChange={(e) => setVersion({ ...v, terms: e.target.value })}
              />
            </Field>
            {prior && (
              <Field label="What changed?">
                <Input
                  required
                  value={v.change}
                  onChange={(e) => setVersion({ ...v, change: e.target.value })}
                />
              </Field>
            )}
          </Panel>
        </div>
        <Panel title="Estimate Summary" className="estimate-summary">
          <ul>
            {deliverableSummaries(selections).map((text, index) => (
              <li key={index}>{text}</li>
            ))}
          </ul>
          <Metric
            title="Total Estimate"
            value={money(quoteTotal(pricedVersion))}
          />
          <p>
            {c.name || 'Client pending'} · {v.events.length} event(s)
          </p>
          <Button
            className="btn primary hidden lg:inline-flex"
            disabled={saving}
          >
            {prior ? 'Save Revision' : 'Save Draft'}
          </Button>
          {quote && (
            <Action to={'/estimates/' + quote.id}>Version History</Action>
          )}
        </Panel>
        <div className="estimate-save-bar print-hidden">
          <div>
            <p className="text-xs text-muted">Estimate total</p>
            <strong className="tabular-nums">
              {money(quoteTotal(pricedVersion))}
            </strong>
          </div>
          <Button className="btn primary" disabled={saving}>
            {saving ? 'Saving…' : prior ? 'Save Revision' : 'Save Draft'}
          </Button>
        </div>
      </form>
    </>
  );
}

export function EstimateDetails() {
  const { id } = useParams();
  const { data, run, saving, error, clearError } = useStudio();
  const navigate = useNavigate();
  const q = data.quotes.find((q) => q.id === id);
  const [selected, setSelected] = useState<number>();
  const [confirm, setConfirm] = useState(false);
  const [milestoneLabels, setMilestoneLabels] = useState([
    'Booking Advance',
    'Event Instalment',
    'Final Instalment',
  ]);
  const lead = data.leads.find((item) => item.estimateId === id);
  const c = data.clients.find((c) => c.id === q?.clientId);
  const v =
    q?.versions.find((v) => v.number === (selected ?? q.accepted)) ??
    q?.versions.at(-1);
  if (!q || !c || !v) return <Missing label="Estimate not found" />;
  const incomplete = v.events.filter(
    (item) => !(item.date && item.start && item.end),
  );
  const hasAlbum = v.deliverables.some((item) => /album/i.test(item));
  const hasAlbumMilestone = milestoneLabels.some((label) =>
    /album/i.test(label),
  );
  async function preview() {
    if (!q || !v) return;
    const result = await run({
      type: 'quote.issue',
      id: q.id,
      version: v.number,
    });
    if (result?.id) navigate('/documents/' + result.id);
  }
  return (
    <>
      <div className="actions">
        <Link to="/estimates" className="text-accent">
          Back to Estimates
        </Link>
        {lead && (
          <Link to={'/enquiries?lead=' + lead.id} className="text-accent">
            View Enquiry
          </Link>
        )}
      </div>
      <Heading
        title={estimateNumber(data, q)}
        eyebrow={
          (q.bookingId ? 'Accepted' : 'Draft') + ' · Version ' + v.number
        }
        actions={
          <>
            <Button className="btn" onClick={preview}>
              Preview Estimate
            </Button>
            {q.bookingId ? (
              <Action to={'/bookings/' + q.bookingId} primary>
                Open Booking
              </Action>
            ) : (
              <>
                <Action to={'/estimates/' + q.id + '/edit'}>
                  Create Revision
                </Action>
                <Button
                  className="btn primary"
                  onClick={() => {
                    clearError();
                    setMilestoneLabels([
                      'Booking Advance',
                      'Event Instalment',
                      hasAlbum
                        ? 'Album Delivery Instalment'
                        : 'Final Instalment',
                    ]);
                    setConfirm(true);
                  }}
                >
                  Accept This Version
                </Button>
              </>
            )}
          </>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="stack">
          <Panel title={c.name}>
            <p>
              {c.phone} · {c.couple} · {c.address}
            </p>
            <Rows
              head={['Function', 'Schedule', 'Venue', 'Coverage']}
              rows={v.events.map((e) => [
                e.name,
                scheduleLabel(e),
                e.venue || 'TBC',
                e.coverage.join(', '),
              ])}
            />
          </Panel>
          <Panel title="Deliverables">
            <ul className="list-inside list-disc">
              {v.deliverables.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
            <p className="quiet whitespace-pre-wrap">{v.terms}</p>
          </Panel>
        </div>
        <Panel title="Version History">
          {q.versions
            .slice()
            .reverse()
            .map((version) => (
              <Button
                className={
                  'btn ' + (v.number === version.number ? 'primary' : '')
                }
                key={version.number}
                onClick={() => setSelected(version.number)}
              >
                V{version.number} · {money(quoteTotal(version))}
                {q.accepted === version.number ? ' · Accepted' : ''}
              </Button>
            ))}
          {v.change && <p>{v.change}</p>}
          <Metric title="Total Estimate" value={money(quoteTotal(v))} />
        </Panel>
      </div>
      {confirm && (
        <Dialog
          size="wide"
          title="Accept this version"
          onClose={() => setConfirm(false)}
        >
          <p className="mb-4">
            Create a booking and order form from version {v.number} for{' '}
            {money(quoteTotal(v))}?
          </p>
          <p className="mb-3 text-sm">
            Confirm the payment milestones printed on the order form. Labels can
            be edited before the document is issued.
          </p>
          <div className="mb-4 grid gap-3">
            {milestoneLabels.map((label, index) => (
              <Field key={index} label={`Milestone ${index + 1} label`}>
                <Input
                  value={label}
                  onChange={(event) =>
                    setMilestoneLabels((current) =>
                      current.map((value, i) =>
                        i === index ? event.target.value : value,
                      ),
                    )
                  }
                />
              </Field>
            ))}
          </div>
          {hasAlbum !== hasAlbumMilestone && (
            <p role="alert" className="mb-4 text-danger">
              {hasAlbum
                ? 'This package includes an album. Add an album-specific milestone before issuing the order form.'
                : 'The milestone mentions an album, but this package has no album deliverable. Correct the label before issuing the order form.'}
            </p>
          )}
          {incomplete.length > 0 && (
            <p role="alert" className="mb-4 text-danger">
              Add a date, start time and end time for{' '}
              {incomplete.map((item) => item.name).join(', ')} in a revision
              before confirming the booking.
            </p>
          )}
          {error && (
            <p className="mb-4 text-danger" role="alert">
              {error}
            </p>
          )}
          <DialogActions>
            <Button
              className="btn primary"
              disabled={
                saving ||
                incomplete.length > 0 ||
                hasAlbum !== hasAlbumMilestone
              }
              onClick={async () => {
                const result = await run({
                  type: 'quote.accept',
                  id: q.id,
                  version: v.number,
                  milestoneLabels,
                });
                if (result?.id) navigate('/bookings/' + result.id);
              }}
            >
              Confirm Acceptance
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}
