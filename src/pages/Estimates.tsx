import { SearchBox } from '../components/FilterBar';
import { useAccountGuard } from '../data/account';
import {
  quotationStateLabels,
  useQuotationStates,
} from './QuotationManagement';
import {
  StructuredEstimates,
  useStructuredEnabled,
} from './StructuredEstimates';
import './estimate-editor.css';
import { EventCrew, CrewSummary } from '../components/EventCrew';
import {
  crewTotal,
  customError,
  maxPositions,
  serviceForRole,
} from '../data/crew';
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
import WorkspaceIcon, { iconForLabel } from '../components/WorkspaceIcon';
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
            New Estimate
          </Action>
        }
      />
      <Panel>
        <SearchBox
          label="Search records"
          placeholder="Client, event or document number"
          value={query}
          onChange={setQuery}
        />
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
  const structured = useStructuredEnabled();
  const states = useQuotationStates();
  const { data } = useStudio();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All Estimates');
  const rows = data.quotes
    .slice()
    .reverse()
    .flatMap((quote) => {
      if (quote.format === 'structured' && quote.structuredSummary) {
        const summary = quote.structuredSummary;
        const status = states[quote.id];
        if (
          (filter === 'Accepted' && status !== 'accepted') ||
          (filter === 'Drafts' && !!status) ||
          ![quote.number, summary.title, summary.clientName]
            .join(' ')
            .toLowerCase()
            .includes(query.trim().toLowerCase())
        )
          return [];
        return [
          [
            <Link
              className="font-semibold hover:underline"
              to={'/estimates/structured/' + quote.id}
            >
              {quote.number}
            </Link>,
            summary.clientName,
            dateLabel(summary.date),
            money(summary.totalPaise / 100),
            quote.bookingId ? (
              <Link className="text-accent" to={'/bookings/' + quote.bookingId}>
                Open booking
              </Link>
            ) : (
              <Chip>{quotationStateLabels[status] ?? 'Draft'}</Chip>
            ),
          ],
        ];
      }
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
          <div className="flex flex-wrap gap-2">
            <Action to="/estimates/new" primary>
              New Estimate
            </Action>
            {structured && (
              <Action to="/estimates/structured/new">
                New Client Proposal
              </Action>
            )}
          </div>
        }
      />
      <Panel>
        <SearchBox
          label="Search estimates"
          placeholder="Client or estimate number"
          value={query}
          onChange={setQuery}
        />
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
    crewRequirements: [],
  };
}
export function EstimateEditor() {
  const structured = useStructuredEnabled();
  const { id } = useParams();
  const [params] = useSearchParams();
  const { data, run } = useStudio();
  const navigate = useNavigate();
  const quote = data.quotes.find((q) => q.id === id);
  if (quote?.format === 'structured') return <StructuredEstimates />;
  if (id && !quote) return <Missing label="Estimate not found" />;
  if (quote?.bookingId)
    return <Missing label="An accepted estimate is locked" />;
  const editor = (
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
  if (id || !structured) return editor;
  return (
    <>
      <div className="mb-4">
        <Action
          to={
            '/estimates/structured/new' +
            (params.size ? '?' + params.toString() : '')
          }
        >
          Create a detailed client proposal
        </Action>
      </div>
      {editor}
    </>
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
      ? { ...structuredClone(prior), change: '' }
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
  const [original] = useState(() => ({ c, v, pricing }));
  useAccountGuard(
    () => original.c !== c || original.v !== v || original.pricing !== pricing,
  );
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
  const summaryItems = deliverableSummaries(selections);
  const totalCrew = crewTotal(v.events);
  const [openEndDate, setOpenEndDate] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const revision = (prior?.number ?? 0) + 1;
  function event(id: string, patch: Partial<Shoot>) {
    const fieldErrors = [
      ...('name' in patch ? [id + '-name'] : []),
      ...('coverage' in patch ? [id + '-coverage'] : []),
      ...('date' in patch ? [id + '-date'] : []),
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
    setSubmitted(true);
    const invalid: Record<string, string> = {};
    if (!c.name.trim()) invalid['client-name'] = 'Enter the client name.';
    for (const item of v.events) {
      if (!item.name.trim())
        invalid[item.id + '-name'] = 'Enter the event name.';
      if (!nextDay(item.date))
        invalid[item.id + '-date'] = 'Choose an event date.';
      const timingError = eventTimingError(item);
      if (timingError === 'end-date')
        invalid[item.id + '-end-date'] =
          'Choose an end date on or after the event date.';
      if (timingError === 'end')
        invalid[item.id + '-end'] =
          'Choose a later end time or select Ends next day.';
      const rows = item.crewRequirements ?? [];
      rows
        .filter((row) => row.code === 'custom')
        .forEach((row, i) => {
          const error = customError(rows, row);
          if (error) invalid[item.id + '-custom-' + i] = error;
        });
      if (!item.coverage.length)
        invalid[item.id + '-coverage'] =
          'Choose at least one type of coverage.';
    }
    if (totalCrew > maxPositions)
      invalid['crew-limit'] = 'Too many crew positions.';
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
      events: v.events.map((item) => ({
        ...item,
        crewRequirements: item.crewRequirements ?? [],
      })),
      number: revision,
      date: today(),
      deliverables: deliverableSummaries(deliverableSelections),
      deliverableSelections,
    });
  }
  return (
    <div className="estimate-editor">
      <header className="estimate-page-title">
        <Link
          to={quote ? '/estimates/' + quote.id : '/estimates'}
          className="estimate-back"
        >
          <span aria-hidden="true">←</span>{' '}
          {quote ? 'Back to estimate' : 'Back to Estimates'}
        </Link>
        <div>
          <h1>{quote ? 'Edit Estimate' : 'Create Estimate'}</h1>
          {quote && (
            <p>
              {estimateNumber(data, quote)} · Version {revision}
            </p>
          )}
        </div>
      </header>
      <nav
        className="estimate-sections print-hidden"
        aria-label="Estimate sections"
      >
        <a href="#estimate-client">Client</a>
        <a href="#estimate-events">Events</a>
        <a href="#estimate-deliverables">Deliverables</a>
        <a href="#estimate-pricing">Pricing</a>
      </nav>
      <form className="estimate-form grid items-start" onSubmit={submit}>
        <div className="estimate-fields">
          <Panel id="estimate-client" title="Client Details">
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

            <div className="estimate-client-grid grid gap-3 sm:grid-cols-2">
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
            title="Events & Coverage"
            action={
              <Button
                type="button"
                className="estimate-text-action"
                onClick={() =>
                  setVersion({ ...v, events: [...v.events, blankEvent(c.id)] })
                }
              >
                Add Event
              </Button>
            }
          >
            {v.events.map((item, index) => {
              const endsNextDay =
                !!item.date && item.endDate === nextDay(item.date);
              const showEndDate =
                openEndDate[item.id] ||
                !!errors[item.id + '-end-date'] ||
                (!!item.endDate && !endsNextDay);
              return (
                <fieldset className="estimate-event" key={item.id}>
                  <legend className="sr-only">Event {index + 1}</legend>
                  <header className="event-header">
                    <span aria-hidden="true" className="eyebrow">
                      Event {index + 1}
                    </span>
                    <div className="event-dates">
                      <DatePicker
                        aria-label="Date"
                        required
                        id={item.id + '-date'}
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

                      {showEndDate && (
                        <DatePicker
                          aria-label="End date (optional)"
                          placeholder="End date"
                          aria-invalid={!!errors[item.id + '-end-date']}
                          aria-describedby={
                            errors[item.id + '-end-date']
                              ? item.id + '-end-date-error'
                              : undefined
                          }
                          id={item.id + '-end-date'}
                          value={item.endDate ?? ''}
                          onValueChange={(value) => {
                            event(item.id, { endDate: value || undefined });
                            setOpenEndDate((current) => ({
                              ...current,
                              [item.id]: false,
                            }));
                          }}
                        />
                      )}
                    </div>
                    <label className="flex items-center gap-2">
                      <Checkbox
                        disabled={!nextDay(item.date)}
                        checked={endsNextDay}
                        onChange={(e) => {
                          event(item.id, {
                            endDate: e.target.checked
                              ? nextDay(item.date)
                              : undefined,
                          });
                          setOpenEndDate((current) => ({
                            ...current,
                            [item.id]: false,
                          }));
                        }}
                      />
                      Ends next day
                    </label>
                    {!showEndDate && (
                      <Button
                        type="button"
                        className="estimate-text-action"
                        onClick={() =>
                          setOpenEndDate((current) => ({
                            ...current,
                            [item.id]: true,
                          }))
                        }
                      >
                        {endsNextDay ? 'Change end date' : '+ End date'}
                      </Button>
                    )}

                    {v.events.length > 1 && (
                      <Button
                        type="button"
                        className="estimate-text-action event-remove"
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
                  </header>
                  {errors[item.id + '-end-date'] && (
                    <p
                      role="alert"
                      id={item.id + '-end-date-error'}
                      className="text-xs text-danger"
                    >
                      {errors[item.id + '-end-date']}
                    </p>
                  )}
                  <div className="event-timing">
                    <Field label="Event name" error={errors[item.id + '-name']}>
                      <Input
                        id={item.id + '-name'}
                        value={item.name}
                        onChange={(e) =>
                          event(item.id, { name: e.target.value })
                        }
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
                  </div>
                  <div className="event-location">
                    <Field label="Venue">
                      <Input
                        placeholder="Venue or TBC"
                        value={item.venue}
                        onChange={(e) =>
                          event(item.id, { venue: e.target.value })
                        }
                      />
                    </Field>

                    <div
                      className="event-services"
                      role="group"
                      aria-label="Services"
                    >
                      <span className="text-xs font-medium text-muted">
                        Services
                      </span>
                      <div className="flex min-h-[var(--control-height)] flex-wrap items-center gap-x-4 gap-y-1">
                        {['Photography', 'Video', 'Drone'].map(
                          (check, coverageIndex) => (
                            <label
                              key={check}
                              className="flex items-center gap-1.5"
                            >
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
                                      : item.coverage.filter(
                                          (s) => s !== check,
                                        ),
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
                      </div>
                    </div>
                  </div>
                  <EventCrew
                    event={item}
                    index={index}
                    submitted={submitted}
                    onChange={(crewRequirements) => {
                      const coverage = new Set(item.coverage);
                      for (const row of crewRequirements) {
                        const service = serviceForRole[row.code];
                        if (
                          service &&
                          !item.crewRequirements?.some(
                            (prev) => prev.code === row.code,
                          )
                        )
                          coverage.add(service);
                      }
                      event(item.id, {
                        crewRequirements,
                        coverage: [...coverage],
                      });
                    }}
                  />
                </fieldset>
              );
            })}
            {totalCrew > maxPositions && (
              <p
                tabIndex={-1}
                id="crew-limit"
                role="alert"
                className="text-danger"
              >
                {totalCrew} positions selected. Reduce the estimate to{' '}
                {maxPositions} or fewer.
              </p>
            )}
          </Panel>
          <Panel id="estimate-deliverables" title="Deliverables">
            <DeliverablesEditor
              compact
              value={selections}
              onChange={setSelections}
            />
          </Panel>
          <Panel id="estimate-pricing" title="Pricing & Terms">
            <div className="estimate-pricing-grid grid gap-3 sm:grid-cols-3">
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
          <p className="text-sm text-muted">
            {c.name || 'Client pending'} · {v.events.length}{' '}
            {v.events.length === 1 ? 'event' : 'events'}
          </p>
          <div className="estimate-summary-items">
            <CrewSummary events={v.events} />
            <section>
              <h3>Deliverables</h3>
              {summaryItems.length ? (
                <ul>
                  {summaryItems.map((text, index) => (
                    <li key={index}>{text}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted">None selected</p>
              )}
            </section>
          </div>
          <div className="estimate-total">
            <span className="text-sm text-muted">Total estimate</span>
            <strong className="text-xl font-semibold tabular-nums">
              {money(quoteTotal(pricedVersion))}
            </strong>
          </div>
          <Button
            className="btn primary hidden lg:inline-flex"
            disabled={saving}
          >
            {saving ? 'Saving…' : prior ? 'Save Revision' : 'Save Estimate'}
          </Button>
          {quote && (
            <Link className="estimate-history" to={'/estimates/' + quote.id}>
              Version History
            </Link>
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
            {saving ? 'Saving…' : prior ? 'Save Revision' : 'Save Estimate'}
          </Button>
        </div>
      </form>
    </div>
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
  if (q?.format === 'structured') return <StructuredEstimates />;
  if (!q || !c || !v) return <Missing label="Estimate not found" />;
  const crewEvents = v.events.filter((event) => event.crewRequirements?.length);
  const incomplete = v.events.filter((item) => !nextDay(item.date));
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
      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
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
            <CrewSummary events={v.events} />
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
                {crewTotal(version.events) > 0
                  ? ' · ' + crewTotal(version.events) + ' crew'
                  : ''}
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
          title="Confirm Booking"
          subtitle={estimateNumber(data, q) + ' · Version ' + v.number}
          onClose={() => setConfirm(false)}
        >
          <div className="booking-confirm-summary">
            <div className="booking-confirm-metrics">
              <div>
                <span className="booking-confirm-metric-label">
                  <span className="booking-confirm-inline-icon">
                    <WorkspaceIcon name="wallet" className="h-4 w-4" />
                  </span>
                  Booking amount
                </span>
                <strong>{money(quoteTotal(v))}</strong>
              </div>
              <div>
                <span className="booking-confirm-metric-label">
                  <span className="booking-confirm-inline-icon">
                    <WorkspaceIcon name="clients" className="h-4 w-4" />
                  </span>
                  Required crew
                </span>
                <strong>{crewTotal(v.events)} members</strong>
              </div>
            </div>
          </div>
          {crewEvents.length > 0 && (
            <section
              className="booking-confirm-crew"
              aria-label="Required crew"
            >
              <h3 className="studio-icon-heading">
                <WorkspaceIcon
                  name="clients"
                  className="h-[18px] w-[18px] text-muted"
                />
                Crew Requirements
              </h3>
              {crewEvents.map((event, index) => (
                <div className="booking-confirm-event" key={event.id}>
                  <h4>
                    {event.name.trim() || 'Event ' + (index + 1)}
                    {crewEvents.length > 1 && (
                      <span>{crewTotal([event])} required</span>
                    )}
                  </h4>
                  <ul>
                    {event.crewRequirements?.map((row, rowIndex) => (
                      <li key={row.code + '-' + rowIndex}>
                        <span className="booking-confirm-role">
                          <WorkspaceIcon
                            name={iconForLabel(row.label) ?? 'team'}
                            className="h-4 w-4 shrink-0 text-muted"
                          />
                          {row.label.trim() || 'Custom crew role'}
                        </span>
                        <strong>× {row.quantity}</strong>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <p className="booking-confirm-helper">
                Crew vacancies will be created automatically.
              </p>
            </section>
          )}
          <section className="booking-confirm-milestones">
            <h3 className="studio-icon-heading">
              <WorkspaceIcon
                name="creditCard"
                className="h-[18px] w-[18px] text-muted"
              />
              Payment Milestones
            </h3>
            {milestoneLabels.map((label, index) => (
              <label className="booking-confirm-milestone" key={index}>
                <span
                  className="booking-confirm-milestone-icon"
                  aria-hidden="true"
                >
                  <WorkspaceIcon
                    name={
                      index === 0
                        ? 'coins'
                        : index === 1
                          ? 'calendar'
                          : 'wallet'
                    }
                    className="h-4 w-4"
                  />
                </span>
                <Input
                  aria-label={`Payment milestone ${index + 1} name`}
                  value={label}
                  onChange={(event) =>
                    setMilestoneLabels((current) =>
                      current.map((value, i) =>
                        i === index ? event.target.value : value,
                      ),
                    )
                  }
                />
              </label>
            ))}
          </section>
          {hasAlbum !== hasAlbumMilestone && (
            <p role="alert" className="mb-4 text-danger">
              {hasAlbum
                ? 'This package includes an album. Add an album-specific milestone before issuing the order form.'
                : 'The milestone mentions an album, but this package has no album deliverable. Correct the label before issuing the order form.'}
            </p>
          )}
          {incomplete.length > 0 && (
            <p role="alert" className="mb-4 text-danger">
              Add an event date for{' '}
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
              <WorkspaceIcon name="check" className="h-4 w-4" />
              Confirm Booking
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}
