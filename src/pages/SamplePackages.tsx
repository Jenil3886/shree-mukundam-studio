import PackageTransfer from '../components/PackageTransfer';
import { privateStorage } from '../data/privateSession';
import { discardConfirmation, useConfirmation } from '../data/confirmation';
import { useAccount } from '../data/account';
import { EstimateNavigation } from '../components/EstimateNavigation';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
  type KeyboardEvent,
} from 'react';
import {
  Link,
  useBlocker,
  useLocation,
  useSearchParams,
} from 'react-router-dom';
import { PhotoPicker } from '../components/ProposalFields';
import PackageDeliverables, {
  timeline,
} from '../components/PackageDeliverables';
import {
  PackageReadiness,
  PackageServiceReview,
  type ReadinessBlocker,
  type ReviewSave,
} from '../components/PackageReadiness';
import { QuotationConfiguration } from './QuotationManagement';
import { EstimateDefaults } from './EstimateDefaults';
import { QuotationSetup, type SetupSection } from './QuotationSetup';
import ConfirmationDialog from '../components/ConfirmationDialog';
import WorkspaceIcon, {
  type WorkspaceIconName,
} from '../components/WorkspaceIcon';
import { Popup } from '../components/controls/Popup';
import { Button, Input } from '../components/controls/Fields';
import {
  Choice,
  EventsFields,
  MoneyText,
  Num,
  Paise,
  ScopeFields,
  QuotationDelivery,
  Section,
  Text,
} from '../components/StructuredScope';
import {
  Action,
  Dialog,
  DialogActions,
  Heading,
  Panel,
} from '../components/ui';
import type { Defaults } from '../components/EstimateStandard';
import { uid } from '../data/model';

import {
  emptyEvent,
  emptyScope,
  structuredRequest,
  type CatalogEntry,
  type Scope,
} from '../data/structuredEstimate';
import {
  categoryPdf,
  previewPackageDraft,
  samplePdf,
  sampleRequest,
  sampleWrite,
  type PackageCategory,
  type PackageData,
  type PackageDetails,
  type PackageLibrary,
} from '../data/samplePackages';
import './structured-estimate.css';
import './sample-packages.css';

function PackageActions({
  link,
  name,
  message,
  quotation,
  feedback,
}: {
  link: string;
  name: string;
  message?: string;
  quotation?: { tools: ReactNode; withdraw?: () => void };
  feedback: (text: string) => void;
}) {
  const [text, setText] = useState(
    () =>
      message ||
      'Hello, here is the Shree Capture photography quotation for {name}.\n{link}',
  );
  const resolved = text.replaceAll('{name}', name).replaceAll('{link}', link);
  const shareText = [
    resolved,
    !resolved.includes(name) && name,
    !resolved.includes(link) && link,
  ]
    .filter(Boolean)
    .join('\n');
  return (
    <>
      <Button
        type="button"
        className={quotation ? 'btn primary' : 'btn'}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(link);
            feedback('Link copied.');
          } catch {
            feedback('Copy the address from Open share link.');
          }
        }}
      >
        {quotation ? 'Copy Link' : 'Copy Share Link'}
      </Button>
      <a
        className="btn"
        href={'https://wa.me/?text=' + encodeURIComponent(shareText)}
        target="_blank"
        rel="noreferrer"
      >
        Share on WhatsApp
      </a>
      {quotation?.tools}
      <details className="package-message-editor">
        <summary>
          {quotation ? 'Link options' : 'Edit WhatsApp message'}
        </summary>
        <div className="stack">
          <div className="flex flex-wrap gap-2">
            <a className="btn" href={link} target="_blank" rel="noreferrer">
              Open share link
            </a>
            {quotation?.withdraw && (
              <Button className="btn text-danger" onClick={quotation.withdraw}>
                Withdraw link
              </Button>
            )}
          </div>

          <Text
            label="WhatsApp message"
            value={text}
            change={setText}
            multiline
          />
        </div>
      </details>
    </>
  );
}

function usePackageRead<T>(path: string | undefined, attempt: number | string) {
  const [result, setResult] = useState<{
    path: string;
    attempt: number | string;
    data?: T;
    error?: string;
  }>();
  useEffect(() => {
    if (path === undefined) return;
    const abort = new AbortController();
    void sampleRequest<T>(path, abort.signal).then(
      (data) => {
        if (!abort.signal.aborted) setResult({ path, attempt, data });
      },
      (error: Error) => {
        if (!abort.signal.aborted)
          setResult({ path, attempt, error: error.message });
      },
    );
    return () => abort.abort();
  }, [path, attempt]);
  if (result?.path === path && result?.attempt === attempt) return result;
  return path?.startsWith('?') && result?.data
    ? { ...result, error: undefined }
    : undefined;
}

function usePackageWrite() {
  const request = useRef<{ digest: string; requestId: string } | undefined>(
    undefined,
  );
  const active = useRef(false);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  async function write(
    path: string,
    body: object,
    done: (id: string) => void,
    inConfirmation = false,
  ) {
    if (active.current) return;
    active.current = true;
    setBusy(true);
    setStatus('');
    const digest = JSON.stringify([path, body]);
    if (request.current?.digest !== digest)
      request.current = { digest, requestId: uid() };
    try {
      const result = await sampleWrite<{ id: string }>(path, {
        ...body,
        requestId: request.current.requestId,
      });
      request.current = undefined;
      done(result.id);
    } catch (error) {
      if (inConfirmation) throw error;
      setStatus((error as Error).message);
    } finally {
      active.current = false;
      setBusy(false);
    }
  }
  return { busy, status, setStatus, write };
}

function CategoryEditor({
  library,
  done,
}: {
  library: PackageLibrary;
  done: () => void;
}) {
  const [identity, setIdentity] = useState<PackageCategory>();
  const [name, setName] = useState('');
  const [order, setOrder] = useState(0);
  const { busy, status, write } = usePackageWrite();
  function select(id: string) {
    const entry = library.categories.find((group) => group.id === id);
    setIdentity(entry);
    setName(entry?.name ?? '');
    setOrder(entry?.order ?? 0);
  }
  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        void write('/categories', { id: identity?.id, name, order }, () => {
          select('');
          done();
        });
      }}
    >
      <Choice
        label="Category to edit"
        value={identity?.id ?? ''}
        choices={[
          ['', 'New category'],
          ...library.categories.map((group) => [group.id, group.name] as const),
        ]}
        change={select}
      />
      {!identity && (
        <Choice
          label="Suggested category"
          value={library.suggestedCategories.includes(name) ? name : ''}
          choices={[
            ['', 'Choose or type a name'],
            ...library.suggestedCategories
              .filter(
                (item) =>
                  !library.categories.some((group) => group.name === item),
              )
              .map((item) => [item, item] as const),
          ]}
          change={setName}
        />
      )}
      <div className="structured-grid">
        <Text label="Category name" required value={name} change={setName} />
        <Num
          label="Display order"
          value={order}
          change={(value) => setOrder(value ?? 0)}
        />
      </div>
      {status && <p role="alert">{status}</p>}
      <div>
        <Button className="btn" type="submit" disabled={busy}>
          Save category
        </Button>
      </div>
    </form>
  );
}

const editorSections = [
  ['details', 'Package Details & Photography Team'],
  ['deliverables', 'Deliverables'],
  ['pricing', 'Pricing & Terms'],
] as const;
type EditorSection = (typeof editorSections)[number][0];

function DraftQuotationPreview({
  id,
  data,
  close,
}: {
  id?: string;
  data: PackageData;
  close: () => void;
}) {
  const [result, setResult] = useState<{ url?: string; error?: string }>();
  useEffect(() => {
    const abort = new AbortController();
    let url: string | undefined;
    void previewPackageDraft({ id, data }, abort.signal)
      .then((blob) => {
        if (abort.signal.aborted) return;
        url = URL.createObjectURL(blob);
        setResult({ url });
      })
      .catch((error: Error) => {
        if (!abort.signal.aborted) setResult({ error: error.message });
      });
    return () => {
      abort.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [data, id]);
  return (
    <Dialog
      title="Preview Quotation"
      subtitle="Preview of your unsaved package"
      size="wide"
      onClose={close}
    >
      {result?.url ? (
        <>
          <iframe
            className="sample-preview"
            title="Current package quotation"
            src={result.url}
          />
          <DialogActions>
            <a
              className="btn"
              href={result.url}
              target="_blank"
              rel="noreferrer"
            >
              Open PDF
            </a>
            <a
              className="btn primary"
              href={result.url}
              download={data.name + '.pdf'}
            >
              Download PDF
            </a>
          </DialogActions>
        </>
      ) : result?.error ? (
        <p role="alert" className="text-danger">
          {result.error}
        </p>
      ) : (
        <p role="status">Generating quotation…</p>
      )}
    </Dialog>
  );
}

function PackageEditor({
  library,
  detail,
  done,
  catalogue,
  owner,
  advanced,
  startSection,
  initialOutput,
  cancelTo,
  initialEvent,
  reviewKind,
}: {
  library: PackageLibrary;
  detail?: PackageDetails;
  done: (id: string) => void;
  catalogue: { items: CatalogEntry[]; defaults?: Defaults };
  owner: boolean;
  advanced: boolean;
  startSection: EditorSection;
  initialOutput?: string;
  cancelTo: string;
  initialEvent?: string;
  reviewKind?: string;
}) {
  const [data, setData] = useState<PackageData>(() =>
    detail?.editableDeliverables
      ? {
          ...detail.data,
          scope: {
            ...detail.data.scope,
            deliverables: detail.editableDeliverables,
          },
        }
      : (detail?.data ?? {
          name: '',
          categoryId: library.categories[0]?.id ?? '',
          duration: '',
          description: '',
          clientNotes: '',
          inheritTax: true,
          exclusions: '',
          coverageDays: 1,
          order: 0,
          showPrice: true,
          visibility: 'private',
          whatsapp: '',
          scope: {
            ...emptyScope(),
            events: [{ ...emptyEvent(), date: '', name: 'Day 01' }],
          },
        }),
  );
  const [section, setSection] = useState(startSection);
  const [explicitConfirmations, setExplicitConfirmations] = useState<string[]>(
    [],
  );
  const form = useRef<HTMLFormElement>(null);
  const [draftPreview, setDraftPreview] = useState<PackageData>();
  const [setup, setSetup] = useState<SetupSection>();
  const [setupBusy, setSetupBusy] = useState(false);
  const [setupDirty, setSetupDirty] = useState(false);
  const confirm = useConfirmation();
  const [cost, setCost] = useState(detail?.costPaise ?? null);
  const { busy, status, write } = usePackageWrite();
  const { notify, settingsLeaveRef } = useAccount();
  const [initial] = useState(() => JSON.stringify([data, cost]));
  const allowLeave = useRef(false);
  const dirty = JSON.stringify([data, cost]) !== initial;
  const [leave, setLeave] = useState<() => void>();
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !allowLeave.current &&
      (dirty || busy || setupDirty || setupBusy) &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search),
  );
  useEffect(() => {
    if (!dirty && !busy && !setupDirty && !setupBusy) return;
    const protect = (event: BeforeUnloadEvent) => event.preventDefault();
    settingsLeaveRef.current = (action) => {
      if (!busy && !setupBusy) setLeave(() => action);
    };
    window.addEventListener('beforeunload', protect);
    return () => {
      settingsLeaveRef.current = null;
      window.removeEventListener('beforeunload', protect);
    };
  }, [busy, dirty, settingsLeaveRef, setupBusy, setupDirty]);
  useEffect(() => {
    if ((busy || setupBusy) && blocker.state === 'blocked') blocker.reset();
  }, [busy, setupBusy, blocker]);
  const patch = (part: Partial<PackageData>) =>
    setData((old) => ({ ...old, ...part }));
  const scope: Scope = {
    ...data.scope,
    events: data.scope.events.map((event) => ({
      ...event,
      date: '',
      start: '',
      end: '',
      venue: '',
    })),
  };
  const inheritTax = data.inheritTax ?? detail?.usesStudioTax ?? true;
  function cleanData(): PackageData {
    return {
      ...data,
      inheritTax,
      scope: {
        ...data.scope,
        events: scope.events.map(
          ({ id, name, coverage, crewRequirements, requirements }) => ({
            id,
            name,
            coverage,
            crewRequirements,
            requirements,
          }),
        ),
      },
    };
  }
  function save(event: FormEvent) {
    event.preventDefault();
    void write(
      '',
      {
        id: detail?.id,
        revision: detail?.revision,
        data: cleanData(),
        ...(owner &&
          explicitConfirmations.length > 0 && {
            confirmDeliveryIds: explicitConfirmations.filter((id) =>
              data.confirmedDeliveryIds?.includes(id),
            ),
          }),
        ...(owner && { costPaise: cost }),
      },
      (id) => {
        allowLeave.current = true;
        notify({ kind: 'success', text: 'Package saved.' });
        done(id);
      },
    );
  }
  const setScope = (change: Partial<Scope>) => {
    setData((current) => {
      const next = { ...current.scope, ...change };
      if (!current.confirmedDeliveryIds?.length || !change.deliverables)
        return { ...current, scope: next };
      const confirmedDeliveryIds = current.confirmedDeliveryIds.filter((id) => {
        const before = current.scope.deliverables.find(
          (item) => item.id === id,
        );
        const after = change.deliverables?.find((item) => item.id === id);
        return (
          before &&
          after &&
          !(before.timelineOverride && after.timelineOverride === false) &&
          before.name === after.name &&
          before.unit === after.unit &&
          before.quantity === after.quantity &&
          before.notes === after.notes &&
          JSON.stringify(before.deadline) === JSON.stringify(after.deadline)
        );
      });
      return { ...current, scope: next, confirmedDeliveryIds };
    });
  };

  function approveDelivery(id: string) {
    const item = scope.deliverables.find((output) => output.id === id);
    if (!owner || !item) return;
    confirm({
      title: 'Confirm delivery timeline?',
      description: item.deadline
        ? 'Use the delivery timeline shown in the editor when quoting this package.'
        : 'Leave the delivery timeline open for agreement with the client.',
      details: [{ label: 'Deliverable', value: item.name }],
      confirmLabel: 'Confirm timeline',
      onConfirm: () => {
        setExplicitConfirmations((current) => [...new Set([...current, id])]);
        setData((current) => ({
          ...current,
          confirmedDeliveryIds: [
            ...new Set([...(current.confirmedDeliveryIds ?? []), id]),
          ],
        }));
      },
    });
  }

  function openSection(id: EditorSection) {
    setSection(id);
    document
      .getElementById('package-editor-' + id)
      ?.scrollIntoView({ block: 'start' });
  }
  useEffect(() => {
    if (startSection === 'details') return;
    const frame = requestAnimationFrame(() =>
      document
        .getElementById('package-editor-' + startSection)
        ?.scrollIntoView({ block: 'start' }),
    );
    return () => cancelAnimationFrame(frame);
  }, [startSection]);
  function closeSetup() {
    setSetup(undefined);
    setSetupDirty(false);
    setSetupBusy(false);
  }
  return (
    <Panel
      className="package-editor-panel"
      title={detail ? 'Edit ' + detail.data.name : 'New Photography Package'}
    >
      <form
        ref={form}
        className="package-editor stack"
        onSubmit={save}
        onInvalidCapture={(event) => {
          const input = event.target as HTMLElement;
          const parent = input.closest<HTMLElement>('[data-package-section]');
          if (parent)
            setSection(parent.dataset.packageSection as EditorSection);
          let details = input.closest('details');
          while (details) {
            details.open = true;
            details = details.parentElement?.closest('details') ?? null;
          }
        }}
      >
        <nav
          className="package-editor-nav"
          aria-label="Package editor sections"
        >
          {editorSections.map(([id, label]) => (
            <Button
              type="button"
              key={id}
              className="btn"
              aria-current={id === section ? 'step' : undefined}
              aria-controls={'package-editor-' + id}
              onClick={() => openSection(id)}
            >
              {label}
            </Button>
          ))}
        </nav>
        <fieldset className="stack" disabled={busy}>
          <section
            id="package-editor-details"
            aria-label="Package details and photography team"
            data-package-section="details"
            className="package-editor-section stack"
          >
            <h3>Package details</h3>
            {reviewKind === 'coverage' && (
              <p className="text-muted">
                Choose who will provide the service and confirm the equipment,
                or remove that coverage from the event.
              </p>
            )}
            <div className="package-editor-grid">
              <Text
                label="Package name"
                value={data.name}
                change={(name) => patch({ name })}
                required
              />
              <Choice
                label="Category"
                value={data.categoryId}
                choices={library.categories.map(
                  ({ id, name }) => [id, name] as const,
                )}
                change={(categoryId) => patch({ categoryId })}
              />
              <Text
                label="Coverage duration"
                value={data.duration}
                change={(duration) => patch({ duration })}
              />
              <Num
                label="Coverage days"
                min={1}
                value={data.coverageDays}
                change={(coverageDays) => patch({ coverageDays })}
              />
            </div>
            <EventsFields
              sample
              scope={scope}
              set={setScope}
              catalog={catalogue.items}
              initialEvent={initialEvent}
              openFirst={!detail}
            />
            {owner &&
              reviewKind === 'crew' &&
              /traditional videographer is an inferred/i.test(
                data.description,
              ) && (
                <div className="stack">
                  <p className="text-muted">
                    Check who will cover the event. Update the photography team
                    above if needed, then confirm the roles you can provide.
                  </p>
                  <div>
                    <Button
                      type="button"
                      className="btn"
                      onClick={() =>
                        confirm({
                          title: 'Confirm the photography team?',
                          description:
                            'Confirm that the photography and video roles shown match the coverage you can provide.',
                          confirmLabel: 'Confirm team',
                          onConfirm: () =>
                            patch({
                              description: data.description
                                .replace(
                                  /traditional videographer is an inferred[^.!?\n]*[.!?]?(?:\s*Confirm the crew role and payment schedule[.!?]?)?/i,
                                  '',
                                )
                                .trim(),
                              clientNotes:
                                data.clientNotes ??
                                detail?.clientDescription ??
                                '',
                            }),
                        })
                      }
                    >
                      Confirm photography team
                    </Button>
                  </div>
                </div>
              )}
          </section>
          <section
            id="package-editor-deliverables"
            aria-label="Package deliverables"
            data-package-section="deliverables"
            className="package-editor-section stack"
          >
            <h3>Deliverables</h3>
            <QuotationDelivery scope={scope} set={setScope} />
            <PackageDeliverables
              scope={scope}
              set={setScope}
              catalog={catalogue.items}
              excluded={detail?.excludedServices ?? []}
              inherited={detail?.inheritedTimelines ?? []}
              heldIds={detail?.heldDeliverableIds ?? []}

              confirmedIds={data.confirmedDeliveryIds ?? []}
              initialOutput={initialOutput}
              owner={owner}
              approve={approveDelivery}
            />
          </section>
          <section
            id="package-editor-pricing"
            aria-label="Package pricing and terms"
            data-package-section="pricing"
            className="package-editor-section stack"
          >
            <h3>Pricing & terms</h3>
            <div className="package-editor-grid package-editor-pricing">
              <Paise
                label={
                  scope.lines.some(({ state }) => state === 'extra') ||
                  scope.discount.value
                    ? 'Base package price'
                    : 'Package price'
                }
                value={scope.basePaise}
                change={(basePaise) => setScope({ basePaise })}
              />
              {scope.discount.mode === 'percentage' ? (
                <Num
                  label="Discount (%)"
                  optional
                  max={100}
                  scale={100}
                  value={scope.discount.value || undefined}
                  change={(value) =>
                    setScope({
                      discount: { mode: 'percentage', value: value ?? 0 },
                    })
                  }
                />
              ) : (
                <Paise
                  label="Discount (optional)"
                  optional
                  value={scope.discount.value}
                  change={(value) =>
                    setScope({ discount: { mode: 'fixed', value } })
                  }
                />
              )}
              <Text
                label="Client-facing notes (optional)"
                multiline
                value={data.clientNotes ?? detail?.clientDescription ?? ''}
                change={(clientNotes) => patch({ clientNotes })}
              />
            </div>
            <div className="package-editor-defaults">
              <p className="text-sm text-muted">
                Uses Studio quotation defaults.
              </p>
              {owner && (
                <Button
                  type="button"
                  className="btn text-sm"
                  onClick={() => setSetup('defaults')}
                >
                  Manage quotation setup
                </Button>
              )}
            </div>
            <Section title="Advanced Settings" expanded={advanced}>
              <div className="structured-grid">
                <Num
                  label="Display order"
                  value={data.order}
                  change={(order) => patch({ order })}
                />
                <label className="package-check">
                  <input
                    type="checkbox"
                    checked={data.showPrice}
                    onChange={(event) =>
                      patch({ showPrice: event.target.checked })
                    }
                  />
                  Show the price in shared quotations
                </label>
                <label className="package-check">
                  <input
                    type="checkbox"
                    checked={inheritTax}
                    onChange={(event) =>
                      patch({ inheritTax: event.target.checked })
                    }
                  />
                  Use approved Studio tax wording
                </label>
                <label className="package-check">
                  <input
                    type="checkbox"
                    checked={data.customPayment ?? false}
                    onChange={(event) =>
                      patch({ customPayment: event.target.checked })
                    }
                  />
                  Use a custom payment schedule
                </label>
              </div>
              <Text
                label="Travel, accommodation and exclusions"
                multiline
                value={data.exclusions}
                change={(exclusions) => patch({ exclusions })}
              />
              <Section title="Private package notes">
                <Text
                  label="Private notes"
                  multiline
                  value={data.description}
                  change={(description) =>
                    patch({
                      description,
                      clientNotes:
                        data.clientNotes ?? detail?.clientDescription ?? '',
                    })
                  }
                />
              </Section>
              <Section title="Cover photograph and sharing message">
                {data.cover && (
                  <div className="package-cover">
                    <img src={data.cover.jpeg} alt={data.cover.alt} />
                    <Button
                      className="btn"
                      type="button"
                      onClick={() => patch({ cover: undefined })}
                    >
                      Remove cover
                    </Button>
                  </div>
                )}
                {owner && <PhotoPicker add={(cover) => patch({ cover })} />}
                <Text
                  label="WhatsApp message template (optional)"
                  multiline
                  value={data.whatsapp}
                  change={(whatsapp) => patch({ whatsapp })}
                />
                <p className="text-muted">
                  Use {'{name}'} and {'{link}'} to place the package name and
                  share link.
                </p>
              </Section>
              <ScopeFields
                sample
                scope={scope}
                set={setScope}
                inheritTax={inheritTax}
                customPayment={data.customPayment}
                catalog={catalogue.items}
                owner={owner}
                approvedPaymentTerms={catalogue.defaults?.approvedPaymentTerms}
                expandPricing={
                  reviewKind === 'package-tax' || reviewKind === 'price-line'
                }
              />
              {owner && (
                <Section title="Internal costing">
                  <label>
                    <input
                      type="checkbox"
                      checked={cost !== null}
                      onChange={(event) =>
                        setCost(event.target.checked ? 0 : null)
                      }
                    />{' '}
                    Track estimated cost
                  </label>
                  {cost !== null && (
                    <Paise
                      label="Total estimated cost"
                      value={cost}
                      change={setCost}
                    />
                  )}
                </Section>
              )}
            </Section>
          </section>
          {status && (
            <p role="alert" className="text-danger">
              {status}
            </p>
          )}
          <div className="package-editor-footer">
            <small className="text-muted" role="status">
              {dirty ? 'Unsaved changes' : ''}
            </small>
            <Action to={cancelTo}>Cancel</Action>
            {library.pdf && (
              <Button
                type="button"
                className="btn"
                aria-label="Preview Quotation"
                onClick={() => {
                  if (form.current?.reportValidity())
                    setDraftPreview(cleanData());
                }}
              >
                <WorkspaceIcon name="eye" className="size-4" />
                <span>
                  Preview
                  <span className="package-preview-label"> Quotation</span>
                </span>
              </Button>
            )}
            <Button
              className="btn primary"
              type="submit"
              disabled={!library.categories.length || busy}
            >
              {busy ? 'Saving…' : 'Save Package'}
            </Button>
          </div>
        </fieldset>
      </form>
      {draftPreview && (
        <DraftQuotationPreview
          id={detail?.id}
          data={draftPreview}
          close={() => setDraftPreview(undefined)}
        />
      )}
      {setup && (
        <Dialog
          title="Studio quotation setup"
          subtitle="These settings apply to packages and estimates across Studio."
          size="wide"
          onClose={closeSetup}
          dirty={setupDirty}
          busy={setupBusy}
        >
          <QuotationSetup
            section={setup}
            onSection={setSetup}
            catalogue={false}
            onApproved={() => {
              setSetupDirty(false);
              notify({
                kind: 'success',
                text: 'Studio quotation settings approved.',
              });
            }}
            onBusyChange={setSetupBusy}
            onDirtyChange={setSetupDirty}
          />
        </Dialog>
      )}
      {!busy && !setupBusy && (blocker.state === 'blocked' || leave) && (
        <ConfirmationDialog
          options={{
            ...discardConfirmation,
            onConfirm: () => {
              allowLeave.current = true;
              if (leave) leave();
              else blocker.proceed?.();
            },
          }}
          onClose={() => {
            setLeave(undefined);
            if (!allowLeave.current) blocker.reset?.();
          }}
        />
      )}
    </Panel>
  );
}

type PackageView = 'share' | 'website' | 'history';
type PackageActionRecord = {
  id: string;
  version: number;
  revision: number;
  name: string;
  totalPaise?: number;
  archived?: boolean;
};

const packagePath = (id: string, extra = '') => '?id=' + id + extra;
const estimatePath = (id: string, version: number) =>
  '/estimates/structured/new?package=' + id + '&packageVersion=' + version;

function PackageActionLink({
  to,
  icon,
  children,
}: {
  to: string;
  icon: WorkspaceIconName;
  children: string;
}) {
  return (
    <Link className="btn package-action" to={to}>
      <WorkspaceIcon name={icon} className="size-4" />
      {children}
    </Link>
  );
}

function PackageToolbar({
  item,
  library,
  canEdit,
  canUse,
  canManageWebsite,
  preview,
}: {
  item: PackageActionRecord;
  library: PackageLibrary;
  canEdit: boolean;
  canUse: boolean;
  canManageWebsite: boolean;
  preview: (item: PackageActionRecord) => void;
}) {
  return (
    <div className="package-toolbar" aria-label={'Actions for ' + item.name}>
      {canEdit && (
        <PackageActionLink to={packagePath(item.id, '&edit=1')} icon="edit">
          Edit
        </PackageActionLink>
      )}
      {library.pdf && (
        <>
          <Button
            className="btn package-action"
            aria-label="Preview Quotation"
            onClick={() => preview(item)}
          >
            <WorkspaceIcon name="eye" className="size-4" />
            Preview Quotation
          </Button>
          <a
            className="btn package-action"
            aria-label="Download PDF"
            href={samplePdf(item.id, item.version) + '?download=1'}
            target="_blank"
            rel="noreferrer"
          >
            <WorkspaceIcon name="download" className="size-4" />
            Download PDF
          </a>
        </>
      )}
      {canUse && (
        <PackageActionLink
          to={packagePath(
            item.id,
            '&view=share' + (canEdit ? '' : '&version=' + item.version),
          )}
          icon="external"
        >
          Share Package
        </PackageActionLink>
      )}
      {canUse && library.conversionEnabled && (
        <PackageActionLink to={estimatePath(item.id, item.version)} icon="plus">
          Create Client Estimate
        </PackageActionLink>
      )}
      {canManageWebsite && (
        <PackageActionLink
          to={packagePath(item.id, '&view=website')}
          icon="website"
        >
          Website Visibility
        </PackageActionLink>
      )}
    </div>
  );
}

function PackageTooltip({
  text,
  children,
}: {
  text: string;
  children: (descriptionId: string) => ReactNode;
}) {
  const id = useId();
  const [dismissed, setDismissed] = useState(false);
  return (
    <div
      className="package-tooltip"
      onPointerEnter={() => setDismissed(false)}
      onFocus={() => setDismissed(false)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setDismissed(true);
      }}
    >
      {children(id)}
      <span
        id={id}
        role="tooltip"
        className="package-tooltip-text"
        data-dismissed={dismissed || undefined}
      >
        {text}
      </span>
    </div>
  );
}

function PackageQuickActions({
  item,
  pdf,
  archived,
  preview,
}: {
  item: PackageActionRecord;
  pdf: boolean;
  archived: boolean;
  preview: (item: PackageActionRecord) => void;
}) {
  return (
    <>
      {!archived && (
        <PackageTooltip text="Edit package">
          {(id) => (
            <Link
              to={packagePath(item.id, '&edit=1')}
              className="package-icon-button"
              aria-label="Edit"
              aria-describedby={id}
            >
              <WorkspaceIcon name="edit" className="size-4" />
            </Link>
          )}
        </PackageTooltip>
      )}
      {pdf && (
        <>
          <PackageTooltip text="Preview Quotation">
            {(id) => (
              <Button
                className="package-icon-button"
                aria-label="Preview Quotation"
                aria-describedby={id}
                onClick={() => preview(item)}
              >
                <WorkspaceIcon name="eye" className="size-4" />
              </Button>
            )}
          </PackageTooltip>
        </>
      )}
      {!archived && (
        <PackageTooltip text="Share Package">
          {(id) => (
            <Link
              replace
              preventScrollReset
              aria-haspopup="dialog"
              to={packagePath(item.id, '&view=share')}
              className="package-icon-button"
              aria-label="Share Package"
              aria-describedby={id}
            >
              <WorkspaceIcon name="share" className="size-4" />
            </Link>
          )}
        </PackageTooltip>
      )}
    </>
  );
}

function PackageList({
  library,
  archived,
  owner,
  preview,
  done,
  reload,
  selected,
  toggle,
  selectAll,
  selectionReady,
}: {
  library: PackageLibrary;
  archived: boolean;
  owner: boolean;
  preview: (item: PackageActionRecord) => void;
  done: (id: string) => void;
  reload: () => void;
  selected: Set<string>;
  toggle: (id: string) => void;
  selectAll: (checked: boolean) => void;
  selectionReady: boolean;
}) {
  const matchingIds = library.matchingIds ?? [];
  const selectedMatches = matchingIds.filter((id) => selected.has(id)).length;
  const allSelected =
    matchingIds.length > 0 && selectedMatches === matchingIds.length;
  const indeterminate = selectedMatches > 0 && !allSelected;
  const categories = new Map(
    library.categories.map(({ id, name }) => [id, name]),
  );
  return (
    <table
      className={'package-table' + (owner ? ' package-table-selectable' : '')}
      role="table"
      aria-label="Photography packages"
    >
      <thead role="rowgroup">
        <tr role="row">
          <th scope="col" role="columnheader">
            {owner ? (
              <label className="package-name package-select-all">
                <input
                  type="checkbox"
                  className="package-export-select"
                  aria-label="Select all matching packages"
                  aria-checked={indeterminate ? 'mixed' : allSelected}
                  title="Select all packages matching the current search and filters"
                  checked={allSelected}
                  disabled={!selectionReady || !matchingIds.length}
                  ref={(input) => {
                    if (input) input.indeterminate = indeterminate;
                  }}
                  onChange={(event) => selectAll(event.target.checked)}
                />
                <span>Package name</span>
              </label>
            ) : (
              'Package name'
            )}
          </th>
          <th scope="col" role="columnheader" className="package-col-category">
            Category
          </th>
          <th scope="col" role="columnheader" className="package-col-price">
            Package price
          </th>
          <th
            scope="col"
            role="columnheader"
            className="package-col-visibility"
          >
            Website visibility
          </th>
          <th scope="col" role="columnheader" className="package-col-actions">
            Actions
          </th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {library.packages.map((item) => (
          <tr key={item.id} role="row">
            <th scope="row" role="rowheader" className="package-cell-name">
              <div className="package-name">
                {owner && (
                  <input
                    type="checkbox"
                    className="package-export-select"
                    aria-label={'Select ' + item.name}
                    checked={selected.has(item.id)}
                    onChange={() => toggle(item.id)}
                  />
                )}
                <span className="package-category-icon">
                  <WorkspaceIcon name="camera" className="size-4" />
                </span>
                <Link to={packagePath(item.id)} title={item.name}>
                  {item.name}
                </Link>
              </div>
            </th>
            <td role="cell" className="package-cell-category">
              <span title={categories.get(item.categoryId)}>
                {categories.get(item.categoryId)}
              </span>
            </td>
            <td role="cell" className="package-cell-price">
              {item.totalPaise === undefined ? (
                '—'
              ) : (
                <MoneyText paise={item.totalPaise} />
              )}
            </td>
            <td role="cell" className="package-cell-visibility">
              <span
                className={
                  'package-visibility' +
                  (item.onWebsite ? ' package-visibility-public' : '')
                }
              >
                {item.onWebsite ? 'On website' : 'Not on website'}
              </span>
            </td>
            <td role="cell" className="package-cell-actions">
              <div
                className="package-row-actions"
                role="group"
                aria-label={'Actions for ' + item.name}
              >
                <PackageQuickActions
                  item={item}
                  pdf={library.pdf}
                  archived={archived}
                  preview={(selected) => preview({ ...selected, archived })}
                />
                <PackageMenu
                  item={item}
                  owner={owner}
                  archived={archived}
                  libraryActions={{
                    pdf: library.pdf,
                    conversionEnabled: library.conversionEnabled,
                  }}
                  done={done}
                  onArchived={reload}
                />
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function PackageMenu({
  item,
  owner,
  archived,
  libraryActions,
  done,
  onArchived,
}: {
  item: PackageActionRecord;
  owner: boolean;
  archived: boolean;
  libraryActions?: { pdf: boolean; conversionEnabled: boolean };
  done: (id: string) => void;
  onArchived: () => void;
}) {
  const { busy, write } = usePackageWrite();
  const { notify } = useAccount();
  const confirm = useConfirmation();

  function run(action: 'duplicate' | 'archive') {
    const update = () =>
      write(
        '/' + item.id + '/actions',
        { action, revision: item.revision, version: item.version },
        (id) => {
          notify({
            kind: 'success',
            text:
              action === 'archive'
                ? 'Package archived.'
                : 'Package duplicated.',
          });
          if (action === 'archive') onArchived();
          else done(id);
        },
        true,
      );
    if (action === 'archive') {
      confirm({
        title: 'Archive package?',
        description:
          'The package will be removed from the active library and website. Its share links will stop working. Studio keeps its version history.',
        danger: true,
        confirmLabel: 'Archive package',
        busyLabel: 'Archiving package…',
        details: [{ label: 'Package', value: item.name }],
        onConfirm: update,
      });
    } else {
      void update().catch((error: Error) =>
        notify({ kind: 'error', text: error.message }),
      );
    }
  }

  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(
        'a, button:not(:disabled)',
      ),
    );
    const index = items.indexOf(document.activeElement as HTMLElement);
    const next = {
      ArrowDown: (index + 1) % items.length,
      ArrowUp: (index - 1 + items.length) % items.length,
      Home: 0,
      End: items.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    items[next]?.focus();
  }

  return (
    <PackageTooltip text="More actions">
      {(descriptionId) => (
        <Popup
          className="package-icon-button"
          align="end"
          aria-label={'More actions for ' + item.name}
          aria-describedby={descriptionId}
          trigger={<WorkspaceIcon name="more" className="size-[18px]" />}
          disabled={busy}
        >
          {(close) => (
            <div className="package-menu" onKeyDown={moveFocus}>
              {libraryActions?.pdf && (
                <a
                  data-initial-focus
                  href={samplePdf(item.id, item.version) + '?download=1'}
                  target="_blank"
                  rel="noreferrer"
                  onClick={close}
                >
                  Download PDF
                </a>
              )}
              {!archived && libraryActions?.conversionEnabled && (
                <Link to={estimatePath(item.id, item.version)} onClick={close}>
                  Create Client Estimate
                </Link>
              )}
              <button
                type="button"
                data-initial-focus={libraryActions?.pdf ? undefined : true}
                onClick={() => {
                  close();
                  run('duplicate');
                }}
              >
                Duplicate
              </button>
              {owner && !archived && (
                <Link
                  to={packagePath(item.id, '&view=website')}
                  onClick={close}
                >
                  Website Visibility
                </Link>
              )}
              <Link to={packagePath(item.id, '&view=history')} onClick={close}>
                Version History
              </Link>
              {owner && !archived && (
                <button
                  type="button"
                  className="package-menu-archive text-danger"
                  onClick={() => {
                    close();
                    run('archive');
                  }}
                >
                  Archive
                </button>
              )}
            </div>
          )}
        </Popup>
      )}
    </PackageTooltip>
  );
}

function PackageDetailsView({
  closeShare,
  priceReview,
  removed,
  detail,
  library,
  view,
  done,
  reload,
  onArchived,
  owner,
  preview,
}: {
  closeShare: () => void;
  priceReview: boolean;
  removed: () => void;
  detail: PackageDetails;
  library: PackageLibrary;
  view?: PackageView;
  done: (id: string) => void;
  reload: () => void;
  onArchived: () => void;
  owner: boolean;
  preview: (item: PackageActionRecord) => void;
}) {
  const { busy, status, setStatus, write } = usePackageWrite();
  const { notify } = useAccount();
  const confirm = useConfirmation();
  const selected = detail.history.find(
    ({ version }) => version === detail.version,
  );
  const item = {
    id: detail.id,
    name: detail.data.name,
    version: detail.version,
    revision: detail.revision,
    totalPaise: detail.totalPaise,
    archived: detail.archived,
  };
  const category = library.categories.find(
    ({ id }) => id === detail.data.categoryId,
  );
  const latest = detail.version === detail.latest;
  const shareLink = selected?.link;
  const onWebsite =
    detail.websiteVersion !== undefined &&
    detail.publication.publicCatalogueEnabled;
  const blocked = detail.publication.blockers;
  const [review, setReview] = useState<ReadinessBlocker>();
  const [reviewDirty, setReviewDirty] = useState(false);
  const [timelinesAccepted, setTimelinesAccepted] = useState(false);
  const [policyBusy, setPolicyBusy] = useState(false);
  const timelineIds = new Set(
    blocked
      .filter(({ kind }) => kind === 'timeline')
      .map(({ outputId }) => outputId),
  );
  const deliveryEvents = detail.data.scope.events.map((event) => ({
    ...event,
    date: '',
    start: '',
    end: '',
    venue: '',
  }));
  const output = detail.data.scope.deliverables.find(
    ({ id }) => id === review?.outputId,
  );
  const reviewBusy = busy || policyBusy;
  const navigation = useBlocker(
    ({ currentLocation, nextLocation }) =>
      Boolean(review && (reviewDirty || reviewBusy)) &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search),
  );
  useEffect(() => {
    if (!review || (!reviewDirty && !reviewBusy)) return;
    const protect = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', protect);
    return () => window.removeEventListener('beforeunload', protect);
  }, [review, reviewDirty, reviewBusy]);
  useEffect(() => {
    if (reviewBusy && navigation.state === 'blocked') navigation.reset();
  }, [navigation, reviewBusy]);

  function openReview(blocker: ReadinessBlocker) {
    setStatus('');
    setReviewDirty(false);
    setTimelinesAccepted(false);
    setReview(blocker);
  }
  function closeReview() {
    setReview(undefined);
    setReviewDirty(false);
  }
  function updated(text: string) {
    closeReview();
    notify({ kind: 'success', text });
    reload();
  }
  function editBlocker(blocker: ReadinessBlocker) {
    return packagePath(
      detail.id,
      '&edit=1&return=' +
        view +
        '&section=' +
        (blocker.section ?? 'pricing') +
        (blocker.section === 'details' ? '' : '&advanced=1') +
        (blocker.kind ? '&review=' + blocker.kind : '') +
        (blocker.eventId
          ? '&event=' + encodeURIComponent(blocker.eventId)
          : ''),
    );
  }
  function saveTimelines() {
    if (!owner || !timelinesAccepted || timelineIds.size < 2) return;
    const confirmDeliveryIds = detail.data.scope.deliverables
      .filter(({ id }) => timelineIds.has(id))
      .map(({ id }) => id);
    void write(
      '',
      {
        id: detail.id,
        revision: detail.revision,
        data: {
          ...detail.data,
          confirmedDeliveryIds: [
            ...new Set([
              ...(detail.data.confirmedDeliveryIds ?? []),
              ...confirmDeliveryIds,
            ]),
          ],
        },
        confirmDeliveryIds,
      },
      () => updated('Delivery timelines confirmed.'),
    );
  }
  function saveOutput(change: ReviewSave) {
    if (!output) return;
    const { data } = detail;
    const deliveryIds = (data.confirmedDeliveryIds ?? []).filter(
      (id) =>
        id !== output.id ||
        (change.output &&
          change.output.name === output.name &&
          change.output.quantity === output.quantity &&
          change.output.unit === output.unit &&
          change.output.notes === output.notes &&
          JSON.stringify(change.output.deadline) ===
            JSON.stringify(output.deadline)),
    );
    if (change.confirmTimeline && !deliveryIds.includes(output.id))
      deliveryIds.push(output.id);
    return write(
      '',
      {
        id: detail.id,
        revision: detail.revision,
        data: {
          ...data,
          confirmedDeliveryIds: deliveryIds,
          scope: {
            ...data.scope,
            deliverables: data.scope.deliverables.flatMap((item) =>
              item.id === output.id
                ? change.output
                  ? [change.output]
                  : []
                : [item],
            ),
            milestones: change.output
              ? data.scope.milestones
              : data.scope.milestones.map((entry) =>
                  entry.due.sourceId === output.id
                    ? { ...entry, due: { ...entry.due, sourceId: undefined } }
                    : entry,
                ),
          },
        },
        ...(change.confirmTimeline && { confirmDeliveryIds: [output.id] }),
        ...(change.confirmService && { confirmService: change.confirmService }),
      },
      () => {
        if (!change.output) removed();
        updated(
          change.output
            ? 'Service details saved.'
            : 'Service removed. Review the unchanged package price.',
        );
      },
      !change.output,
    );
  }

  async function transition(
    action: 'publish' | 'hide-website' | 'withdraw' | 'unpublish',
    channel?: 'share' | 'website',
    inConfirmation = false,
  ) {
    await write(
      '/' + detail.id + '/actions',
      { action, channel, revision: detail.revision, version: detail.version },
      () => {
        const message =
          action === 'hide-website'
            ? 'Package removed from the website.'
            : action === 'withdraw'
              ? 'Share link withdrawn.'
              : action === 'unpublish'
                ? 'All share links withdrawn.'
                : channel === 'share'
                  ? 'Share link ready.'
                  : 'Package is now on the website.';
        if (channel !== 'share') notify({ kind: 'success', text: message });
        reload();
      },
      inConfirmation,
    );
  }

  function revoke(entry?: number) {
    confirm({
      title: entry ? 'Withdraw this share link?' : 'Withdraw all share links?',
      description: entry
        ? 'This version will no longer be accessible from its share link. Its saved PDF stays in Studio.' +
          (detail.websiteVersion === entry
            ? ' This will also remove this version from the website.'
            : '')
        : 'Shared links will stop working and the package will be removed from the website. Studio keeps all saved quotations.',
      details: [{ label: 'Package', value: item.name }],
      danger: true,
      confirmLabel: entry ? 'Withdraw link' : 'Withdraw all links',
      onConfirm: () =>
        transition(entry ? 'withdraw' : 'unpublish', undefined, true),
    });
  }

  const readiness = (
    <PackageReadiness
      blockers={blocked}
      website={view === 'website'}
      review={openReview}
      edit={editBlocker}
    />
  );
  const progress = (
    <>
      {busy && <p role="status">Updating package…</p>}
      {status && (
        <p role="alert" className="text-danger">
          {status}
        </p>
      )}
    </>
  );
  const [copyStatus, setCopyStatus] = useState('');
  return (
    <>
      {view === 'share' ? (
        <Dialog
          title="Share Package"
          busy={busy}
          dirty={false}
          onClose={closeShare}
        >
          <div className="package-share">
            <div className="package-share-summary">
              <div>
                <h3 id="package-distribution-title" tabIndex={-1}>
                  {item.name}
                </h3>
                {category?.name !== item.name && (
                  <p className="text-muted">{category?.name}</p>
                )}
              </div>
              <strong className="package-price">
                <MoneyText paise={item.totalPaise} />
              </strong>
            </div>
            {detail.archived ? (
              <p>Archived packages cannot be shared.</p>
            ) : shareLink ? (
              <>
                <PackageReadiness
                  blockers={[]}
                  website={false}
                  review={openReview}
                  edit={editBlocker}
                />
                <div className="package-share-actions">
                  <PackageActions
                    link={shareLink}
                    name={item.name}
                    message={detail.data.whatsapp}
                    feedback={setCopyStatus}
                    quotation={{
                      withdraw: owner
                        ? () => revoke(detail.version)
                        : undefined,
                      tools: library.pdf && (
                        <>
                          <Button className="btn" onClick={() => preview(item)}>
                            <WorkspaceIcon name="eye" className="size-4" />
                            Preview Quotation
                          </Button>
                          <a
                            className="btn"
                            href={
                              samplePdf(item.id, item.version) + '?download=1'
                            }
                            target="_blank"
                            rel="noreferrer"
                          >
                            <WorkspaceIcon name="download" className="size-4" />
                            Download PDF
                          </a>
                        </>
                      ),
                    }}
                  />
                </div>
                {copyStatus && <p role="status">{copyStatus}</p>}
              </>
            ) : !latest ? (
              <Link className="btn" to={packagePath(item.id, '&view=share')}>
                Open the latest package
              </Link>
            ) : !owner ? (
              <p>Ask a Studio Owner to create a share link.</p>
            ) : (
              <>
                {readiness}
                {(priceReview || !!detail.excludedServices?.length) &&
                  !selected?.publishedAt && (
                    <p className="text-warning text-sm">
                      A service was removed or excluded. The total is unchanged.{' '}
                      <Link
                        className="underline"
                        to={packagePath(
                          item.id,
                          '&edit=1&section=pricing&return=share',
                        )}
                      >
                        Review price
                      </Link>
                    </p>
                  )}
                <Button
                  className="btn primary"
                  disabled={busy || blocked.length > 0}
                  onClick={() => void transition('publish', 'share')}
                >
                  <WorkspaceIcon name="share" className="size-4" />
                  Create Share Link
                </Button>
              </>
            )}
            {progress}
          </div>
        </Dialog>
      ) : (
        <Panel title={item.name}>
          <div className="stack">
            <div className="package-record">
              <div>
                <p className="package-category">{category?.name}</p>
                <strong className="package-price">
                  <MoneyText paise={detail.totalPaise} />
                </strong>
              </div>
              <span
                className={
                  'status-chip ' +
                  (onWebsite ? 'status-positive' : 'status-pending')
                }
              >
                {detail.archived
                  ? 'Archived'
                  : onWebsite
                    ? 'On website'
                    : shareLink
                      ? 'Link available'
                      : 'Studio only'}
              </span>
              <PackageMenu
                item={item}
                owner={owner}
                archived={detail.archived}
                done={done}
                onArchived={onArchived}
              />
            </div>
            {!!detail.excludedServices?.length && !selected?.publishedAt && (
              <div className="text-sm text-muted">
                {detail.excludedServices.map((item) => (
                  <p key={item.id}>
                    {item.name} ·{' '}
                    {item.status === 'disabled' ? 'Disabled' : 'Coming Soon'} ·
                    Excluded from quotations
                  </p>
                ))}
                {owner && (
                  <p>
                    Review the package price for the remaining services. The
                    total is unchanged.
                  </p>
                )}
              </div>
            )}
            {detail.clientDescription && (
              <p className="package-notes">{detail.clientDescription}</p>
            )}
            <PackageToolbar
              item={item}
              library={library}
              canEdit={latest && !detail.archived}
              canUse={!detail.archived}
              canManageWebsite={
                owner && latest && !detail.archived && view !== 'website'
              }
              preview={preview}
            />
            {view === 'history' || !latest ? (
              <Section title="Version History" expanded>
                <ul className="sample-history">
                  {detail.history.map((entry) => (
                    <li key={entry.version}>
                      <Link
                        to={packagePath(
                          detail.id,
                          '&view=history&version=' + entry.version,
                        )}
                        aria-current={
                          entry.version === detail.version ? 'page' : undefined
                        }
                      >
                        Version {entry.version}
                      </Link>
                      <span>
                        {new Date(entry.savedAt).toLocaleDateString()} ·{' '}
                        {entry.withdrawn
                          ? 'Withdrawn'
                          : entry.publishedAt
                            ? 'Issued'
                            : 'Saved'}
                      </span>
                    </li>
                  ))}
                </ul>
                {owner &&
                  !detail.archived &&
                  selected?.publishedAt &&
                  !selected.withdrawn && (
                    <Button
                      className="btn"
                      onClick={() => revoke(detail.version)}
                    >
                      Withdraw this version
                    </Button>
                  )}
                {owner &&
                  !detail.archived &&
                  detail.history.some(
                    (entry) => entry.publishedAt && !entry.withdrawn,
                  ) && (
                    <Button className="btn" onClick={() => revoke()}>
                      Withdraw all share links
                    </Button>
                  )}
              </Section>
            ) : null}
            {!detail.archived && view === 'website' && (
              <section
                className="package-distribution"
                aria-labelledby="package-distribution-title"
              >
                <h3 id="package-distribution-title" tabIndex={-1}>
                  <WorkspaceIcon name="website" className="size-4" />
                  Website Visibility
                </h3>
                <p className="text-muted">
                  Show this package in the public catalogue. New saves stay in
                  Studio until you update the website listing.
                </p>
                {onWebsite && (
                  <p role="status">
                    {detail.websiteVersion === detail.version
                      ? 'This package is on the website.'
                      : 'An earlier quotation is on the website.'}
                  </p>
                )}
                {!detail.publication.publicCatalogueEnabled && (
                  <p>The website package catalogue is disabled.</p>
                )}
                {!owner ? (
                  <p>Ask a Studio Owner to manage the website listing.</p>
                ) : !latest ? (
                  <Link
                    className="btn"
                    to={packagePath(item.id, '&view=website')}
                  >
                    Open the latest package
                  </Link>
                ) : (
                  detail.publication.publicCatalogueEnabled &&
                  detail.websiteVersion !== detail.version && (
                    <>
                      {readiness}
                      <div>
                        <Button
                          className="btn primary"
                          disabled={busy || blocked.length > 0}
                          onClick={() => void transition('publish', 'website')}
                        >
                          {onWebsite
                            ? 'Update Website Listing'
                            : 'Show on Website'}
                        </Button>
                      </div>
                    </>
                  )
                )}
                {owner && detail.websiteVersion !== undefined && (
                  <div>
                    <Button
                      className="btn"
                      disabled={busy}
                      onClick={() => void transition('hide-website')}
                    >
                      Hide from Website
                    </Button>
                  </div>
                )}
                {progress}
              </section>
            )}
          </div>
        </Panel>
      )}
      {review?.target === 'policies' && (
        <Dialog
          title={
            review.kind === 'tax'
              ? 'Review Studio tax policy'
              : 'Set up business & contact details'
          }
          subtitle="These details are shared by all applicable Studio quotations."
          onClose={closeReview}
          size="wide"
          dirty={reviewDirty}
          busy={policyBusy}
        >
          <QuotationConfiguration
            taxFirst={review.kind === 'tax'}
            onApproved={() => updated('Studio quotation details approved.')}
            onDirtyChange={setReviewDirty}
            onBusyChange={setPolicyBusy}
          />
        </Dialog>
      )}
      {review?.target === 'defaults' && (
        <Dialog
          title="Studio terms, payments & rates"
          onClose={closeReview}
          size="wide"
          busy={policyBusy}
        >
          <EstimateDefaults
            onApproved={() => updated('Studio terms and rates approved.')}
            onBusyChange={setPolicyBusy}
            onDirtyChange={setReviewDirty}
          />
        </Dialog>
      )}
      {review?.target === 'runtime' && (
        <Dialog title="Set up quotation PDFs" onClose={closeReview}>
          <div className="stack">
            <p>
              Ask the Studio administrator to configure the PDF renderer. For
              local development, set <code>QUOTATION_CHROME</code> and{' '}
              <code>QUOTATION_STORAGE_DIR</code> for the API, then restart it.
            </p>
            <div>
              <Button
                type="button"
                className="btn primary"
                onClick={() => {
                  closeReview();
                  reload();
                }}
              >
                Check again
              </Button>
            </div>
          </div>
        </Dialog>
      )}
      {review?.kind === 'package-tax' && (
        <Dialog
          title="Review package tax wording"
          onClose={closeReview}
          busy={busy}
          dirty={false}
        >
          <div className="stack">
            {detail.data.scope.tax.note && <p>{detail.data.scope.tax.note}</p>}
            <p>
              Use the centrally approved wording, or edit this package if your
              accountant approved different wording.
            </p>
            <div className="package-review-actions">
              <Button
                type="button"
                className="btn primary"
                disabled={busy}
                onClick={() => {
                  void write(
                    '',
                    {
                      id: detail.id,
                      revision: detail.revision,
                      data: { ...detail.data, inheritTax: true },
                    },
                    () => updated('Package now uses Studio tax wording.'),
                  );
                }}
              >
                Use Studio tax wording
              </Button>
              <Link className="btn" to={editBlocker(review)}>
                Edit package tax wording
              </Link>
            </div>
            {status && (
              <p role="alert" className="text-danger">
                {status}
              </p>
            )}
          </div>
        </Dialog>
      )}
      {review?.kind === 'timelines' && (
        <Dialog
          title="Review delivery timelines"
          onClose={closeReview}
          busy={busy}
          dirty={timelinesAccepted}
        >
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault();
              saveTimelines();
            }}
          >
            <p>
              Check each delivery commitment before using these timelines in a
              quotation.
            </p>
            <dl className="package-timeline-review">
              {detail.data.scope.deliverables
                .filter(({ id }) => timelineIds.has(id))
                .map((item) => (
                  <div key={item.id}>
                    <dt>{item.name}</dt>
                    <dd>{timeline(item.deadline, deliveryEvents)}</dd>
                  </div>
                ))}
            </dl>
            <label className="package-check">
              <input
                type="checkbox"
                checked={timelinesAccepted}
                disabled={busy}
                onChange={(event) => {
                  setTimelinesAccepted(event.target.checked);
                  setReviewDirty(event.target.checked);
                }}
              />
              I confirm the delivery commitments shown above.
            </label>
            {status && (
              <p role="alert" className="text-danger">
                {status}
              </p>
            )}
            <DialogActions>
              <Link className="btn" to={editBlocker(review)}>
                Edit deliverables
              </Link>
              <Button
                className="btn primary"
                type="submit"
                disabled={busy || !timelinesAccepted}
              >
                {busy ? 'Confirming…' : 'Confirm timelines'}
              </Button>
            </DialogActions>
          </form>
        </Dialog>
      )}
      {output && review && (
        <PackageServiceReview
          item={output}
          events={deliveryEvents}
          service={review.kind === 'service'}
          sensitive={
            detail.sensitiveDeliverableIds?.includes(output.id) ?? false
          }
          pendingTimeline={
            detail.pendingDeliveryIds?.includes(output.id) ?? false
          }
          busy={busy}
          error={status}
          close={closeReview}
          save={saveOutput}
          onDirtyChange={setReviewDirty}
        />
      )}
      {!reviewBusy && navigation.state === 'blocked' && (
        <ConfirmationDialog
          options={{
            ...discardConfirmation,
            onConfirm: () => {
              closeReview();
              navigation.proceed();
            },
          }}
          onClose={() => navigation.reset()}
        />
      )}
    </>
  );
}

export default function SamplePackages() {
  const { role } = useAccount().session;
  const owner = role === 'owner';
  const [selectedPackages, setSelectedPackages] = useState<Set<string>>(
    new Set(),
  );
  const [params, setParams] = useSearchParams();
  const key = params.get('id');
  const version = params.get('version');
  const viewParam = params.get('view');
  const view =
    viewParam === 'share' || viewParam === 'website' || viewParam === 'history'
      ? viewParam
      : undefined;
  const [preview, setPreview] = useState<PackageActionRecord>();
  const requestedSection = params.get('section');
  const startSection: EditorSection =
    requestedSection === 'deliverables' || requestedSection === 'pricing'
      ? requestedSection
      : params.get('advanced') === '1'
        ? 'pricing'
        : 'details';
  const editing = params.get('edit') === '1' || params.get('new') === '1';
  const sharing = !!key && !editing && view === 'share';
  const [removedFrom, setRemovedFrom] = useState<string>();
  const closeShare = () =>
    setParams({}, { replace: true, preventScrollReset: true });
  const returnView = params.get('return');
  const returnTo =
    key && (returnView === 'share' || returnView === 'website')
      ? packagePath(key, '&view=' + returnView)
      : '/estimates/packages';
  const [savedFilters] = useState(() => {
    try {
      return new URLSearchParams(
        privateStorage().getItem('studio-package-filters') ?? '',
      );
    } catch {
      return new URLSearchParams();
    }
  });
  const [search, setSearch] = useState(savedFilters.get('q') ?? '');
  const [group, setGroup] = useState(savedFilters.get('category') ?? '');
  const [status, setStatus] = useState<
    'all' | 'draft' | 'published' | 'archived'
  >(() => {
    const value = savedFilters.get('status');
    return value === 'draft' || value === 'published' || value === 'archived'
      ? value
      : 'all';
  });
  useEffect(() => {
    try {
      privateStorage().setItem(
        'studio-package-filters',
        new URLSearchParams({ q: search, category: group, status }).toString(),
      );
    } catch {
      // The live library filters still work if the browser restricts storage.
    }
  }, [search, group, status]);
  const archived = status === 'archived';
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const reload = () => setAttempt((number) => number + 1);
  const query = new URLSearchParams({
    q: search,
    status,
    page: String(page),
    ...(group && { category: group }),
  });
  const library = usePackageRead<PackageLibrary>('?' + query, attempt);
  // Revalidate the current revision and link on every opening, including after withdrawal.
  const location = useLocation();
  const detail = usePackageRead<PackageDetails>(
    key ? '/' + key + (version ? '?version=' + version : '') : undefined,
    location.key + ':' + attempt,
  );
  const restoreReviewFocus = useRef(false);
  useEffect(() => {
    if (!restoreReviewFocus.current || !detail?.data) return;
    restoreReviewFocus.current = false;
    document
      .getElementById('package-distribution-title')
      ?.focus({ preventScroll: true });
  }, [detail?.data]);
  const [catalogue, setCatalogue] = useState<{
    items: CatalogEntry[];
    defaults?: Defaults;
  }>({ items: [] });
  useEffect(() => {
    if (!editing) return;
    const abort = new AbortController();
    void structuredRequest<{ items: CatalogEntry[] }>(
      'catalog',
      undefined,
      abort.signal,
    )
      .then(({ items }) => {
        if (!abort.signal.aborted)
          setCatalogue((current) => ({ ...current, items }));
      })
      .catch(() => {});
    void structuredRequest<Defaults>('defaults', undefined, abort.signal)
      .then((defaults) => {
        if (!abort.signal.aborted)
          setCatalogue((current) => ({ ...current, defaults }));
      })
      .catch(() => {});
    return () => abort.abort();
  }, [editing, attempt]);
  const [feedback, setFeedback] = useState('');
  function backToLibrary() {
    setParams({});
    reload();
  }
  function open(id: string) {
    setParams(
      {
        id,
        ...(editing &&
          (returnView === 'share' || returnView === 'website') && {
            view: returnView,
          }),
      },
      { replace: editing },
    );
    reload();
  }
  const issue = library?.error || (!sharing && detail?.error);
  const selectedGroup = library?.data?.categories.find(
    (item) => item.id === group,
  );
  const record = detail?.data && library?.data && (
    <PackageDetailsView
      closeShare={closeShare}
      priceReview={removedFrom === key}
      removed={() => setRemovedFrom(key ?? undefined)}
      key={detail.data.id + ':' + detail.data.version}
      detail={detail.data}
      library={library.data}
      view={view}
      done={open}
      reload={() => {
        if (sharing && version && key)
          setParams(
            { id: key, view: 'share' },
            { replace: true, preventScrollReset: true },
          );
        restoreReviewFocus.current = true;
        reload();
      }}
      onArchived={backToLibrary}
      owner={owner}
      preview={setPreview}
    />
  );
  return (
    <div className="stack sample-library">
      <Heading
        title="Photography Packages"
        actions={
          <div className="structured-actions">
            {owner && !key && !editing && (
              <PackageTransfer
                selected={[...selectedPackages]}
                imported={() => {
                  setSelectedPackages(new Set());
                  reload();
                  setFeedback('Package import completed.');
                }}
              />
            )}
            {(key && !sharing) || editing ? (
              <Action to="/estimates/packages">Back to Packages</Action>
            ) : (
              <Action primary to="?new=1">
                New Package
              </Action>
            )}
          </div>
        }
      />
      <EstimateNavigation />
      {issue ? (
        <Panel title="Packages unavailable">
          <p role="alert">{issue}</p>
          <Button className="btn" onClick={reload}>
            Retry
          </Button>
        </Panel>
      ) : !library?.data || (key && !sharing && !detail?.data) ? (
        <p role="status">Loading packages…</p>
      ) : editing && !library.data.categories.length ? (
        <Panel title="Add a category for your first package">
          {owner ? (
            <CategoryEditor library={library.data} done={reload} />
          ) : (
            <p>Ask a Studio Owner to add a package category.</p>
          )}
        </Panel>
      ) : editing ? (
        <PackageEditor
          key={key ?? 'new'}
          library={library.data}
          detail={detail?.data}
          done={open}
          catalogue={catalogue}
          owner={owner}
          advanced={params.get('advanced') === '1'}
          startSection={startSection}
          initialOutput={params.get('output') ?? undefined}
          cancelTo={returnTo}
          initialEvent={params.get('event') ?? undefined}
          reviewKind={params.get('review') ?? undefined}
        />
      ) : !sharing && record ? (
        record
      ) : (
        <>
          <section className="package-library" aria-label="Package library">
            <div
              className="package-filters"
              role="group"
              aria-label="Package filters"
            >
              <div className="package-search">
                <WorkspaceIcon name="search" className="size-4" />
                <Input
                  className="input"
                  type="search"
                  aria-label="Search packages"
                  placeholder="Search packages…"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPage(1);
                  }}
                />
              </div>
              <select
                className="input"
                aria-label="Category"
                value={group}
                onChange={(event) => {
                  setGroup(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">All categories</option>
                {library.data.categories.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
              <select
                className="input"
                aria-label="Package status"
                value={status}
                onChange={(event) => {
                  const next = event.target.value;
                  if (
                    next === 'all' ||
                    next === 'draft' ||
                    next === 'published' ||
                    next === 'archived'
                  ) {
                    setStatus(next);
                    setPage(1);
                  }
                }}
              >
                <option value="all">Active</option>
                <option value="draft">Saved changes</option>
                <option value="published">Issued</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            {!library.data.pdf && (
              <p className="text-muted">
                Configure the quotation PDF runtime to enable preview and
                download.
              </p>
            )}
            {!library.data.conversionEnabled && (
              <p className="text-muted">
                Enable structured quotations to create client estimates from
                packages.
              </p>
            )}
            {selectedGroup && !archived && (
              <Section title="Share website category">
                <div className="structured-actions" aria-label="Share category">
                  <PackageActions
                    key={selectedGroup.id}
                    link={selectedGroup.link}
                    name={selectedGroup.name}
                    feedback={setFeedback}
                  />
                  {library.data.pdf && (
                    <a
                      className="btn"
                      href={categoryPdf(selectedGroup.id) + '?download=1'}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Download published category PDF
                    </a>
                  )}
                </div>
              </Section>
            )}
            {selectedPackages.size > 0 && (
              <p className="text-sm text-muted" role="status">
                {selectedPackages.size} selected for export.{' '}
                <Button
                  className="btn"
                  onClick={() => setSelectedPackages(new Set())}
                >
                  Clear selection
                </Button>
              </p>
            )}
            {feedback && <p role="status">{feedback}</p>}
            {library.data.packages.length ? (
              <PackageList
                library={library.data}
                selected={selectedPackages}
                selectionReady={
                  library.path === '?' + query &&
                  library.attempt === attempt &&
                  !!library.data.matchingIds
                }
                selectAll={(checked) =>
                  setSelectedPackages(
                    new Set(checked ? library.data?.matchingIds : []),
                  )
                }
                toggle={(id) =>
                  setSelectedPackages((current) => {
                    const next = new Set(current);
                    if (next.has(id)) next.delete(id);
                    else next.add(id);
                    return next;
                  })
                }
                archived={archived}
                owner={owner}
                preview={setPreview}
                done={open}
                reload={reload}
              />
            ) : (
              <p>
                No packages found.{' '}
                {owner &&
                  !library.data.categories.length &&
                  'Create a category to start.'}
              </p>
            )}
            {(page > 1 || library.data.more) && (
              <div className="structured-actions">
                {page > 1 && (
                  <Button className="btn" onClick={() => setPage(page - 1)}>
                    Previous
                  </Button>
                )}
                {library.data.more && (
                  <Button className="btn" onClick={() => setPage(page + 1)}>
                    Next
                  </Button>
                )}
              </div>
            )}
          </section>
          {owner && (
            <Section title="Manage categories">
              <CategoryEditor library={library.data} done={reload} />
            </Section>
          )}
        </>
      )}
      {sharing &&
        (record || (
          <Dialog title="Share Package" onClose={closeShare}>
            {detail?.error || library?.error ? (
              <>
                <p role="alert">{detail?.error || library?.error}</p>
                <Button className="btn" onClick={reload}>
                  Retry
                </Button>
              </>
            ) : (
              <p role="status">Checking package…</p>
            )}
          </Dialog>
        ))}
      {preview && (
        <Dialog
          title="Preview Quotation"
          subtitle={preview.name}
          size="wide"
          onClose={() => setPreview(undefined)}
        >
          <iframe
            className="sample-preview"
            title={'Photography quotation for ' + preview.name}
            src={samplePdf(preview.id, preview.version)}
          />
          <p className="package-mobile-preview text-muted">
            Open the quotation in your device’s PDF viewer.
          </p>
          <DialogActions>
            {!preview.archived && !sharing && (
              <Link
                className="btn"
                to={packagePath(
                  preview.id,
                  '&view=share&version=' + preview.version,
                )}
                onClick={() => setPreview(undefined)}
              >
                Share Package
              </Link>
            )}
            <a
              className="btn"
              href={samplePdf(preview.id, preview.version)}
              target="_blank"
              rel="noreferrer"
            >
              Open PDF
            </a>
            <a
              className="btn primary"
              href={samplePdf(preview.id, preview.version) + '?download=1'}
              target="_blank"
              rel="noreferrer"
            >
              Download PDF
            </a>
          </DialogActions>
        </Dialog>
      )}
    </div>
  );
}
