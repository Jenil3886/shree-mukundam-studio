import { discardConfirmation, useConfirmation } from '../data/confirmation';
import { sampleRequest } from '../data/samplePackages';
import { DefaultsSummary, type Defaults } from '../components/EstimateStandard';
import { QuotationManagement } from './QuotationManagement';
import type { EstimateRecovery, EstimateSnapshot } from '../data/estimateDraft';
import { useEstimateCheckpoint } from '../data/useEstimateCheckpoint';
import './structured-estimate.css';
import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { Button } from '../components/controls/Fields';
import { Action, Heading, Panel } from '../components/ui';
import StudioWordmark from '../components/StudioWordmark';
import {
  CatalogPicker,
  Choice,
  CommercialSummary,
  MoneyText,
  Num,
  ScopeFields,
  Section,
  SmallButton,
  Text,
  changeRow,
  dropRow,
  dueText,
  reference,
} from '../components/StructuredScope';
import { crewTextRows, crewTotal } from '../data/crew';
import { studioBrand, uid, type Client, type Quote } from '../data/model';
import { useStudio } from '../data/store';
import {
  copyScope,
  costKinds,
  emptyEvent,
  emptyScope,
  defaultMilestones,
  structuredRequest,
  type CatalogEntry,
  type Cost,
  type Estimate,
  type Result,
  type Scope,
  type Totals,
  type Version,
  type VersionRow,
} from '../data/structuredEstimate';

export function useStructuredEnabled() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    void structuredRequest<{ enabled: boolean }>(
      'status',
      undefined,
      abort.signal,
    )
      .then((status) => setEnabled(status.enabled))
      .catch(() => {});
    return () => abort.abort();
  }, []);
  return enabled;
}

function useRead<T>(path?: string, attempt = 0, fromPackage = false) {
  const [result, setResult] = useState<{
    path: string;
    attempt: number;
    data?: T;
    error?: string;
  }>();
  useEffect(() => {
    if (!path) return;
    const abort = new AbortController();
    const read = fromPackage
      ? sampleRequest<T>(path, abort.signal)
      : structuredRequest<T>(path, undefined, abort.signal);
    void read
      .then((data) => {
        if (!abort.signal.aborted) setResult({ path, attempt, data });
      })
      .catch((error: Error) => {
        if (!abort.signal.aborted)
          setResult({ path, attempt, error: error.message });
      });
    return () => abort.abort();
  }, [path, attempt, fromPackage]);
  return result?.path === path && result?.attempt === attempt
    ? result
    : undefined;
}

export function useWriteKey() {
  const previous = useRef<{ digest: string; key: string } | undefined>(
    undefined,
  );
  return (body: object) => {
    const digest = JSON.stringify(body);
    if (previous.current?.digest !== digest)
      previous.current = { digest, key: uid() };
    return { ...body, requestId: previous.current.key };
  };
}

function Outline({ scope }: { scope: Scope }) {
  return (
    <ul className="structured-list">
      {scope.events.map((event) => (
        <li key={event.id}>
          {event.name || 'Unnamed event'} · {event.date || 'Date to be agreed'}
          {event.endDate &&
            event.endDate !== event.date &&
            ' to ' + event.endDate}
          {event.start && ' · ' + event.start + '–' + event.end}
          {event.venue && ' · ' + event.venue}
          {' · '}
          {event.coverage.join(', ')}
          {!!event.crewRequirements.length && (
            <p>{crewTextRows(event.crewRequirements).join(' · ')}</p>
          )}
          {!!event.requirements.length && (
            <ul className="structured-list">
              {event.requirements.map((item) => (
                <li key={item.id}>
                  {item.quantity} × {item.name || 'Unnamed requirement'}
                  {' · '}
                  {item.kind}
                  {item.variant && ' · ' + item.variant}
                  {item.specifications && ' · ' + item.specifications}
                  {' · '}
                  {item.source}
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}

function DeliverableOutline({ scope }: { scope: Scope }) {
  return (
    <ul className="structured-list">
      {scope.deliverables.map((item) => (
        <li key={item.id}>
          {item.quantity} {item.unit} · {item.name || 'Unnamed deliverable'}
          {' · '}
          {item.coverageMode === 'selected'
            ? scope.events
                .filter((e) => item.eventIds?.includes(e.id))
                .map((e) => e.name)
                .join(', ')
            : item.coverageMode === 'combined'
              ? 'Combined coverage'
              : item.coverageMode === 'all'
                ? 'All booked functions'
                : scope.events.find((e) => e.id === item.eventId)?.name}
          <div>
            {[item.description, item.editingStyle, item.aspectRatio]
              .filter(Boolean)
              .join(' · ')}
          </div>
          {Object.entries(item.specifications).map(
            ([key, value]) => ' · ' + key + ' ' + value,
          )}
          {item.deliveryMethod && ' · ' + item.deliveryMethod}
          {scope.showDeliveryTimelines && item.deadline && (
            <div>
              {dueText(item.deadline, scope.events, scope.deliverables)}
            </div>
          )}
          {item.dependencies && (
            <div>Client dependencies · {item.dependencies}</div>
          )}
          {item.notes && <div>{item.notes}</div>}
          {item.galleryAccessDays !== undefined && (
            <div>
              Gallery access · {item.galleryAccessDays} days after delivery
            </div>
          )}
          {item.retentionDays !== undefined && (
            <div>
              Studio retention · {item.retentionDays} days after delivery
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function PolicyOutline({ scope }: { scope: Scope }) {
  return (
    <ol className="list-decimal pl-5">
      {scope.clauses.map((item) => (
        <li className="mb-2 whitespace-pre-wrap" key={item.id}>
          <strong>{item.topic}</strong>
          <div>{item.text}</div>
        </li>
      ))}
    </ol>
  );
}

const DraftScopeFields = memo(ScopeFields);

const DraftSummary = memo(function DraftSummary({
  scope,
  totals,
}: {
  scope: Scope;
  totals?: Totals;
}) {
  return (
    <>
      <p>
        {scope.events.length} events · {crewTotal(scope.events)} crew slots
        across events ·{' '}
        {scope.events.reduce(
          (count, event) => count + event.requirements.length,
          0,
        )}{' '}
        requirements · {scope.deliverables.length} deliverables
      </p>
      <CommercialSummary scope={scope} totals={totals} />
      <Section title="Coverage and deliverable summary">
        <Outline scope={scope} />
        <DeliverableOutline scope={scope} />
      </Section>
      {!scope.milestones.length && (
        <p className="text-muted">Payment schedule to be agreed.</p>
      )}
    </>
  );
});

function EstimateForm({
  saved,
  sample,
  expectedRevision,
  draftKey,
  resetDraft,
  recovery,
  defaults,
  catalog,
}: {
  saved?: Version;
  sample?: { estimate: Estimate; source: { id: string; version: number } };
  expectedRevision?: number;
  draftKey: string;
  resetDraft: (reload?: boolean) => void;
  recovery?: EstimateRecovery;
  defaults: Defaults;
  catalog: CatalogEntry[];
}) {
  const confirm = useConfirmation();
  const { data, role, refresh, estimateDrafts, draftOwner, verified } =
    useStudio();
  const [local] = useState(() => estimateDrafts.get(draftKey));
  const [recovered] = useState(() =>
    local &&
    (!recovery || local.unsent || local.checkpointBase === recovery.revision)
      ? local
      : recovery?.snapshot,
  );
  const diverged = !!(
    recovery &&
    local?.unsent &&
    local.checkpointBase !== recovery.revision
  );
  const { persist, online, phase } = useEstimateCheckpoint(
    draftOwner,
    draftKey,
    recovery,
    diverged,
  );
  const baseToken = useRef(
    diverged ? (local?.checkpointBase ?? null) : (recovery?.revision ?? null),
  );
  const [checkpointAttempt, retryCheckpoint] = useState(0);
  const [headRevision] = useState(
    () => recovered?.expectedRevision ?? expectedRevision ?? 0,
  );
  const [params] = useSearchParams();
  const lead = data.leads.find((item) => item.id === params.get('lead'));
  const clientId =
    saved?.client.id ?? lead?.clientId ?? params.get('client') ?? '';
  const [useClient, setUseClient] = useState(recovered?.clientId ?? clientId);
  const [clientSearch, setClientSearch] = useState('');
  const [client, setClient] = useState<Omit<Client, 'id'>>(() => {
    if (recovered) return recovered.client;
    const item =
      saved?.client ?? data.clients.find((entry) => entry.id === clientId);
    return {
      name: item?.name ?? '',
      phone: item?.phone ?? '',
      couple: item?.couple ?? '',
      address: item?.address ?? '',
    };
  });
  const [estimate, setEstimate] = useState<Estimate>(
    () =>
      recovered?.estimate ??
      sample?.estimate ??
      (saved
        ? { ...saved.estimate, change: '' }
        : {
            ...emptyScope(),
            milestones: defaultMilestones(defaults.approvedPaymentTerms),

            title: lead?.shoot?.category ?? '',
            change: '',
            events: [
              {
                ...emptyEvent(),
                name: lead?.shoot?.category ?? '',
                date: lead?.shoot?.date || emptyEvent().date,
                venue: lead?.shoot?.city ?? '',
              },
            ],
          }),
  );
  const [selectedPackage, setSelectedPackage] = useState<CatalogEntry>();
  const [totals, setTotals] = useState<Totals | undefined>(
    recovered ? undefined : saved?.totals,
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const write = useRef(local?.request);
  const inFlight = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [initial] = useState(() => ({ client, useClient, estimate }));
  const matchingClients = useMemo(() => {
    const query = clientSearch.trim().toLowerCase();
    return data.clients.filter(
      (entry) =>
        entry.id === useClient ||
        !query ||
        [entry.name, entry.phone, entry.couple].some((value) =>
          value?.toLowerCase().includes(query),
        ),
    );
  }, [clientSearch, data.clients, useClient]);
  const changed =
    client !== initial.client ||
    estimate !== initial.estimate ||
    useClient !== initial.useClient;
  const dirty = !!recovered || changed;
  const sourceVersion = recovered?.sourceVersion ?? saved?.version;
  const draft = useMemo<EstimateSnapshot>(
    () => ({
      client,
      clientId: useClient,
      estimate,
      expectedRevision: headRevision,
      sourceVersion,
    }),
    [client, useClient, estimate, headRevision, sourceVersion],
  );
  const [acknowledged, acknowledge] = useState(() =>
    recovered && !local?.unsent ? draft : undefined,
  );
  const unsent = dirty && acknowledged !== draft;
  useEffect(() => {
    if (!dirty) return;
    estimateDrafts.delete(draftKey);
    estimateDrafts.set(draftKey, {
      ...draft,
      checkpointBase: baseToken.current,
      unsent,
      submitId: changed ? undefined : recovered?.submitId,
      request: write.current,
    });
    if (estimateDrafts.size > 12) {
      const acknowledgedDraft = Array.from(estimateDrafts).find(
        ([key, entry]) => key !== draftKey && !entry.unsent,
      );
      if (acknowledgedDraft) estimateDrafts.delete(acknowledgedDraft[0]);
    }
  }, [dirty, draft, draftKey, estimateDrafts, unsent, changed, recovered]);

  useEffect(() => {
    if (!unsent || !verified || !online || busy || !recovery || diverged)
      return;
    const timer = window.setTimeout(() => {
      void persist(draft)
        .then((token) => {
          baseToken.current = token;
          const current = estimateDrafts.get(draftKey);
          if (
            current?.estimate === draft.estimate &&
            current.client === draft.client
          )
            estimateDrafts.set(draftKey, {
              ...current,
              checkpointBase: token,
              unsent: false,
            });
          if (mounted.current) acknowledge(draft);
        })
        .catch(() => {
          // The controller reports the failure and retains the proposed token.
        });
    }, 550);
    return () => window.clearTimeout(timer);
  }, [
    draft,
    draftKey,
    estimateDrafts,
    unsent,
    online,
    verified,
    busy,
    recovery,
    diverged,
    persist,
    checkpointAttempt,
  ]);

  useEffect(() => {
    if (!unsent) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsent]);

  const navigate = useNavigate();
  const previewScope = useDeferredValue(estimate);
  const patch = useCallback((fields: Partial<Estimate>) => {
    setEstimate((current) => ({ ...current, ...fields }));
    setTotals(undefined);
    setError('');
  }, []);
  async function submit(save: boolean) {
    if (inFlight.current) return;
    inFlight.current = true;
    setError('');
    setBusy(true);
    try {
      if (save) {
        const body = {
          id: saved?.quoteId,
          revision: headRevision,
          basedOn: sourceVersion,
          sourcePackage: sample?.source,
          clientId: useClient || undefined,
          leadId: saved ? undefined : lead?.id,
          client,
          estimate,
        };
        const digest = JSON.stringify(body);
        if (write.current?.digest !== digest)
          write.current = {
            digest,
            key: (!changed && recovered?.submitId) || uid(),
          };
        const requestId = write.current.key;
        const revision = await persist({ ...draft, submitId: requestId });
        baseToken.current = revision;
        if (mounted.current) acknowledge(draft);
        const submitted = {
          ...draft,
          checkpointBase: revision,
          unsent: !revision,
          submitId: requestId,
          request: write.current,
        };
        estimateDrafts.set(draftKey, submitted);
        const result = await structuredRequest<Result>('versions', {
          ...body,
          requestId,
          ...(recovery &&
            revision &&
            draftOwner && {
              draft: { owner: draftOwner, scope: draftKey, revision },
            }),
        });
        if (estimateDrafts.get(draftKey)?.request?.key === requestId)
          estimateDrafts.delete(draftKey);
        refresh();
        if (!mounted.current) return;
        navigate(
          '/estimates/structured/' + result.id + '?version=' + result.version,
        );
      } else {
        const {
          events,
          deliverables,
          basePaise,
          lines,
          discount,
          tax,
          milestones,
          clauses,
        } = estimate;
        setTotals(
          await structuredRequest<Totals>('calculate', {
            events,
            deliverables,
            basePaise,
            lines,
            discount,
            tax,
            milestones,
            clauses,
          }),
        );
      }
    } catch (error) {
      setError(
        error instanceof TypeError
          ? 'Connection lost. Your draft is still here. Retry the same action when online.'
          : (error as Error).message,
      );
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  async function discard() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      await persist(null);
      estimateDrafts.delete(draftKey);
      resetDraft(true);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  const draftStatus =
    !online || !verified
      ? 'Offline. Unsent changes are kept in this tab. Leave it open to sync.'
      : phase === 'conflict'
        ? 'The saved draft changed in another tab. Your edits are still here.'
        : phase === 'failed'
          ? 'Draft save failed. Your edits are still here.'
          : phase === 'saving'
            ? 'Saving draft…'
            : unsent
              ? 'Unsaved changes'
              : 'Draft saved to Studio';
  const template =
    selectedPackage?.value.kind === 'package'
      ? selectedPackage.value
      : undefined;
  return (
    <>
      <Heading
        title={
          saved ? 'Revise Structured Estimate' : 'Create Structured Estimate'
        }
        eyebrow={saved?.number || 'Estimate authoring'}
        actions={
          <Action
            to={saved ? '/estimates/structured/' + saved.quoteId : '/estimates'}
          >
            Cancel
          </Action>
        }
      />
      {(dirty || (recovery && !recovery.completed)) && (
        <div className="structured-draft-note">
          <p role="status">
            {recovered ? 'Draft recovered. ' : ''}
            {recovery
              ? dirty
                ? draftStatus
                : 'Draft autosave is ready.'
              : 'Edits are kept while this Studio workspace is open.'}
          </p>
          {sourceVersion && sourceVersion !== saved?.version && (
            <p>Draft based on revision {sourceVersion}.</p>
          )}
          {phase === 'failed' && online && (
            <Button
              type="button"
              className="btn"
              onClick={() => retryCheckpoint((n) => n + 1)}
            >
              Retry draft save
            </Button>
          )}
          {phase === 'conflict' ? (
            <Button
              type="button"
              className="btn"
              onClick={() =>
                confirm({
                  ...discardConfirmation,
                  title: 'Load the saved draft?',
                  description:
                    'This replaces unsaved edits in this tab with the saved draft.',
                  confirmLabel: 'Load saved draft',
                  onConfirm: () => {
                    estimateDrafts.delete(draftKey);
                    resetDraft(true);
                  },
                })
              }
            >
              Load saved draft
            </Button>
          ) : (
            dirty && (
              <Button
                type="button"
                className="btn"
                disabled={busy || (!!recovery && !online)}
                onClick={() => void discard()}
              >
                Discard draft
              </Button>
            )
          )}
        </div>
      )}
      {!dirty && recovery?.completed && (
        <p className="structured-draft-note" role="status">
          The last draft was saved as an estimate.
          <Action
            to={
              '/estimates/structured/' +
              recovery.completed.id +
              '?version=' +
              recovery.completed.version
            }
          >
            View saved estimate
          </Action>
        </p>
      )}
      <nav
        className="structured-quick-nav estimate-view-navigation"
        aria-label="Estimate sections"
      >
        <a className="btn" href="#structured-client">
          Client
        </a>
        <a className="btn" href="#structured-coverage">
          Events
        </a>
        <a className="btn" href="#structured-outputs">
          Deliverables
        </a>
        <a className="btn" href="#structured-pricing">
          Pricing
        </a>
        <a className="btn" href="#structured-review">
          Review
        </a>
      </nav>
      <form
        aria-busy={busy}
        className="structured-layout structured-editor"
        onInvalidCapture={(event) => {
          let details = (event.target as HTMLElement).closest('details');
          while (details) {
            details.open = true;
            details = details.parentElement?.closest('details') ?? null;
          }
        }}
        onSubmit={(event) => {
          event.preventDefault();
          void submit(true);
        }}
      >
        <fieldset disabled={busy} className="stack min-w-0">
          <div id="structured-client">
            <Section title="Client information" expanded>
              {!saved && !lead && data.clients.length > 50 && (
                <Text
                  label="Find a client"
                  value={clientSearch}
                  change={setClientSearch}
                />
              )}
              {!saved && !lead && (
                <Choice
                  label="Existing client"
                  value={useClient}
                  choices={[
                    ['', 'New client'],
                    ...matchingClients.map(
                      (item) => [item.id, item.name] as const,
                    ),
                  ]}
                  change={(id) => {
                    setUseClient(id);
                    const found = data.clients.find((item) => item.id === id);
                    setClient({
                      name: found?.name ?? '',
                      phone: found?.phone ?? '',
                      couple: found?.couple ?? '',
                      address: found?.address ?? '',
                    });
                  }}
                />
              )}
              <div className="structured-grid">
                <Text
                  label="Estimate title"
                  value={estimate.title}
                  change={(title) => patch({ title })}
                  required
                />
                <Text
                  label="Client name"
                  value={client.name}
                  change={(name) => setClient({ ...client, name })}
                  required
                />
                <Text
                  label="Client phone"
                  value={client.phone}
                  change={(phone) => setClient({ ...client, phone })}
                />
                <Text
                  label="Couple or organization"
                  value={client.couple}
                  change={(couple) => setClient({ ...client, couple })}
                />
              </div>
              <Text
                label="Billing address"
                value={client.address}
                change={(address) => setClient({ ...client, address })}
              />
            </Section>
          </div>
          <Section title="Package selection">
            <CatalogPicker
              label="Preview package defaults"
              catalog={catalog}
              kind="package"
              choose={setSelectedPackage}
            />
            {estimate.package && (
              <p>
                Package revision {estimate.package.revision} applied. Draft
                fields are editable.
              </p>
            )}
            {template && selectedPackage && (
              <div className="structured-row">
                <p>
                  <strong>{template.name}</strong> · Revision{' '}
                  {selectedPackage.revision}
                </p>
                <p>
                  Applying this package replaces the draft events, deliverables,
                  pricing, payment schedule and policy clauses.
                </p>
                <Outline scope={template.scope} />
                <DeliverableOutline scope={template.scope} />
                <CommercialSummary scope={template.scope} />
                <PolicyOutline scope={template.scope} />
                <div className="structured-actions">
                  <SmallButton
                    action={() => {
                      const next = copyScope(template.scope);
                      patch({
                        ...next,
                        lines: [
                          ...next.lines,
                          ...estimate.lines.filter(
                            (l) =>
                              l.state === 'optional' &&
                              !l.eventId &&
                              !l.requirementId &&
                              !template.scope.lines.some(
                                (t) =>
                                  t.master?.id === l.master?.id &&
                                  t.variantId === l.variantId,
                              ),
                          ),
                        ],
                        package: reference(selectedPackage),
                      });
                      setSelectedPackage(undefined);
                    }}
                  >
                    Apply package defaults
                  </SmallButton>
                  <SmallButton action={() => setSelectedPackage(undefined)}>
                    Keep current draft
                  </SmallButton>
                </div>
              </div>
            )}
          </Section>
          <DefaultsSummary initial={defaults} />
          <DraftScopeFields
            authoring
            scope={estimate}
            approvedPaymentTerms={defaults.approvedPaymentTerms}
            set={patch}
            catalog={catalog}
            owner={role === 'owner'}
          />
          {saved && (
            <Text
              label="What changed in this revision?"
              value={estimate.change}
              required
              multiline
              change={(change) => patch({ change })}
            />
          )}
        </fieldset>
        <aside className="structured-review" id="structured-review">
          <Panel title="Review estimate">
            <div className="stack">
              <DraftSummary
                scope={previewScope}
                totals={previewScope === estimate ? totals : undefined}
              />
              {!totals && (
                <p className="text-muted">
                  Calculate to review draft totals and validation.
                </p>
              )}
              {error && (
                <p className="text-danger" role="alert">
                  {error}
                </p>
              )}
            </div>
          </Panel>
        </aside>
        <div className="structured-actions structured-editor-footer">
          <Button
            type="button"
            className="btn"
            disabled={busy}
            onClick={(event) => {
              if (event.currentTarget.form?.reportValidity())
                void submit(false);
            }}
          >
            Calculate estimate
          </Button>
          <Button type="submit" className="btn primary" disabled={busy}>
            {busy
              ? 'Working…'
              : saved
                ? 'Save structured revision'
                : 'Save structured estimate'}
          </Button>
        </div>
      </form>
    </>
  );
}

function CostPlan({
  version,
  editable,
}: {
  version: Version;
  editable: boolean;
}) {
  const { role } = useStudio();
  const path = 'costs/' + version.quoteId + '/' + version.version;
  const initial = useRead<{ revision: number; rows: Cost[] }>(
    role === 'owner' ? path : undefined,
  );
  const [draft, setDraft] = useState<{ revision: number; rows: Cost[] }>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const withKey = useWriteKey();
  const current = draft ?? initial?.data;
  if (role !== 'owner') return null;
  if (!current)
    return (
      <p role={initial?.error ? 'alert' : 'status'}>
        {initial?.error ?? 'Loading internal cost plan…'}
      </p>
    );
  const known = current.rows.reduce(
    (sum, item) => sum + (item.amountPaise ?? 0),
    0,
  );
  const unknown = current.rows.filter(
    (item) => item.amountPaise === null,
  ).length;
  const revenue = version.totals.totalPaise - version.totals.taxPaise;
  const gross = revenue - known;
  function change(rows: Cost[]) {
    setDraft({ ...current!, rows });
    setMessage('');
  }
  async function save() {
    setBusy(true);
    try {
      const result = await structuredRequest<Result>(path, withKey(current!));
      setDraft({ ...current!, revision: result.version });
      setMessage('Internal cost plan saved.');
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Section title="Internal costing">
      <p>
        Estimated revenue <MoneyText paise={revenue} /> · Known costs{' '}
        <MoneyText paise={known} /> · {unknown} unknown cost rows
      </p>
      <p>
        {!current.rows.length || unknown > 0
          ? 'Partial gross profit'
          : 'Estimated gross profit'}{' '}
        <MoneyText paise={gross} />
        {revenue > 0 &&
          ' · ' + ((gross / revenue) * 100).toFixed(2) + '% margin'}
      </p>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <fieldset className="stack min-w-0" disabled={busy || !editable}>
          {current.rows.map((item, index) => (
            <fieldset className="structured-row" key={item.id}>
              <legend>Cost {index + 1}</legend>
              <div className="structured-grid">
                <Text
                  label="Cost name"
                  value={item.name}
                  required
                  change={(name) =>
                    change(changeRow(current.rows, item.id, { name }))
                  }
                />
                <Choice
                  label="Cost category"
                  value={item.category}
                  choices={costKinds}
                  change={(category) =>
                    change(changeRow(current.rows, item.id, { category }))
                  }
                />
                <Num
                  label="Estimated cost (₹)"
                  value={item.amountPaise ?? undefined}
                  scale={100}
                  optional
                  change={(value) =>
                    change(
                      changeRow(current.rows, item.id, {
                        amountPaise: value ?? null,
                      }),
                    )
                  }
                />
              </div>
              <SmallButton
                action={() => change(dropRow(current.rows, item.id))}
              >
                Remove cost
              </SmallButton>
            </fieldset>
          ))}
          <div className="structured-actions">
            <SmallButton
              action={() =>
                change([
                  ...current.rows,
                  {
                    id: uid(),
                    name: '',
                    category: 'Photographers',
                    amountPaise: null,
                  },
                ])
              }
            >
              Add internal cost
            </SmallButton>
            <Button className="btn primary">Save internal costs</Button>
          </div>
        </fieldset>
      </form>
      {message && <p role="status">{message}</p>}
    </Section>
  );
}

function StaffPreview({
  saved,
  quote,
  history,
  editable,
  currentVersion,
}: {
  saved: Version;
  quote?: Quote;
  history: VersionRow[];
  editable: boolean;
  currentVersion?: number;
}) {
  const [params, setParams] = useSearchParams();
  const [accepted, setAccepted] = useState(false);
  const scope = saved.estimate;
  return (
    <>
      <Heading
        title={scope.title}
        eyebrow={
          (quote?.number || saved.number || 'Draft estimate') +
          ' · V' +
          saved.version
        }
        actions={
          <div className="structured-actions">
            <Action to="/estimates">All estimates</Action>
            {editable && !accepted && (
              <Action
                to={
                  '/estimates/structured/' +
                  saved.quoteId +
                  '?edit=1&source=' +
                  saved.version
                }
                primary
              >
                Create structured revision
              </Action>
            )}
          </div>
        }
      />
      <Panel title="Version history">
        <Choice
          label="View saved version"
          value={String(saved.version)}
          choices={history.map(
            (item) =>
              [
                String(item.version),
                'V' + item.version + ' · ' + item.savedAt.slice(0, 10),
              ] as const,
          )}
          change={(version) => {
            const next = new URLSearchParams(params);
            next.set('version', version);
            setParams(next);
          }}
        />
        {scope.change && <p>{scope.change}</p>}
      </Panel>
      <Panel title="Staff quotation preview">
        <div className="stack">
          <div className="max-w-48">
            <StudioWordmark />
          </div>
          <p className="text-muted">
            Staff review · See quotation activity for issue and acceptance
            status.
          </p>
          <div>
            <strong>Prepared for {saved.client.name}</strong>
            <p>
              {[saved.client.couple, saved.client.phone, saved.client.address]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
          <h3>Events, crew and equipment</h3>
          <Outline scope={scope} />
          <h3>Deliverables</h3>
          <DeliverableOutline scope={scope} />
          <h3>Pricing and payment schedule</h3>
          <CommercialSummary scope={scope} totals={saved.totals} />
          {scope.tax.treatment === 'pending' && scope.tax.note && (
            <p>Tax review · {scope.tax.note}</p>
          )}
          {!scope.milestones.length && <p>Payment schedule to be agreed.</p>}
          {!!scope.clauses.length && (
            <>
              <h3>Terms and conditions</h3>
              <PolicyOutline scope={scope} />
            </>
          )}
          <p>
            {studioBrand.name} ·{' '}
            <a href={'mailto:' + studioBrand.email}>{studioBrand.email}</a>
          </p>
        </div>
      </Panel>
      <QuotationManagement
        key={saved.version}
        saved={saved}
        currentVersion={currentVersion}
        onAccepted={setAccepted}
      />
      <CostPlan key={saved.version} version={saved} editable={editable} />
    </>
  );
}

export function StructuredEstimates() {
  const { id } = useParams();
  const { data, draftOwner } = useStudio();
  const [params] = useSearchParams();
  const [attempt, retry] = useState(0);
  const [reset, resetDraft] = useState(0);
  const { pathname } = useLocation();
  const edit = !id || params.get('edit') === '1' || pathname.endsWith('/edit');
  const selected = (edit ? params.get('source') : params.get('version')) ?? '';
  const leadId = data.leads.find((lead) => lead.id === params.get('lead'))?.id;
  const clientId = data.clients.find(
    (client) => client.id === params.get('client'),
  )?.id;
  const packageId = !id ? params.get('package') : null;
  const packageVersion = Number(params.get('packageVersion'));
  const sample = useRead<{ estimate: Estimate }>(
    packageId
      ? '/' + encodeURIComponent(packageId) + '/' + packageVersion + '/source'
      : undefined,
    attempt,
    true,
  );
  const draftKey = id
    ? 'quote:' + id
    : 'new:' +
      (leadId ?? '_') +
      ':' +
      (clientId ?? '_') +
      (packageId ? ':' + packageId + '.' + packageVersion : '');
  const catalogQuery = new URLSearchParams({
    authoring: '1',
    ...(draftOwner && { draftOwner, draftScope: draftKey }),
  });
  const catalogue = useRead<{
    items: CatalogEntry[];
    defaults: Defaults;
    enabled: boolean;
    recovery?: EstimateRecovery;
  }>(edit ? 'catalog?' + catalogQuery : undefined, attempt);
  const log = useRead<{
    items: VersionRow[];
    record: Version;
    enabled: boolean;
  }>(
    id
      ? 'versions/' +
          id +
          '?include=version&' +
          new URLSearchParams({ selected })
      : undefined,
    attempt,
  );
  const history = log?.data?.items ?? [];
  const current = history[0]?.version;
  const saved = log?.data?.record;
  const quote = data.quotes.find((item) => item.id === id);
  const problem = catalogue?.error || log?.error || sample?.error;
  if (problem)
    return (
      <Panel title="Structured estimate">
        <p role="alert">{problem}</p>
        <Button className="btn" onClick={() => retry((n) => n + 1)}>
          Retry loading
        </Button>
        <Action to="/estimates">All estimates</Action>
      </Panel>
    );
  if (edit && catalogue?.data && !catalogue.data.enabled)
    return (
      <Panel title="Structured authoring unavailable">
        <Action to="/estimates">All estimates</Action>
      </Panel>
    );
  if (edit && catalogue?.data && (!id || saved) && (!packageId || sample?.data))
    return (
      <EstimateForm
        key={draftKey + ':' + reset}
        draftKey={draftKey}
        resetDraft={(reload) => {
          if (reload) retry((n) => n + 1);
          resetDraft((n) => n + 1);
        }}
        defaults={catalogue.data.defaults}
        recovery={catalogue.data.recovery}
        saved={saved}
        sample={
          packageId && sample?.data
            ? {
                ...sample.data,
                source: { id: packageId, version: packageVersion },
              }
            : undefined
        }
        expectedRevision={current}
        catalog={catalogue.data.items}
      />
    );
  if (!edit && saved)
    return (
      <div className="stack">
        {saved.sourcePackage && (
          <p className="text-muted">
            Source package{' '}
            <Link
              to={
                '/estimates/packages?id=' +
                saved.sourcePackage.id +
                '&version=' +
                saved.sourcePackage.version
              }
            >
              version {saved.sourcePackage.version}
            </Link>
          </p>
        )}
        <StaffPreview
          saved={saved}
          quote={quote}
          history={history}
          currentVersion={current}
          editable={!!log?.data?.enabled}
        />
      </div>
    );
  return <p role="status">Loading structured estimate…</p>;
}
