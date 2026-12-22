import { useAccount } from '../data/account';
import {
  replacePaymentConfirmation,
  useConfirmation,
} from '../data/confirmation';
import { EstimateNavigation } from '../components/EstimateNavigation';
import {
  DefaultsSummary,
  useEstimateDefaults,
} from '../components/EstimateStandard';
import { SearchBox } from '../components/FilterBar';
import { useQuery } from '../data/directory';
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
import { draftAmount, numericDraftError } from '../data/numericInput';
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
import { Num } from '../components/StructuredScope';
import {
  deliverableSummaries,
  initialDeliverables,
} from '../data/deliverables';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Link,
  useLocation,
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
import { A4Document } from './Documents';
import DocumentViewport from '../components/DocumentViewport';
import { useStudio, type LegacyEstimateDraft } from '../data/store';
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
  type DocumentRecord,
  estimatePaymentTriggers,
  toPaise,
  type EstimatePaymentTerm,
  type EstimatePaymentTrigger,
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
  const { data, role } = useStudio();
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
      const status = quote.bookingId
        ? 'Booked'
        : quote.accepted
          ? 'Accepted'
          : 'Draft';
      if (
        (filter !== 'All Estimates' &&
          filter !== (quote.accepted ? 'Accepted' : 'Drafts')) ||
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
      {(role === 'owner' || role === 'manager') && <EstimateNavigation />}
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
  const lead = data.leads.find((item) => item.id === params.get('lead'));
  const clientId =
    quote?.clientId ?? lead?.clientId ?? params.get('client') ?? undefined;
  if (quote?.format === 'structured') return <StructuredEstimates />;
  if (id && !quote) return <Missing label="Estimate not found" />;
  if (quote?.bookingId)
    return <Missing label="An accepted estimate is locked" />;
  const editor = (
    <EstimateForm
      key={id ? id + params.toString() : params.toString()}
      quote={quote}
      lead={lead}
      client={data.clients.find((c) => c.id === clientId)}
      clientId={clientId}
      onSave={async (client, v) => {
        const result = await run({
          type: 'quote.save',
          id: quote?.id,
          clientId:
            clientId ?? data.clients.find((item) => item.id === client.id)?.id,
          leadId: params.get('lead') ?? undefined,
          ...(quote && { baseVersion: v.number - 1 }),
          client,
          version: v,
        });
        if (result?.id) {
          navigate('/estimates/' + result.id);
          return true;
        }
        return false;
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

const estimateSteps = [
  'Client Details',
  'Events & Coverage',
  'Deliverables',
  'Pricing & Payment Terms',
  'Review & Preview',
] as const;

type BuilderDraft = LegacyEstimateDraft & {
  step?: number;
  editingEvent?: string;
  openEndDate?: Record<string, boolean>;
};

function readBuilderDraft(key: string): BuilderDraft | undefined {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as BuilderDraft;
  } catch {
    return undefined;
  }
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
  onSave: (c: Client, v: QuoteVersion) => Promise<boolean>;
}) {
  const { data, saving, draftOwner, legacyEstimateDrafts } = useStudio();
  const { pathname, search } = useLocation();
  const draftKey = pathname + search;
  const [latest] = useState(() => quote?.versions.at(-1));
  const storageKey = draftOwner
    ? JSON.stringify([
        'studio-estimate-builder',
        draftOwner,
        draftKey,
        latest?.number,
      ])
    : undefined;
  const [restored] = useState<BuilderDraft | undefined>(
    () =>
      (storageKey && readBuilderDraft(storageKey)) ||
      legacyEstimateDrafts.get(draftKey),
  );
  const [draftPreview, setDraftPreview] = useState(false);
  const [editTerms, setEditTerms] = useState(false);
  const [step, setStep] = useState(restored?.step ?? 0);
  const [furthest, setFurthest] = useState(step);
  const [editingEvent, setEditingEvent] = useState(restored?.editingEvent);
  const [openEndDate, setOpenEndDate] = useState(restored?.openEndDate ?? {});
  const [draftStatus, setDraftStatus] = useState(
    restored ? 'Draft recovered' : '',
  );
  const [params] = useSearchParams();
  const requestedVersion = Number(params.get('reconcile'));
  const historical = quote?.versions.find(
    (version) => version.number === requestedVersion,
  );
  const prior = historical ?? latest;
  const defaults = useEstimateDefaults();
  const defaultTerms: EstimatePaymentTerm[] | undefined =
    defaults.data?.approvedPaymentTerms?.map((term) => ({
      ...term,
      mode: 'percentage',
    }));
  const issuedSource =
    historical &&
    data.documents.find(
      (doc) =>
        doc.kind === 'Estimate / Quotation' &&
        doc.estimateId === quote?.id &&
        doc.note.startsWith(`Version ${historical.number} · `),
    );
  const pack = data.settings.packages.find(
    (p) => p.id === params.get('package'),
  );
  const [c, setClient] = useState<Client>(
    () =>
      restored?.client ??
      issuedSource?.client ??
      client ?? { id: uid(), name: '', phone: '', couple: '', address: '' },
  );
  const [v, setVersion] = useState<QuoteVersion>(
    () =>
      restored?.version ??
      (prior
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
            terms: lead?.request ?? '',
            change: '',
            date: today(),
          }),
  );
  const [pricing, setPricing] = useState(
    () =>
      restored?.pricing ?? {
        price: String(v.price),
        extras: String(
          (toPaise(v.extras) -
            (v.chargeableExtras ?? []).reduce(
              (sum, row) => sum + toPaise(row.value),
              0,
            )) /
            100,
        ),
        discount: String(v.discount),
      },
  );
  const effectivePaymentTerms =
    v.paymentTerms ?? (!quote ? defaultTerms : undefined);
  const pricedVersion = {
    ...v,
    paymentTerms: effectivePaymentTerms,
    price: draftAmount(pricing.price),
    extras:
      (toPaise(draftAmount(pricing.extras)) +
        (v.chargeableExtras ?? []).reduce(
          (sum, row) => sum + toPaise(row.value),
          0,
        )) /
      100,
    discount: draftAmount(pricing.discount),
  };
  const [selections, setSelections] = useState(
    () =>
      restored?.selections ??
      initialDeliverables(prior, pack?.deliverableSelections),
  );
  const [original] = useState(() => ({ c, v, pricing, selections }));
  const changed =
    !!restored ||
    original.c !== c ||
    original.v !== v ||
    original.pricing !== pricing ||
    original.selections !== selections;
  const writing = useRef(false);
  const draft = {
    client: c,
    version: v,
    pricing,
    selections,
    step,
    editingEvent,
    openEndDate,
  };
  const serialized = JSON.stringify(draft);
  const persisted = useRef(
    restored && storageKey ? JSON.stringify(restored) : undefined,
  );
  function saveDraft(manual = false) {
    try {
      if (!storageKey) throw new Error('Draft storage unavailable');
      localStorage.setItem(storageKey, serialized);
      persisted.current = serialized;
      if (manual) setDraftStatus('Draft saved on this device');
    } catch {
      legacyEstimateDrafts.set(draftKey, draft);
      setDraftStatus('Draft could only be kept in this session');
    }
  }
  useEffect(() => {
    if (!changed || writing.current) return;
    try {
      if (!storageKey) throw new Error('Draft storage unavailable');
      localStorage.setItem(storageKey, serialized);
      persisted.current = serialized;
    } catch {
      legacyEstimateDrafts.set(
        draftKey,
        JSON.parse(serialized) as BuilderDraft,
      );
    }
  }, [changed, draftKey, legacyEstimateDrafts, serialized, storageKey]);
  useAccountGuard(
    () => changed && persisted.current !== serialized && !writing.current,
  );
  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      if (changed && persisted.current !== serialized) e.preventDefault();
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [changed, serialized]);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  function goTo(next: number) {
    setStep(next);
    setFurthest((current) => Math.max(current, next));
    requestAnimationFrame(() => stepHeading.current?.focus());
  }
  const [errors, setErrors] = useState<Record<string, string>>({});
  const summaryItems = deliverableSummaries(selections);
  const totalCrew = crewTotal(v.events);
  const [submitted, setSubmitted] = useState(false);
  const revision = (latest?.number ?? 0) + 1;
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
  function validateClient(invalid: Record<string, string>) {
    if (!c.name.trim()) invalid['client-name'] = 'Enter the client name.';
    const phone = c.phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
    if (
      !data.clients.some((item) => item.id === c.id) &&
      phone &&
      data.clients.some(
        (item) =>
          item.phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '') === phone,
      )
    )
      invalid['client-phone'] =
        'This mobile number belongs to an existing client. Select that client.';
  }
  function validateEvents(invalid: Record<string, string>, events = v.events) {
    for (const item of events) {
      if (!item.name.trim())
        invalid[item.id + '-name'] = 'Enter the event name.';
      if ((openEndDate[item.id] ?? !!item.endDate) && !item.endDate)
        invalid[item.id + '-end-date'] =
          'Choose the end date or turn off multi-day coverage.';
      if (!nextDay(item.date))
        invalid[item.id + '-date'] = 'Choose an event date.';
      const timingError = eventTimingError(item);
      if (timingError === 'end-date')
        invalid[item.id + '-end-date'] =
          'Choose an end date on or after the event date.';
      if (timingError === 'end')
        invalid[item.id + '-end'] =
          'Choose a later end time or set a later end date.';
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
  }
  function validateDeliverables(invalid: Record<string, string>) {
    const names = new Set<string>();
    const selectedKinds = new Set(
      selections
        .filter((item) => item.kind !== 'Custom')
        .map((item) => item.kind),
    );
    for (const [index, item] of selections.entries()) {
      if (item.kind !== 'Custom') {
        const error = numericDraftError(item.quantity ?? '', { min: 1 });
        if (error) invalid['deliverable-' + index] = error;
        continue;
      }
      const name = item.name
        ?.trim()
        .replace(/\s+/g, ' ')
        .toLowerCase()
        .replace(/^row data$/, 'raw data');
      if (
        !name ||
        names.has(name) ||
        (name === 'raw data' && selectedKinds.has('Raw Data'))
      )
        invalid['deliverable-' + index] = name
          ? 'Remove duplicate custom deliverables.'
          : 'Name each custom deliverable.';
      if (name) names.add(name);
    }
  }
  function validatePricing(invalid: Record<string, string>) {
    for (const [key, value] of Object.entries(pricing)) {
      const error = numericDraftError(value, { decimals: 2, max: 100_000_000 });
      if (error) invalid['price-' + key] = error;
    }
    if (!pricing.price.trim())
      invalid['price-price'] = 'Enter the package price.';
    if (quoteTotal(pricedVersion) < 0)
      invalid['price-discount'] =
        'Discount cannot exceed the price and extras.';
    const terms = effectivePaymentTerms ?? [];
    if (
      terms.some(
        (term) =>
          !term.name.trim() ||
          !term.paymentTrigger ||
          (term.mode !== 'remaining' && term.value <= 0),
      )
    ) {
      invalid['payment-error'] =
        'Give each milestone a name, a trigger and a positive amount.';
    } else if (
      terms.length &&
      terms.every((term) => term.mode === 'percentage') &&
      terms.reduce((sum, term) => sum + term.value, 0) !== 10000
    ) {
      invalid['payment-error'] = 'Payment milestones must total 100%.';
    }
    const schedule = previewSchedule(pricedVersion) ?? [];
    if (
      !invalid['payment-error'] &&
      terms.length &&
      (terms.filter((term) => term.mode === 'remaining').length > 1 ||
        schedule.some((term) => term.amount < 0) ||
        schedule.reduce((sum, term) => sum + toPaise(term.amount), 0) !==
          toPaise(quoteTotal(pricedVersion)))
    )
      invalid['payment-error'] =
        'Payment milestones must reconcile to the total payable.';
    if (prior && !v.change.trim())
      invalid['revision-change'] = 'Explain what changed in this revision.';
  }
  function showErrors(invalid: Record<string, string>) {
    setErrors(invalid);
    const first = Object.keys(invalid)[0];
    const item = v.events.find((entry) => first?.startsWith(entry.id + '-'));
    if (item) setEditingEvent(item.id);
    if (first)
      requestAnimationFrame(() =>
        (
          document.getElementById(first) ??
          document.getElementById('builder-validation')
        )?.focus(),
      );
    return !!first;
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving || writing.current) return;
    if (latest?.number !== quote?.versions.at(-1)?.number) {
      setErrors({
        revision:
          'A newer revision was saved. Open the latest revision before saving again.',
      });
      return;
    }
    const checks = [
      validateClient,
      validateEvents,
      validateDeliverables,
      validatePricing,
    ];
    for (
      let index = step === 4 ? 0 : step;
      index <= Math.min(3, step);
      index++
    ) {
      const invalid: Record<string, string> = {};
      checks[index](invalid);
      if (Object.keys(invalid).length) {
        setSubmitted(true);
        goTo(index);
        showErrors(invalid);
        return;
      }
    }
    if (!e.currentTarget.reportValidity()) return;
    setErrors({});
    if (step < 4) {
      setEditingEvent(undefined);
      goTo(step + 1);
      return;
    }
    const deliverableSelections = normalizeDeliverableQuantities(
      selections,
    ).filter((item) => item.kind !== 'Custom' || item.name?.trim());
    writing.current = true;
    try {
      if (
        await onSave(c, {
          ...pricedVersion,
          events: v.events.map((item) => ({
            ...item,
            crewRequirements: item.crewRequirements ?? [],
          })),
          number: revision,
          date: today(),
          deliverables: deliverableSummaries(deliverableSelections),
          deliverableSelections,
        })
      ) {
        legacyEstimateDrafts.delete(draftKey);
        try {
          if (storageKey) localStorage.removeItem(storageKey);
        } catch {
          /* Browser storage may be unavailable. */
        }
      }
    } finally {
      writing.current = false;
    }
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
      <nav className="builder-steps" aria-label="Estimate steps">
        {estimateSteps.map((label, index) => (
          <Button
            key={label}
            type="button"
            aria-current={index === step ? 'step' : undefined}
            disabled={index > furthest}
            onClick={() => goTo(index)}
          >
            <span aria-hidden="true">
              <WorkspaceIcon
                name={iconForLabel(label) ?? 'estimate'}
                className="size-3.5"
              />
            </span>{' '}
            {label}
          </Button>
        ))}
      </nav>
      <h2 ref={stepHeading} tabIndex={-1} className="sr-only">
        {estimateSteps[step]}
      </h2>
      <form
        noValidate
        className="estimate-form builder-form"
        onSubmit={(e) => void submit(e)}
      >
        <div className="estimate-fields">
          {step === 0 && (
            <Panel id="estimate-client" title="Client Details">
              {!clientId && data.clients.length > 0 && (
                <Field label="Client record">
                  <Combobox
                    aria-label="Client record"
                    value={
                      data.clients.some((item) => item.id === c.id) ? c.id : ''
                    }
                    onValueChange={(id) => {
                      const selected = data.clients.find(
                        (item) => item.id === id,
                      );
                      setClient(
                        selected ?? {
                          id: uid(),
                          name: '',
                          phone: '',
                          couple: '',
                          address: '',
                        },
                      );
                      setErrors({});
                    }}
                  >
                    <Option value="">Create new client</Option>
                    {data.clients.map((client) => (
                      <Option key={client.id} value={client.id}>
                        {[client.name, client.phone]
                          .filter(Boolean)
                          .join(' · ')}
                      </Option>
                    ))}
                  </Combobox>
                </Field>
              )}
              <div className="estimate-client-grid grid gap-3 sm:grid-cols-2">
                {(
                  [
                    ['name', 'Client name'],
                    ['phone', 'Mobile number (optional)'],
                    ['couple', 'Bride & Groom names (optional)'],
                    ['address', 'Address (optional)'],
                  ] as const
                ).map(([key, label]) => (
                  <Field
                    key={key}
                    label={label}
                    error={errors['client-' + key]}
                  >
                    <Input
                      value={c[key]}
                      id={'client-' + key}
                      onChange={(e) =>
                        setClient({ ...c, [key]: e.target.value })
                      }
                    />
                  </Field>
                ))}
              </div>
            </Panel>
          )}
          {step === 1 && (
            <Panel
              id="estimate-events"
              title={editingEvent ? 'Event details' : 'Events & Coverage'}
              action={
                !editingEvent && (
                  <Button
                    type="button"
                    onClick={() => {
                      const item = blankEvent(c.id);
                      setVersion({ ...v, events: [...v.events, item] });
                      setEditingEvent(item.id);
                    }}
                  >
                    Add Event
                  </Button>
                )
              }
            >
              {!editingEvent &&
                v.events.some(
                  (item, index) =>
                    !!item.date &&
                    v.events
                      .slice(0, index)
                      .some((earlier) => earlier.date > item.date),
                ) && (
                  <p className="text-sm text-accent" role="status">
                    Some events are out of date order. Verify their dates or
                    reorder the events.
                  </p>
                )}
              {v.events.map((item, index) => {
                if (editingEvent && editingEvent !== item.id) return null;
                function duplicate() {
                  const copy = { ...structuredClone(item), id: uid() };
                  const events = [...v.events];
                  events.splice(index + 1, 0, copy);
                  setVersion({ ...v, events });
                  setEditingEvent(copy.id);
                }
                function reorder(direction: number) {
                  const events = [...v.events];
                  [events[index], events[index + direction]] = [
                    events[index + direction],
                    events[index],
                  ];
                  setVersion({ ...v, events });
                }
                if (!editingEvent)
                  return (
                    <article
                      className="estimate-event builder-event-card"
                      key={item.id}
                    >
                      <div className="min-w-0">
                        <strong>{item.name || 'Untitled event'}</strong>
                        <p className="text-sm text-muted">
                          {item.date ? scheduleLabel(item) : 'Date pending'} ·{' '}
                          {item.coverage.join(', ')}
                        </p>
                        <p className="text-xs text-muted">
                          {item.venue || 'Venue pending'} · {crewTotal([item])}{' '}
                          crew positions
                        </p>
                      </div>
                      <div className="builder-event-actions">
                        <Button
                          type="button"
                          onClick={() => setEditingEvent(item.id)}
                        >
                          Edit Event
                        </Button>
                        <Button type="button" onClick={duplicate}>
                          Duplicate
                        </Button>
                        <Button
                          type="button"
                          disabled={index === 0}
                          aria-label={
                            'Move ' + (item.name || 'event') + ' earlier'
                          }
                          onClick={() => reorder(-1)}
                        >
                          ↑
                        </Button>
                        <Button
                          type="button"
                          disabled={index === v.events.length - 1}
                          aria-label={
                            'Move ' + (item.name || 'event') + ' later'
                          }
                          onClick={() => reorder(1)}
                        >
                          ↓
                        </Button>
                        <Button
                          type="button"
                          disabled={v.events.length === 1}
                          onClick={() =>
                            setVersion({
                              ...v,
                              events: v.events.filter(
                                (entry) => entry.id !== item.id,
                              ),
                            })
                          }
                        >
                          Remove
                        </Button>
                      </div>
                    </article>
                  );

                const multiDay = openEndDate[item.id] ?? !!item.endDate;
                return (
                  <fieldset className="estimate-event" key={item.id}>
                    <legend className="sr-only">Event {index + 1}</legend>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field
                        label="Event date"
                        error={errors[item.id + '-date']}
                      >
                        <DatePicker
                          aria-label="Date"
                          id={item.id + '-date'}
                          value={item.date}
                          onValueChange={(date) => event(item.id, { date })}
                        />
                      </Field>
                      {multiDay && (
                        <Field
                          label="End date"
                          error={errors[item.id + '-end-date']}
                        >
                          <DatePicker
                            aria-label="End date"
                            id={item.id + '-end-date'}
                            value={item.endDate ?? ''}
                            onValueChange={(value) =>
                              event(item.id, { endDate: value || undefined })
                            }
                          />
                        </Field>
                      )}
                    </div>
                    <label className="flex items-center gap-2">
                      <Checkbox
                        checked={multiDay}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setOpenEndDate((current) => ({
                            ...current,
                            [item.id]: checked,
                          }));
                          if (!checked) event(item.id, { endDate: undefined });
                        }}
                      />
                      Multi-day event
                    </label>
                    {item.date && item.date < today() && (
                      <p className="text-sm text-accent" role="status">
                        This start date is in the past. Verify that it is
                        intentional.
                      </p>
                    )}
                    <div className="event-timing">
                      <Field
                        label="Event name"
                        error={errors[item.id + '-name']}
                      >
                        <Input
                          id={item.id + '-name'}
                          value={item.name}
                          onChange={(e) =>
                            event(item.id, { name: e.target.value })
                          }
                        />
                      </Field>
                      <Field label="Start time (optional)">
                        <TimePicker
                          value={item.start}
                          onValueChange={(selectedValue) =>
                            event(item.id, { start: selectedValue })
                          }
                        />
                      </Field>
                      <Field
                        label="End time (optional)"
                        error={errors[item.id + '-end']}
                      >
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
                      compact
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
                    <Button
                      type="button"
                      onClick={(e) => {
                        const invalid: Record<string, string> = {};
                        validateEvents(invalid, [item]);
                        if (multiDay && !item.endDate)
                          invalid[item.id + '-end-date'] =
                            'Choose the end date or turn off multi-day coverage.';
                        if (showErrors(invalid)) {
                          setSubmitted(true);
                          return;
                        }
                        const invalidInput = e.currentTarget
                          .closest('fieldset')
                          ?.querySelector<HTMLInputElement>('input:invalid');
                        if (invalidInput && !invalidInput.reportValidity())
                          return;
                        setEditingEvent(undefined);
                      }}
                    >
                      Done
                    </Button>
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
          )}
          {step === 2 && (
            <Panel id="estimate-deliverables" title="Deliverables">
              <DeliverablesEditor
                compact
                value={selections}
                onChange={setSelections}
              />
            </Panel>
          )}
          {step === 3 && (
            <Panel id="estimate-pricing" title="Pricing & Payment Terms">
              <DefaultsSummary
                status={defaults}
                onConfigure={() => legacyEstimateDrafts.set(draftKey, draft)}
              />
              <div className="estimate-pricing-grid grid gap-3 sm:grid-cols-3">
                {(
                  [
                    ['price', 'Combined package price'],
                    ['extras', 'Other extras'],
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
              {!!defaults.data?.standard.rates.some((rate) => rate.price) && (
                <Field label="Add a chargeable service">
                  <Combobox
                    aria-label="Add a chargeable service"
                    value=""
                    onValueChange={(value) => {
                      const rate = defaults.data?.standard.rates[Number(value)];
                      if (!value || !rate?.price) return;
                      setVersion((current) => ({
                        ...current,
                        chargeableExtras: [
                          ...(current.chargeableExtras ?? []),
                          { label: rate.name, value: rate.price! / 100 },
                        ],
                      }));
                    }}
                  >
                    <Option value="">Choose from the rate card</Option>
                    {defaults.data.standard.rates.map((rate, index) =>
                      rate.price &&
                      !(v.chargeableExtras ?? []).some(
                        (item) => item.label === rate.name,
                      ) ? (
                        <Option key={index} value={String(index)}>
                          {rate.name + ' · ' + money(rate.price / 100)}
                        </Option>
                      ) : null,
                    )}
                  </Combobox>
                </Field>
              )}
              {v.chargeableExtras?.map((row, index) => (
                <div
                  key={row.label}
                  className="builder-event-card rounded-md border border-line p-2 text-sm"
                >
                  <span>
                    {row.label} · {money(row.value)}
                  </span>
                  <Button
                    type="button"
                    aria-label={'Remove ' + row.label}
                    onClick={() =>
                      setVersion((current) => ({
                        ...current,
                        chargeableExtras: current.chargeableExtras?.filter(
                          (_, i) => i !== index,
                        ),
                      }))
                    }
                  >
                    Remove
                  </Button>
                </div>
              ))}
              {historical && (
                <div className="mt-4 space-y-2 rounded-md border border-line p-3 text-sm">
                  <p>
                    Review the agreed payment terms for issued revision V
                    {historical.number} using the original document and client
                    correspondence. Issue the reconciled revision and obtain
                    client acceptance.
                  </p>
                  {issuedSource && (
                    <Link
                      className="underline"
                      to={'/documents/' + issuedSource.id}
                      target="_blank"
                      rel="noopener"
                    >
                      View original issued estimate
                    </Link>
                  )}
                </div>
              )}
              <section className="grid gap-2 border-t border-line pt-3">
                <div className="builder-event-card">
                  <h3 className="font-semibold">Payment milestones</h3>
                  <Button
                    type="button"
                    aria-expanded={editTerms}
                    onClick={() => setEditTerms(!editTerms)}
                  >
                    {editTerms ? 'Hide payment editor' : 'Customize schedule'}
                  </Button>
                </div>
                {!editTerms &&
                  (effectivePaymentTerms?.length ? (
                    <ul className="grid gap-1.5 text-sm">
                      {previewSchedule(pricedVersion)?.map((term) => (
                        <li
                          key={term.id}
                          className="builder-event-card border-b border-line py-1"
                        >
                          <span>
                            {term.label}
                            {term.percentage === undefined
                              ? ''
                              : ' · ' + term.percentage + '%'}
                            <small className="block text-muted">
                              {term.paymentTrigger &&
                                estimatePaymentTriggers[term.paymentTrigger]}
                            </small>
                          </span>
                          <strong className="tabular-nums">
                            {money(term.amount)}
                          </strong>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted">
                      Add an agreed payment schedule before issuing.
                    </p>
                  ))}
              </section>
              {editTerms && (
                <EstimatePaymentTerms
                  terms={effectivePaymentTerms ?? []}
                  inherited={
                    !quote && !v.paymentTerms && !!defaultTerms?.length
                  }
                  defaults={defaultTerms}
                  onChange={(paymentTerms) =>
                    setVersion((current) => ({ ...current, paymentTerms }))
                  }
                />
              )}
              <Field label="Notes & Studio Terms">
                <Textarea
                  value={v.terms}
                  onChange={(e) => setVersion({ ...v, terms: e.target.value })}
                />
              </Field>
              {prior && (
                <Field label="What changed?">
                  <Input
                    id="revision-change"
                    value={v.change}
                    onChange={(e) =>
                      setVersion({ ...v, change: e.target.value })
                    }
                  />
                </Field>
              )}
            </Panel>
          )}
          {step === 4 && (
            <Panel id="estimate-review" title="Review & Preview">
              <div className="estimate-review-header">
                <div>
                  <p className="text-sm text-muted">Client</p>
                  <strong>{c.name || 'Client pending'}</strong>
                </div>
                <div>
                  <p className="text-sm text-muted">Total payable</p>
                  <strong className="tabular-nums">
                    {money(quoteTotal(pricedVersion))}
                  </strong>
                </div>
              </div>
              <dl className="builder-review">
                <div>
                  <dt>Coverage</dt>
                  <dd>
                    {v.events.length} events · {totalCrew} crew positions
                  </dd>
                </div>
                <div>
                  <dt>Deliverables</dt>
                  <dd>{summaryItems.length} included</dd>
                </div>
              </dl>
              <div className="actions mt-4">
                <Button type="button" onClick={() => setDraftPreview(true)}>
                  Preview Draft
                </Button>
                {quote && (
                  <Link className="btn" to={'/estimates/' + quote.id}>
                    Version History
                  </Link>
                )}
              </div>
            </Panel>
          )}
          {Object.keys(errors).length > 0 && (
            <p
              id="builder-validation"
              role="alert"
              tabIndex={-1}
              className="text-sm text-danger"
            >
              {Object.values(errors)[0]}
            </p>
          )}
        </div>
        <div className="builder-footer print-hidden">
          <div>
            <p className="text-xs text-muted">Total payable</p>
            <strong className="tabular-nums">
              {money(quoteTotal(pricedVersion))}
            </strong>
            <p className="text-xs text-muted" role="status">
              {draftStatus}
            </p>
          </div>
          <div className="actions">
            <Button
              type="button"
              disabled={step === 0 || saving}
              onClick={() => {
                setErrors({});
                goTo(step - 1);
              }}
            >
              Back
            </Button>
            <Button
              type="button"
              disabled={saving}
              onClick={() => saveDraft(true)}
            >
              Save Draft
            </Button>
            <Button className="btn primary" disabled={saving}>
              {saving
                ? 'Saving…'
                : step < 4
                  ? 'Continue'
                  : prior
                    ? 'Save Revision'
                    : 'Save Estimate'}
            </Button>
          </div>
        </div>
      </form>
      {draftPreview && (
        <DraftEstimatePreview
          client={c}
          version={{ ...pricedVersion, deliverables: summaryItems }}
          standard={defaults.data?.standard}
          close={() => setDraftPreview(false)}
        />
      )}
    </div>
  );
}

function EstimatePaymentTerms({
  terms,
  inherited,
  defaults,
  onChange,
}: {
  terms: EstimatePaymentTerm[];
  inherited: boolean;
  defaults?: EstimatePaymentTerm[];
  onChange: (value: EstimatePaymentTerm[]) => void;
}) {
  const confirm = useConfirmation();
  function update(id: string, patch: Partial<EstimatePaymentTerm>) {
    onChange(
      terms.map((term) => (term.id === id ? { ...term, ...patch } : term)),
    );
  }

  return (
    <div className="mt-4 grid gap-3 border-t border-line pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">Edit milestones</h4>
        <Button
          className="btn"
          type="button"
          disabled={terms.length >= 24}
          onClick={() =>
            onChange([
              ...terms,
              { id: uid(), name: '', mode: 'fixed', value: 0 },
            ])
          }
        >
          Add milestone
        </Button>
      </div>
      <p className="text-xs text-muted">
        {inherited
          ? 'Inherited from the approved Studio schedule. You can adjust it for this estimate.'
          : 'Enter the agreed terms. Amounts must add up to the quotation total.'}
      </p>
      {!!defaults?.length && !inherited && (
        <Button
          className="btn justify-self-start"
          type="button"
          onClick={() => {
            const replace = () => onChange(defaults);
            if (terms.length)
              confirm({ ...replacePaymentConfirmation, onConfirm: replace });
            else replace();
          }}
        >
          Use approved studio schedule
        </Button>
      )}
      {terms.map((term, index) => (
        <div
          key={term.id}
          className="grid items-end gap-2 rounded-md border border-line p-3 sm:grid-cols-2"
        >
          <Field label={`Milestone ${index + 1} name`}>
            <Input
              required
              maxLength={300}
              value={term.name}
              onChange={(e) => update(term.id, { name: e.target.value })}
            />
          </Field>
          <Field label="Amount type">
            <select
              value={term.mode}
              onChange={(e) =>
                update(term.id, {
                  mode: e.target.value as EstimatePaymentTerm['mode'],
                  value: 0,
                })
              }
            >
              <option value="fixed">Fixed amount</option>
              <option value="percentage">Percentage of total</option>
              <option value="remaining">Remaining balance</option>
            </select>
          </Field>
          <Field label="Payment trigger">
            <select
              value={term.paymentTrigger ?? ''}
              onChange={(e) =>
                update(term.id, {
                  paymentTrigger: (e.target.value || undefined) as
                    EstimatePaymentTrigger | undefined,
                })
              }
            >
              <option value="">Choose trigger</option>
              {Object.entries(estimatePaymentTriggers).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          {term.mode !== 'remaining' && (
            <Num
              label={
                term.mode === 'percentage' ? 'Percentage (%)' : 'Amount (₹)'
              }
              value={term.value}
              scale={100}
              max={term.mode === 'percentage' ? 100 : 100000000}
              change={(value) => update(term.id, { value: value ?? 0 })}
            />
          )}
          <Button
            className="btn justify-self-start"
            type="button"
            aria-label={`Remove milestone ${index + 1}`}
            onClick={() =>
              onChange(terms.filter((item) => item.id !== term.id))
            }
          >
            Remove
          </Button>
        </div>
      ))}
    </div>
  );
}

function previewSchedule(
  version: QuoteVersion,
): DocumentRecord['paymentSchedule'] {
  const total = toPaise(quoteTotal(version));
  const terms = version.paymentTerms ?? [];
  const shares = terms.map((term) =>
    term.mode === 'percentage' ? total * term.value : 0,
  );
  const amounts = terms.map((term, index) =>
    term.mode === 'fixed' ? term.value : Math.floor(shares[index] / 10000),
  );
  const pennies =
    Math.round(shares.reduce((sum, share) => sum + share, 0) / 10000) -
    shares.reduce((sum, share) => sum + Math.floor(share / 10000), 0);
  shares
    .map((share, index) => ({ index, remainder: share % 10000 }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index)
    .slice(0, pennies)
    .forEach(({ index }) => amounts[index]++);
  const remaining = total - amounts.reduce((sum, amount) => sum + amount, 0);
  return terms.map((term, index) => ({
    id: term.id,
    label: term.name,
    paymentTrigger: term.paymentTrigger,
    amount: (term.mode === 'remaining' ? remaining : amounts[index]) / 100,
    ...(term.mode === 'percentage' && { percentage: term.value / 100 }),
  }));
}

function DraftEstimatePreview({
  client,
  version,
  standard,
  close,
}: {
  client: Client;
  standard?: DocumentRecord['standard'];
  version: QuoteVersion;
  close: () => void;
}) {
  const { data } = useStudio();
  const document: DocumentRecord = {
    id: 'draft',
    number: 'Draft',
    kind: 'Estimate / Quotation',
    templateVersion: 2,
    crewLayout: 1,
    client,
    studio: data.settings,
    date: version.date,
    events: version.events,
    deliverables: version.deliverables,
    total: quoteTotal(version),
    received: 0,
    note: 'Draft preview',
    terms: version.terms,
    standard: standard && {
      ...standard,
      startOnNewPage: true,
      formattedTerms: true,
      quotationLayout: 1,
    },
    paymentSchedule: previewSchedule(version),
    rows: [
      { label: 'Package', value: version.price },
      ...(version.chargeableExtras ?? []),
      {
        label: 'Extras',
        value:
          (toPaise(version.extras) -
            (version.chargeableExtras ?? []).reduce(
              (sum, row) => sum + toPaise(row.value),
              0,
            )) /
          100,
      },
      ...(version.discount > 0
        ? [{ label: 'Discount', value: -version.discount }]
        : []),
    ],
  };
  return (
    <Dialog
      size="wide"
      title="Draft Estimate Preview"
      subtitle="For staff review · This estimate has not been issued."
      onClose={close}
    >
      <DocumentViewport>
        <A4Document document={document} />
      </DocumentViewport>
    </Dialog>
  );
}

export function EstimateDetails() {
  const { notify } = useAccount();
  const { id } = useParams();
  const { data, run, saving, error, clearError, role } = useStudio();
  const navigate = useNavigate();
  const q = data.quotes.find((q) => q.id === id);
  const [selected, setSelected] = useState<number>();
  const [draftPreview, setDraftPreview] = useState(false);
  const defaults = useEstimateDefaults(undefined, q?.format !== 'structured');
  const [confirm, setConfirm] = useState(false);
  const [acceptanceConfirmed, setAcceptanceConfirmed] = useState(false);
  const [advancePayments, setAdvancePayments] = useState<string[]>([]);
  const [advanceException, setAdvanceException] = useState('');
  const lead = data.leads.find((item) => item.estimateId === id);
  const c = data.clients.find((c) => c.id === q?.clientId);
  const v =
    q?.versions.find((v) => v.number === (selected ?? q.accepted)) ??
    q?.versions.at(-1);
  const confirmingBooking =
    q?.accepted !== undefined && q.accepted === v?.number && !q.bookingId;
  const credit = useQuery<{
    payments: {
      id: string;
      client: string;
      number?: string;
      available: number;
    }[];
  }>(confirm && confirmingBooking ? 'billing' : '');
  if (q?.format === 'structured') return <StructuredEstimates />;
  if (!q || !c || !v) return <Missing label="Estimate not found" />;
  const issued = data.documents.find(
    (doc) =>
      doc.kind === 'Estimate / Quotation' &&
      doc.estimateId === q.id &&
      doc.note.startsWith('Version ' + v.number + ' ·'),
  );
  const issuedEvents = issued?.events ?? [];
  const crewEvents = issuedEvents.filter(
    (event) => event.crewRequirements?.length,
  );
  const incomplete = issuedEvents.filter((item) => !nextDay(item.date));
  const paymentSchedule = issued?.paymentSchedule;
  const advanceDue = (paymentSchedule ?? []).reduce(
    (sum, m) =>
      sum +
      (m.paymentTrigger === 'booking' || m.paymentTrigger === 'acceptance'
        ? toPaise(m.amount)
        : 0),
    0,
  );
  const receipts =
    credit.data?.payments.filter(
      (p) => p.client === q.clientId && p.available > 0,
    ) ?? [];
  const selectedCredit = receipts
    .filter((p) => advancePayments.includes(p.id))
    .reduce((sum, p) => sum + p.available, 0);
  async function issue() {
    if (!q || !v) return;
    const result = await run({
      type: 'quote.issue',
      separateBookingConfirmation: true,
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
          (q.accepted === v.number
            ? q.bookingId
              ? 'Booking confirmed'
              : 'Client accepted'
            : issued
              ? 'Issued'
              : 'Draft') +
          ' · Version ' +
          v.number
        }
        actions={
          <>
            <Button
              className="btn"
              onClick={() =>
                issued
                  ? navigate('/documents/' + issued.id)
                  : setDraftPreview(true)
              }
            >
              {issued ? 'View Issued Estimate' : 'Preview Estimate'}
            </Button>
            {!issued && (
              <Button
                className="btn"
                disabled={
                  saving || !defaults.data || defaults.data.missing.length > 0
                }
                onClick={() => void issue()}
              >
                Issue Estimate
              </Button>
            )}
            {q.bookingId ? (
              <Action to={'/bookings/' + q.bookingId} primary>
                Open Booking
              </Action>
            ) : (
              <>
                <Action to={'/estimates/' + q.id + '/edit'}>
                  Create Revision
                </Action>
                {issued && (
                  <Button
                    className="btn primary"
                    onClick={() => {
                      clearError();
                      setAcceptanceConfirmed(false);
                      setAdvancePayments([]);
                      setAdvanceException('');
                      setConfirm(true);
                    }}
                  >
                    {confirmingBooking
                      ? 'Confirm Booking'
                      : 'Record Client Acceptance'}
                  </Button>
                )}
              </>
            )}
          </>
        }
      />
      {!issued && <DefaultsSummary initial={defaults.data} status={defaults} />}
      {draftPreview && (
        <DraftEstimatePreview
          client={c}
          version={v}
          close={() => setDraftPreview(false)}
        />
      )}
      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="stack">
          <Panel title={c.name}>
            {(c.phone || c.couple || c.address) && (
              <p>
                {[c.phone, c.couple, c.address].filter(Boolean).join(' · ')}
              </p>
            )}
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
                  ? ' · ' + crewTotal(version.events) + ' crew slots'
                  : ''}
                {q.accepted === version.number ? ' · Accepted' : ''}
              </Button>
            ))}
          {v.change && <p>{v.change}</p>}
          <Metric title="Total Estimate" value={money(quoteTotal(v))} />
        </Panel>
      </div>
      {confirm && issued && (
        <Dialog
          size="wide"
          title={
            confirmingBooking ? 'Confirm Booking' : 'Record Client Acceptance'
          }
          subtitle={[estimateNumber(data, q), 'Version ' + v.number, c?.name]
            .filter(Boolean)
            .join(' · ')}
          onClose={() => setConfirm(false)}
        >
          <div className="booking-confirm-summary">
            <p className="mb-3 text-sm text-muted">
              {confirmingBooking
                ? 'Confirm this booking using the agreed schedule. You can apply payments already recorded as client credit.'
                : 'Record the client’s acceptance of this issued revision. Booking confirmation and payment collection are separate actions.'}
            </p>
            <div className="booking-confirm-metrics">
              <div>
                <span className="booking-confirm-metric-label">
                  <span className="booking-confirm-inline-icon">
                    <WorkspaceIcon name="wallet" className="h-4 w-4" />
                  </span>
                  Booking amount
                </span>
                <strong>{money(issued.total)}</strong>
              </div>
              <div>
                <span className="booking-confirm-metric-label">
                  <span className="booking-confirm-inline-icon">
                    <WorkspaceIcon name="clients" className="h-4 w-4" />
                  </span>
                  Required crew
                </span>
                <strong>{crewTotal(issuedEvents)} slots</strong>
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
            {paymentSchedule?.length ? (
              <ul className="divide-y divide-line rounded-md border border-line">
                {paymentSchedule.map((milestone) => (
                  <li className="booking-confirm-milestone" key={milestone.id}>
                    <span>
                      {milestone.label}
                      {milestone.paymentTrigger && (
                        <small className="block text-xs text-muted">
                          {estimatePaymentTriggers[milestone.paymentTrigger]}
                        </small>
                      )}
                    </span>
                    <span className="text-right text-muted">
                      {milestone.percentage === undefined
                        ? '—'
                        : `${milestone.percentage}%`}
                    </span>
                    <strong className="text-right tabular-nums">
                      {money(milestone.amount)}
                    </strong>
                  </li>
                ))}
              </ul>
            ) : paymentSchedule ? (
              <p className="text-sm text-muted">
                No payments are due on this revision.
              </p>
            ) : (
              <div className="grid justify-items-start gap-2 rounded-md border border-line p-3 text-sm">
                <p role="alert">
                  This issued revision predates saved payment schedules. Review
                  the agreed terms and issue a new revision for the client to
                  accept.
                </p>
                <Action
                  to={'/estimates/' + q.id + '/edit?reconcile=' + v.number}
                >
                  Reconcile in a new revision
                </Action>
              </div>
            )}
          </section>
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
          {confirmingBooking && (
            <div className="stack my-4 border-t border-line pt-3">
              <strong>
                Expected by confirmation · {money(advanceDue / 100)}
              </strong>
              {credit.loading ? (
                <p role="status">Loading client credit…</p>
              ) : credit.error ? (
                <p role="alert">
                  {credit.error} <Button onClick={credit.reload}>Retry</Button>
                </p>
              ) : (
                receipts.map((p) => (
                  <label className="flex gap-2 text-sm" key={p.id}>
                    <Checkbox
                      checked={advancePayments.includes(p.id)}
                      onChange={(e) =>
                        setAdvancePayments(
                          e.target.checked
                            ? [...advancePayments, p.id]
                            : advancePayments.filter((id) => id !== p.id),
                        )
                      }
                    />
                    Apply {p.number || 'receipt'} · {money(p.available / 100)}
                  </label>
                ))
              )}
              {!credit.loading && !credit.error && !receipts.length && (
                <Action to={'/payments?new=1&client=' + q.clientId}>
                  Record payment
                </Action>
              )}
              {selectedCredit < advanceDue &&
                (role === 'owner' ? (
                  <Field label="Owner exception for advance shortfall">
                    <Textarea
                      rows={2}
                      maxLength={280}
                      value={advanceException}
                      onChange={(e) => setAdvanceException(e.target.value)}
                    />
                  </Field>
                ) : (
                  <p className="text-sm text-muted">
                    An owner must approve any advance shortfall.
                  </p>
                ))}
            </div>
          )}
          {!confirmingBooking && (
            <label className="my-4 flex items-start gap-2 text-sm">
              <Checkbox
                disabled={!paymentSchedule || saving}
                checked={acceptanceConfirmed}
                onChange={(e) => setAcceptanceConfirmed(e.target.checked)}
              />
              I confirmed that the client accepted this issued revision.
            </label>
          )}
          <DialogActions>
            <Button
              className="btn primary"
              disabled={
                (confirmingBooking
                  ? credit.loading ||
                    !!credit.error ||
                    (selectedCredit < advanceDue &&
                      (role !== 'owner' || !advanceException.trim()))
                  : !acceptanceConfirmed) ||
                saving ||
                (confirmingBooking && incomplete.length > 0) ||
                !paymentSchedule
              }
              onClick={async () => {
                const result = await run({
                  type: 'quote.accept',
                  id: q.id,
                  version: v.number,
                  clientAccepted: true,
                  ...(confirmingBooking
                    ? { advancePayments, advanceException }
                    : { recordOnly: true }),
                });
                if (result?.id) {
                  setConfirm(false);
                  notify({
                    kind: 'success',
                    text: confirmingBooking
                      ? 'Booking confirmed.'
                      : 'Client acceptance recorded.',
                  });
                  if (confirmingBooking) navigate('/bookings/' + result.id);
                }
              }}
            >
              <WorkspaceIcon name="check" className="h-4 w-4" />
              {saving
                ? 'Saving…'
                : confirmingBooking
                  ? 'Confirm Booking'
                  : 'Record Client Acceptance'}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}
