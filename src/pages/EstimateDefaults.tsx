import { useEffect, useRef, useState } from 'react';
import {
  EstimateStandard,
  type Defaults,
} from '../components/EstimateStandard';
import WorkspaceIcon from '../components/WorkspaceIcon';
import { Field } from '../components/ui';
import {
  estimatePaymentTriggers,
  uid,
  type DefaultPaymentTerm,
} from '../data/model';
import { Button, Input, Textarea } from '../components/controls/Fields';
import {
  structuredRequest,
  emptyProposal,
  type CatalogEntry,
  type Result,
} from '../data/structuredEstimate';
import { RateCard } from './RateCard';
import { Choice, Num } from '../components/StructuredScope';
import { useWriteKey } from './StructuredEstimates';

function suggestedSchedule(): DefaultPaymentTerm[] {
  return [
    {
      id: uid(),
      name: 'Booking Advance',
      value: 1000,
      paymentTrigger: 'booking',
    },
    {
      id: uid(),
      name: 'Event Completion Payment',
      value: 5000,
      paymentTrigger: 'event-end',
    },
    {
      id: uid(),
      name: 'Final Delivery Payment',
      value: 4000,
      paymentTrigger: 'delivery',
    },
  ];
}

function StandardEditor({
  entry,
  defaults,
  finish,
  section,
  onBusyChange,
  onDirtyChange,
}: {
  entry?: CatalogEntry;
  defaults: Defaults;
  finish: () => void;
  section: string;
  onBusyChange?: (busy: boolean) => void;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const prior = entry?.value.kind === 'proposal' ? entry.value : undefined;
  const [draft, setDraft] = useState(() => ({
    ...emptyProposal(),
    ...prior?.proposal,
    sections: defaults.topics.map((heading) => ({
      heading,
      text:
        prior?.proposal.sections.find((s) => s.heading === heading)?.text ?? '',
      enabled: true,
    })),
  }));
  const showPaymentTerms =
    section === 'payment-terms' || section === 'standard';
  const [paymentTerms, setPaymentTerms] = useState(() =>
    showPaymentTerms && !prior?.paymentTerms?.length
      ? suggestedSchedule()
      : (prior?.paymentTerms ?? []),
  );
  const [initial] = useState(() => JSON.stringify([draft, paymentTerms]));
  const dirty = JSON.stringify([draft, paymentTerms]) !== initial;
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  const paymentTotal = paymentTerms.reduce(
    (total, term) => total + term.value,
    0,
  );
  const schedulesValid =
    paymentTerms.length > 0 &&
    paymentTotal === 10000 &&
    paymentTerms.every((term) => term.value > 0 && term.name.trim());
  function updateTerm(id: string, patch: Partial<DefaultPaymentTerm>) {
    setPaymentTerms((terms) =>
      terms.map((term) => (term.id === id ? { ...term, ...patch } : term)),
    );
  }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const withKey = useWriteKey();
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          busy ||
          (showPaymentTerms && !schedulesValid) ||
          (prior?.approvedStandard && !dirty)
        )
          return;
        setBusy(true);
        onBusyChange?.(true);
        setError('');
        try {
          await structuredRequest<Result>(
            'defaults',
            withKey({
              id: entry?.id,
              revision: entry?.revision ?? 0,
              value: {
                name: prior?.name ?? 'Standard business pages',
                category: prior?.category ?? 'Estimate Defaults',
                description: prior?.description ?? '',
                archived: false,
                kind: 'proposal',
                preset: 'Studio default',
                approvedStandard: false,
                paymentTerms,
                proposal: { ...draft, contacts: true, optionalServices: true },
              },
            }),
          );
          finish();
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setBusy(false);
          onBusyChange?.(false);
        }
      }}
    >
      <fieldset className="stack min-w-0" disabled={busy}>
        {draft.sections.map(
          (s, i) =>
            (section === 'standard' || section === s.heading) && (
              <Field key={s.heading} label={s.heading}>
                <Textarea
                  maxLength={4000}
                  rows={3}
                  value={s.text}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      sections: draft.sections.map((row, n) =>
                        i === n ? { ...row, text: e.target.value } : row,
                      ),
                    })
                  }
                />
              </Field>
            ),
        )}
        {showPaymentTerms && (
          <section
            className="stack border-t border-line pt-3"
            aria-label="Default payment milestones"
          >
            {section === 'standard' && (
              <h4 className="font-semibold">Default payment milestones</h4>
            )}
            <p className="text-sm text-muted">
              Set expected payments for new estimates. Save and approve the
              schedule to use it. Clients can pay early or in parts.
            </p>
            {prior?.paymentTerms?.length ? (
              <Button
                type="button"
                className="btn justify-self-start"
                onClick={() => setPaymentTerms(suggestedSchedule())}
              >
                Use 10% / 50% / 40% preset
              </Button>
            ) : null}
            {paymentTerms.map((term, index) => (
              <div key={term.id} className="structured-row">
                <div className="structured-grid">
                  <Field label={`Default milestone ${index + 1} name`}>
                    <Input
                      required
                      maxLength={160}
                      value={term.name}
                      onChange={(e) =>
                        updateTerm(term.id, { name: e.target.value })
                      }
                    />
                  </Field>
                  <Num
                    label={`Default milestone ${index + 1} (%)`}
                    value={term.value}
                    scale={100}
                    min={0.01}
                    max={100}
                    change={(value) =>
                      updateTerm(term.id, { value: value ?? 0 })
                    }
                  />
                  <Choice
                    label={`Default milestone ${index + 1} trigger`}
                    value={term.paymentTrigger}
                    choices={
                      Object.entries({
                        ...estimatePaymentTriggers,
                        'event-end':
                          'After completion of all scheduled functions',
                      }) as [DefaultPaymentTerm['paymentTrigger'], string][]
                    }
                    change={(paymentTrigger) =>
                      updateTerm(term.id, { paymentTrigger })
                    }
                  />
                </div>
                <Button
                  type="button"
                  onClick={() =>
                    setPaymentTerms((terms) =>
                      terms.filter((row) => row.id !== term.id),
                    )
                  }
                >
                  Remove milestone
                </Button>
              </div>
            ))}
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                disabled={paymentTerms.length >= 24}
                onClick={() =>
                  setPaymentTerms((terms) => [
                    ...terms,
                    {
                      id: uid(),
                      name: '',
                      value: 0,
                      paymentTrigger: 'booking',
                    },
                  ])
                }
              >
                Add default milestone
              </Button>
              <p className="text-sm text-muted" aria-live="polite">
                {paymentTotal / 100}% allocated · 100% required
              </p>
            </div>
          </section>
        )}
        {(section === 'standard' || section === 'social-links') && (
          <div className="structured-grid">
            {(
              [
                ['instagram', 'Instagram'],
                ['youtube', 'YouTube'],
                ['maps', 'Google Maps'],
              ] as const
            ).map(([key, label]) => (
              <Field label={label} key={key}>
                <Input
                  type="url"
                  pattern="https://.+"
                  placeholder="https://"
                  maxLength={400}
                  value={draft[key] ?? ''}
                  onChange={(e) =>
                    setDraft({ ...draft, [key]: e.target.value || undefined })
                  }
                />
              </Field>
            ))}
          </div>
        )}
        <p className="text-sm text-muted">
          Social links are optional. Edits require owner approval before they
          can appear on new quotations.
        </p>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <Button
          className="btn primary"
          disabled={
            (showPaymentTerms && !schedulesValid) ||
            (prior?.approvedStandard && !dirty)
          }
        >
          {busy
            ? 'Saving…'
            : section === 'standard'
              ? 'Save standard pages'
              : 'Save section'}
        </Button>
      </fieldset>
    </form>
  );
}

export function EstimateDefaults({
  direct = false,
  onApproved,
  onBusyChange,
  onDirtyChange,
}: {
  direct?: boolean;
  onApproved?: () => void;
  onBusyChange?: (busy: boolean) => void;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const [data, setData] = useState<{
    items: CatalogEntry[];
    defaults: Defaults;
  }>();
  const [edit, setEdit] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [generation, reload] = useState(0);
  const [approvalError, setApprovalError] = useState('');
  const [approving, setApproving] = useState(false);
  const [showRates, setShowRates] = useState(false);
  const setupRef = useRef<HTMLDivElement>(null);
  const checklistRef = useRef<HTMLDivElement>(null);
  const positioned = useRef(false);
  useEffect(() => {
    if (!direct || !data || positioned.current) return;
    const frame = requestAnimationFrame(() => {
      if (!checklistRef.current) return;
      checklistRef.current.focus({ preventScroll: true });
      checklistRef.current.scrollIntoView({ block: 'start' });
      positioned.current = true;
    });
    return () => cancelAnimationFrame(frame);
  }, [direct, data]);
  useEffect(() => {
    const abort = new AbortController();
    async function load() {
      const read = () =>
        structuredRequest<{ items: CatalogEntry[] }>(
          'catalog',
          undefined,
          abort.signal,
        );
      let catalogue = await read();
      if (
        !catalogue.items.some((item) => item.value.kind === 'service') &&
        !abort.signal.aborted
      ) {
        try {
          await structuredRequest<Result>(
            'defaults/rate-card',
            { requestId: uid(), revision: 0, initialize: true },
            abort.signal,
          );
        } catch (error) {
          catalogue = await read();
          if (!catalogue.items.some((item) => item.value.kind === 'service'))
            throw error;
        }
        catalogue = await read();
      }
      return [
        catalogue,
        await structuredRequest<Defaults>('defaults', undefined, abort.signal),
      ] as const;
    }
    void load()
      .then(([{ items }, defaults]) => {
        if (!abort.signal.aborted) setData({ items, defaults });
      })
      .catch((e) => {
        if (!abort.signal.aborted) setError(e.message);
      });
    return () => abort.abort();
  }, [generation]);
  if (error)
    return (
      <div role="alert">
        <p>{error}</p>
        <Button
          onClick={() => {
            setError('');
            reload((v) => v + 1);
          }}
        >
          Retry
        </Button>
      </div>
    );
  if (!data) return <p role="status">Loading defaults…</p>;
  const { items, defaults } = data;
  const entry = items.find(
    (e) =>
      e.value.kind === 'proposal' &&
      e.value.preset === 'Studio default' &&
      !e.value.archived,
  );
  const requirementLabel: Record<string, string> = {
    'Booking and payment': 'Booking and payment terms',
    'Thank you': 'Thank-you message',
    'rate-card': 'Additional services rate card',
    'payment-terms': 'Default payment milestones',
    'social-links': 'Studio social media links',
    'owner-approval': 'Owner approval',
  };
  const requirements = defaults.requirements;
  const completed = requirements.filter((item) => item.complete).length;
  const readyToApprove = requirements.every(
    (item) => item.id === 'owner-approval' || item.complete,
  );
  async function approve() {
    if (
      !entry ||
      !readyToApprove ||
      approving ||
      entry.value.kind !== 'proposal'
    )
      return;
    setApproving(true);
    onBusyChange?.(true);
    setApprovalError('');
    try {
      await structuredRequest<Result>('defaults', {
        requestId: uid(),
        id: entry.id,
        revision: entry.revision,
        value: { ...entry.value, approvedStandard: true },
      });
      finish('Estimate Defaults approved.');
      onApproved?.();
    } catch (e) {
      setApprovalError((e as Error).message);
    } finally {
      setApproving(false);
      onBusyChange?.(false);
    }
  }
  function finish(message = 'Estimate defaults saved.') {
    onDirtyChange?.(false);
    setData(undefined);
    setMessage(message);
    setEdit('');
    reload((v) => v + 1);
  }
  function start(value: string) {
    onDirtyChange?.(false);
    setMessage('');
    setEdit(value);
    if (value) requestAnimationFrame(() => setupRef.current?.focus());
  }
  if (showRates)
    return (
      <RateCard
        catalog={items}
        onClose={() => {
          setShowRates(false);
          requestAnimationFrame(() => checklistRef.current?.focus());
        }}
        onChanged={() => reload((v) => v + 1)}
      />
    );
  return (
    <div className="stack min-w-0" ref={setupRef} tabIndex={-1}>
      <p className="text-sm text-muted">
        New quotations use these terms and rates. Optional services are priced
        separately.
      </p>
      {approvalError && <p role="alert">{approvalError}</p>}
      {message && <p role="status">{message}</p>}
      {edit ? (
        <>
          <div className="flex items-center justify-between">
            <h3>
              {edit === 'standard'
                ? 'Standard wording and links'
                : (requirementLabel[edit] ?? edit)}
            </h3>
            <Button type="button" onClick={() => start('')}>
              Cancel
            </Button>
          </div>
          <StandardEditor
            section={edit}
            entry={entry}
            defaults={defaults}
            finish={finish}
            onBusyChange={onBusyChange}
            onDirtyChange={onDirtyChange}
          />
        </>
      ) : (
        <>
          <div className="stack scroll-mt-24" ref={checklistRef} tabIndex={-1}>
            <div>
              <h3 className="font-semibold">Quotation setup checklist</h3>
              <p role="status" className="text-sm text-muted">
                {completed} of {requirements.length} sections completed
              </p>
              <progress
                aria-label="Quotation setup progress"
                max={requirements.length}
                value={completed}
                className="quotation-setup-progress"
              />
            </div>
            <ul className="divide-y divide-line border-y border-line">
              {requirements.map(({ id, complete }) => {
                const label = requirementLabel[id] ?? id;
                return (
                  <li
                    key={id}
                    className="flex flex-wrap items-center justify-between gap-2 px-1 py-2 text-sm"
                  >
                    <span className="font-medium">{label}</span>
                    <span className="flex flex-wrap items-center gap-2">
                      <span
                        className={
                          'inline-flex items-center gap-1 text-xs ' +
                          (complete ? 'text-success' : 'text-muted')
                        }
                      >
                        <WorkspaceIcon
                          name={complete ? 'success' : 'clock'}
                          className="size-4"
                        />
                        {complete ? 'Complete' : 'Incomplete'}
                      </span>
                      {id === 'owner-approval' ? (
                        !complete && (
                          <Button
                            type="button"
                            disabled={!readyToApprove || approving}
                            onClick={() => void approve()}
                          >
                            {approving
                              ? 'Approving…'
                              : 'Approve Estimate Defaults'}
                          </Button>
                        )
                      ) : (
                        <Button
                          type="button"
                          aria-label={
                            (complete ? 'Edit ' : 'Configure ') + label
                          }
                          onClick={() => {
                            if (id === 'rate-card') setShowRates(true);
                            else start(id);
                          }}
                        >
                          {complete ? 'Edit' : 'Configure'}
                        </Button>
                      )}
                    </span>
                  </li>
                );
              })}
              <li className="flex flex-wrap items-center justify-between gap-2 px-1 py-2 text-sm">
                <span>
                  Studio social media links{' '}
                  <span className="ml-1 text-xs text-muted">Optional</span>
                </span>
                <Button
                  type="button"
                  aria-label="Edit studio social media links"
                  onClick={() => start('social-links')}
                >
                  Edit
                </Button>
              </li>
            </ul>
          </div>
          <div className="structured-actions">
            <Button
              type="button"
              className="btn primary"
              onClick={() => start('standard')}
            >
              Edit standard pages
            </Button>
          </div>
          <details>
            <summary className="cursor-pointer text-sm font-semibold">
              Preview standard pages
            </summary>
            <EstimateStandard value={defaults.standard} />
          </details>
        </>
      )}
    </div>
  );
}
