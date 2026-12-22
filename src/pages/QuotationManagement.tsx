import { useAccount } from '../data/account';
import { useConfirmation } from '../data/confirmation';
import { useStudio } from '../data/store';
import {
  DefaultsWarning,
  useEstimateDefaults,
} from '../components/EstimateStandard';
import { BookingOperations } from './BookingOperations';
import { useEffect, useState } from 'react';
import { studioRequest } from '../data/api';
import { money, uid } from '../data/model';
import { topics, type Version } from '../data/structuredEstimate';
import { Button, Checkbox, Input } from '../components/controls/Fields';
import { Field, Panel } from '../components/ui';
import {
  Choice,
  Num,
  Section,
  Text,
  dueText,
} from '../components/StructuredScope';

type Configuration = {
  legalName?: string;
  taxApproval?: string;
  taxStatement?: string;
  policyApproval?: string;
  approved: boolean;
  studioName: string;
  timezone: string;
  validityDays: number | null;
  requiredTopics: (typeof topics)[number][];
  phone: string;
  whatsapp: string;
  email: string;
  website: string;
  managerIssue: boolean;
  offlineAcceptance: boolean;
};
type Issue = {
  version: number;
  number?: string;
  state: string;
  artifact?: string;
  expiry: string;
  checksum: string;
  pdfChecksum?: string;
  active: boolean;
  sentAt?: string;
  viewedAt?: string;
  milestones: { name: string; amountPaise: number; due: string }[];
};
type Detail = {
  enabled: boolean;
  authorized: boolean;
  approved: boolean;
  validityDays: number | null;
  offlineEnabled: boolean;
  accepted: boolean;
  issues: Issue[];
  activity: {
    version: number;
    type: string;
    timestamp: string;
    message?: string;
  }[];
  acceptance?: {
    version: number;
    acceptedAt: string;
    method: string;
    actor: string;
  };
};
export const quotationStateLabels: Record<string, string> = {
  pending: 'Issuance pending',
  issued: 'Issued',
  accepted: 'Accepted',
  'revision-requested': 'Revision requested',
  expired: 'Expired',
  declined: 'Declined',
  superseded: 'Superseded',
  revoked: 'Revoked',
  unavailable: 'Archived PDF unavailable',
  'issuance-pending': 'Issue requested',
  'pdf-ready': 'Authoritative PDF ready',
  'access-revoked': 'Client access revoked',
  'link-created': 'Link generated or rotated',
  sent: 'Marked sent',
  viewed: 'Viewed by client',
};
const api = <T,>(path: string, body?: object, signal?: AbortSignal) =>
  studioRequest<T>('quotations/' + path, body, signal);
const message = (cause: unknown) =>
  cause instanceof Error ? cause.message : 'Quotation request failed.';
const time = (value: string) => new Date(value).toLocaleString();

export function useQuotationsEnabled() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    void api<{ enabled: boolean }>('status', undefined, abort.signal)
      .then((result) => {
        if (!abort.signal.aborted) setEnabled(result.enabled);
      })
      .catch(() => {});
    return () => abort.abort();
  }, []);
  return enabled;
}
export function useQuotationStates() {
  const [states, setStates] = useState<Record<string, string>>({});
  useEffect(() => {
    const abort = new AbortController();
    const refresh = () => {
      void api<Record<string, string>>('states', undefined, abort.signal)
        .then((result) => {
          if (!abort.signal.aborted) setStates(result);
        })
        .catch(() => {});
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      abort.abort();
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return states;
}

function Toggle({
  label,
  value,
  change,
}: {
  label: string;
  value: boolean;
  change: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-start gap-2">
      <Checkbox
        checked={value}
        onChange={(event) => change(event.target.checked)}
      />{' '}
      {label}
    </label>
  );
}
export function QuotationConfiguration({
  onApproved,
  taxFirst = false,
  onDirtyChange,
  onBusyChange,
}: {
  onApproved?: () => void;
  taxFirst?: boolean;
  onDirtyChange?: (dirty: boolean) => void;
  onBusyChange?: (busy: boolean) => void;
} = {}) {
  const [config, setConfig] = useState<{
    revision: number;
    value: Configuration;
    pending?: string[];
  }>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [attempt, retry] = useState(0);
  const [reviewed, setReviewed] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    void api<{ revision: number; value: Configuration; pending?: string[] }>(
      'settings',
      undefined,
      abort.signal,
    )
      .then((result) => {
        if (!abort.signal.aborted) setConfig(result);
      })
      .catch((cause) => {
        if (!abort.signal.aborted) setError(message(cause));
      });
    return () => abort.abort();
  }, [attempt]);
  if (!config)
    return (
      <div className="stack">
        <p role={error ? 'alert' : 'status'}>
          {error || 'Loading quotation settings…'}
        </p>
        {error && (
          <Button
            type="button"
            onClick={() => {
              setError('');
              retry((n) => n + 1);
            }}
          >
            Retry
          </Button>
        )}
      </div>
    );
  const { revision, value } = config;
  function set(patch: Partial<Configuration>) {
    setConfig(
      (current) =>
        current && {
          ...current,
          value: { ...current.value, approved: false, ...patch },
        },
    );
    setSaved(false);
    setReviewed(false);
    onDirtyChange?.(true);
  }
  async function submit(approve = value.approved) {
    if (busy) return;
    setBusy(true);
    onBusyChange?.(true);
    setError('');
    try {
      setConfig(
        await api('settings', {
          revision,
          value: { ...value, approved: approve },
        }),
      );
      setSaved(true);
      onDirtyChange?.(false);
      if (approve) onApproved?.();
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  }
  if (onApproved) {
    const contactFields = (
      <section className="stack" aria-label="Business and contact details">
        <h3 className="font-semibold">Business &amp; contact details</h3>
        <div className="structured-grid">
          <Text
            label="Studio name"
            required
            value={value.studioName}
            change={(studioName) => set({ studioName })}
          />
          <Text
            label="Legal business name"
            value={value.legalName ?? ''}
            change={(legalName) => set({ legalName })}
          />
          <Text
            label="Studio phone"
            value={value.phone}
            change={(phone) => set({ phone })}
          />
          <Text
            label="Studio email"
            value={value.email}
            change={(email) => set({ email })}
          />
          <Text
            label="Studio WhatsApp number"
            value={value.whatsapp}
            change={(whatsapp) => set({ whatsapp })}
          />
          <Text
            label="Official website"
            value={value.website}
            change={(website) => set({ website })}
          />
        </div>
        {!(
          value.phone.trim() ||
          value.email.trim() ||
          value.whatsapp.trim()
        ) && (
          <p className="text-sm text-muted">
            Add at least one verified contact clients can use.
          </p>
        )}
      </section>
    );
    const taxFields = (
      <section className="stack" aria-label="Tax policy">
        <h3 className="font-semibold">Tax policy</h3>
        <Text
          label="Tax wording for clients"
          value={value.taxStatement ?? ''}
          multiline
          change={(taxStatement) => set({ taxStatement, taxApproval: '' })}
        />
        <Text
          label="Accountant approval reference (private)"
          value={value.taxApproval ?? ''}
          change={(taxApproval) => set({ taxApproval })}
        />
        <p className="text-sm text-muted">
          Use the exact wording your accountant approved. This wording does not
          calculate tax or change prices.
        </p>
      </section>
    );
    return (
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          if (reviewed) void submit(true);
        }}
      >
        <fieldset className="stack" disabled={busy}>
          {taxFirst ? (
            <>
              {taxFields}
              {contactFields}
            </>
          ) : (
            <>
              {contactFields}
              {taxFields}
            </>
          )}
          <label className="package-check">
            <input
              type="checkbox"
              checked={reviewed}
              onChange={(event) => setReviewed(event.target.checked)}
            />
            I verified these business and contact details and any tax wording
            entered.
          </label>
          <div>
            <Button
              className="btn primary"
              disabled={
                !reviewed ||
                !(
                  value.phone.trim() ||
                  value.email.trim() ||
                  value.whatsapp.trim()
                ) ||
                Boolean(value.taxStatement?.trim()) !==
                  Boolean(value.taxApproval?.trim()) ||
                (taxFirst && !value.taxStatement?.trim())
              }
            >
              {busy ? 'Saving…' : 'Save & Approve'}
            </Button>
          </div>
        </fieldset>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
      </form>
    );
  }
  return (
    <Panel title="Quotation policy and access">
      <p className="text-muted">
        Editing settings clears the local approval checkbox. Use signed
        references to track owner and accountant decisions.
      </p>
      {!!config.pending?.length && (
        <details className="structured-row">
          <summary>
            Pending approval items in saved revision {config.revision}
          </summary>
          <ul className="structured-list">
            {config.pending.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </details>
      )}
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <fieldset className="stack" disabled={busy}>
          <div className="structured-grid">
            <Text
              label="Display studio name"
              value={value.studioName}
              change={(studioName) => set({ studioName })}
              required
            />
            <Text
              label="Legal studio identity for future quotations"
              value={value.legalName || ''}
              change={(legalName) => set({ legalName })}
            />
            <Text
              label="Private accountant approval reference"
              value={value.taxApproval || ''}
              change={(taxApproval) => set({ taxApproval })}
            />
            <Text
              label="Studio timezone"
              value={value.timezone}
              change={(timezone) => set({ timezone })}
              required
            />
            <Num
              label="Approved validity days"
              value={value.validityDays ?? undefined}
              change={(days) => set({ validityDays: days ?? null })}
              min={1}
              max={90}
              optional
            />
            <Text
              label="Approved client-facing tax statement (no automatic tax calculation)"
              value={value.taxStatement || ''}
              change={(taxStatement) => set({ taxStatement, taxApproval: '' })}
            />
            <Text
              label="Private policy approval reference"
              value={value.policyApproval || ''}
              change={(policyApproval) => set({ policyApproval })}
            />
            <Text
              label="Studio phone"
              value={value.phone}
              change={(phone) => set({ phone })}
            />
            <Text
              label="Studio WhatsApp number"
              value={value.whatsapp}
              change={(whatsapp) => set({ whatsapp })}
            />
            <Text
              label="Studio email"
              value={value.email}
              change={(email) => set({ email })}
            />
            <Text
              label="Approved website URL"
              value={value.website}
              change={(website) => set({ website })}
            />
          </div>
          <p className="text-muted">
            Leave default validity blank to require an explicit window on every
            quote. The proposed 15 days takes effect only if entered and
            approved.
          </p>
          <Section title="Required approved policy topics">
            {topics.map((topic) => (
              <Toggle
                key={topic}
                label={topic}
                value={value.requiredTopics.includes(topic)}
                change={(checked) =>
                  set({
                    requiredTopics: checked
                      ? [...value.requiredTopics, topic]
                      : value.requiredTopics.filter((item) => item !== topic),
                  })
                }
              />
            ))}
          </Section>
          <Toggle
            label="Authorize managers to issue and share quotations"
            value={value.managerIssue}
            change={(managerIssue) => set({ managerIssue })}
          />
          <Toggle
            label="Authorize evidence-based offline acceptance by the owner"
            value={value.offlineAcceptance}
            change={(offlineAcceptance) => set({ offlineAcceptance })}
          />
          <Toggle
            label="Approve these quotation settings for use"
            value={value.approved}
            change={(approved) => set({ approved })}
          />
          <div>
            <Button className="btn primary">Save quotation settings</Button>
          </div>
        </fieldset>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        {saved && <p role="status">Quotation settings saved.</p>}
      </form>
      <HistoricalReview />
    </Panel>
  );
}

function archivedDownload(quoteId: string, issue: Issue) {
  const base = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
  const url =
    location.hostname === 'localhost' && base === 'http://localhost:3001/api'
      ? '/api'
      : base;
  return (
    url + '/workspace/quotations/' + quoteId + '/' + issue.version + '/pdf'
  );
}

export function QuotationManagement({
  saved,
  onAccepted,
  currentVersion,
}: {
  saved: Version;
  onAccepted: (accepted: boolean) => void;
  currentVersion?: number;
}) {
  const enabled = useQuotationsEnabled();
  const confirm = useConfirmation();
  const { notify } = useAccount();
  const { refresh: refreshWorkspace } = useStudio();
  const defaults = useEstimateDefaults(undefined, enabled === true);
  const [detail, setDetail] = useState<Detail>();
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [reload, refresh] = useState(0);
  const [link, setLink] = useState('');
  const [preview, setPreview] = useState<{ key: string; html: string }>();
  const [validated, setValidated] = useState<{
    key: string;
    requestId: string;
  }>();
  const [issuedFor, setIssuedFor] = useState(saved.client.name);
  const [address, setAddress] = useState('');
  const [validityDays, setValidity] = useState<number>();
  const [exceptionReason, exception] = useState('');
  const [disclosure, setDisclosure] = useState('');
  const [exclusions, setExclusions] = useState('');
  const [policiesReviewed, review] = useState(false);
  const [confirmedVersion, confirmTimelines] = useState<string>();
  const revisionKey = saved.quoteId + ':' + saved.version;
  const deadlines = saved.estimate.showDeliveryTimelines
    ? saved.estimate.deliverables.filter((item) => item.deadline)
    : [];
  const needsConfirmation =
    deadlines.length > 0 && confirmedVersion !== revisionKey;
  const [supersede, setSupersede] = useState(false);
  const [offline, setOffline] = useState(false);
  const [offlineMethod, setOfflineMethod] = useState('in-person');
  const [identity, setIdentity] = useState('');
  const [date, setDate] = useState('');
  const [reference, setReference] = useState('');
  const [reason, setReason] = useState('');
  useEffect(() => {
    if (!enabled) return;
    const abort = new AbortController();
    let timer: number | undefined;
    const load = () => {
      void api<Detail>(saved.quoteId, undefined, abort.signal)
        .then((result) => {
          if (abort.signal.aborted) return;
          setDetail(result);
          if (
            result.issues.some(
              (item) =>
                item.artifact === 'pending' || item.artifact === 'processing',
            )
          )
            timer = window.setTimeout(load, 1200);
        })
        .catch((cause) => {
          if (!abort.signal.aborted) setError(message(cause));
        });
    };
    load();
    return () => {
      abort.abort();
      window.clearTimeout(timer);
    };
  }, [enabled, saved.quoteId, reload]);
  useEffect(() => {
    onAccepted(detail?.accepted ?? false);
  }, [detail?.accepted, onAccepted]);
  if (!enabled) return null;
  const selected = detail?.issues.find(
    (item) => item.version === saved.version,
  );
  const active = detail?.issues.find((item) => item.active);
  const input = {
    quoteId: saved.quoteId,
    version: saved.version,
    issuedFor,
    verificationAddress: address,
    validityDays,
    exceptionReason,
    disclosure,
    exclusions,
    policiesReviewed,
    ...(deadlines.length &&
      !needsConfirmation && { deliveryTimelinesConfirmed: true }),
    supersede,
  };
  const fingerprint = JSON.stringify(input);
  const canIssue =
    detail?.authorized &&
    detail.approved &&
    defaults.data?.missing.length === 0 &&
    !detail.accepted &&
    !selected &&
    saved.version === currentVersion;
  const scope = { quoteId: saved.quoteId, version: saved.version };
  async function run(work: () => Promise<void>, inConfirmation = false) {
    setError('');
    setNote('');
    setBusy(true);
    try {
      await work();
    } catch (cause) {
      if (inConfirmation) throw cause;
      setError(message(cause));
    } finally {
      setBusy(false);
      refresh((n) => n + 1);
    }
  }
  const text =
    'Shree Capture quotation ' +
    (selected?.number || saved.number || '') +
    ' · Revision ' +
    saved.version +
    '\n' +
    link;
  return (
    <>
      {detail?.acceptance && (
        <BookingOperations
          quoteId={saved.quoteId}
          version={detail.acceptance.version}
        />
      )}
      <Panel title="Quotation issuance and client activity">
        <div className="stack">
          {!detail && !error && <p role="status">Checking quotation status…</p>}
          {detail?.accepted && (
            <p role="status">
              This revision is accepted. Commercial changes require an
              amendment.
            </p>
          )}
          {detail &&
            !selected &&
            !detail.accepted &&
            (defaults.data?.missing.length ? (
              <DefaultsWarning />
            ) : defaults.error ? (
              <p role="status">{defaults.error}</p>
            ) : null)}
          {detail && !detail.approved && (
            <p>Approve the quotation settings before issuing.</p>
          )}
          {detail?.issues.length ? (
            <ul className="structured-list">
              {detail.issues.map((item) => (
                <li key={item.version}>
                  <strong>
                    {item.number && item.number + ' · '}V{item.version} ·{' '}
                    {quotationStateLabels[item.state] ?? item.state}
                  </strong>{' '}
                  · PDF {item.artifact}
                  {' · expires ' + time(item.expiry)}
                  {item.viewedAt && ' · viewed ' + time(item.viewedAt)}
                  {item.sentAt && ' · sent ' + time(item.sentAt)}
                  {item.artifact === 'ready' && detail.authorized && (
                    <>
                      {' · '}
                      <a
                        className="text-accent"
                        href={archivedDownload(saved.quoteId, item)}
                      >
                        Archived PDF V{item.version}
                      </a>
                    </>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
          {selected && selected.milestones.length > 0 && (
            <p>
              First agreed instalment · {selected.milestones[0].name} ·{' '}
              {money(selected.milestones[0].amountPaise / 100)} ·{' '}
              {selected.milestones[0].due}
            </p>
          )}
          {canIssue && (
            <Section title="Validate and issue this revision">
              <form
                className="stack"
                onSubmit={(event) => {
                  event.preventDefault();
                  void run(async () => {
                    const requestId =
                      validated?.key === fingerprint
                        ? validated.requestId
                        : uid();
                    const result = await api<{
                      previewHtml: string;
                      checks: {
                        field: string;
                        severity: string;
                        message: string;
                      }[];
                    }>('preview', { ...input, requestId });
                    setPreview({ key: fingerprint, html: result.previewHtml });
                    if (result.checks.length) {
                      setNote(
                        result.checks
                          .map(
                            (x) =>
                              x.severity + ' · ' + x.field + ' — ' + x.message,
                          )
                          .join(' '),
                      );
                      setValidated(
                        result.checks.some((x) => x.severity === 'error') ||
                          !exceptionReason.trim()
                          ? undefined
                          : { key: fingerprint, requestId },
                      );
                      return;
                    }
                    setValidated({ key: fingerprint, requestId });
                    setNote(
                      'Quotation validated. Review the saved staff preview before issuing.',
                    );
                  });
                }}
              >
                <fieldset className="stack" disabled={busy}>
                  <div className="structured-grid">
                    <Text
                      label="Recipient identity"
                      value={issuedFor}
                      required
                      change={setIssuedFor}
                    />
                    <Field label="Verified recipient email">
                      <Input
                        type="email"
                        value={address}
                        required
                        onChange={(event) => setAddress(event.target.value)}
                      />
                    </Field>
                    <Num
                      label={
                        'Offer validity days' +
                        (detail.validityDays
                          ? ' (approved default ' + detail.validityDays + ')'
                          : '')
                      }
                      value={validityDays}
                      min={1}
                      max={90}
                      optional={!!detail.validityDays}
                      change={setValidity}
                    />
                  </div>
                  <Text
                    label="Client-visible notes and tentative details"
                    value={disclosure}
                    change={setDisclosure}
                    multiline
                  />
                  <Text
                    label="Owner exception reason for warnings (private)"
                    value={exceptionReason}
                    change={exception}
                  />
                  <Text
                    label="Client-visible exclusions"
                    value={exclusions}
                    change={setExclusions}
                    multiline
                  />
                  {!!deadlines.length && (
                    <div className="stack">
                      {deadlines.map((item) => (
                        <p key={item.id}>
                          {item.name} ·{' '}
                          {dueText(
                            item.deadline,
                            saved.estimate.events,
                            saved.estimate.deliverables,
                          )}
                        </p>
                      ))}
                      <Toggle
                        label="I confirm these delivery commitments for the client"
                        value={!needsConfirmation}
                        change={(checked) =>
                          confirmTimelines(checked ? revisionKey : undefined)
                        }
                      />
                    </div>
                  )}
                  <Toggle
                    label="I reviewed and approve the exact terms and client-visible content for issuance"
                    value={policiesReviewed}
                    change={review}
                  />
                  {active && (
                    <Toggle
                      label={'Supersede issued revision V' + active.version}
                      value={supersede}
                      change={setSupersede}
                    />
                  )}
                  <div className="structured-actions">
                    <Button
                      className="btn"
                      disabled={!policiesReviewed || needsConfirmation}
                    >
                      Validate quotation
                    </Button>
                    {preview?.key === fingerprint && (
                      <iframe
                        sandbox=""
                        title="Client proposal preview"
                        className="h-[65vh] w-full rounded-lg bg-white"
                        srcDoc={preview.html}
                      />
                    )}
                    {validated?.key === fingerprint && (
                      <Button
                        className="btn primary"
                        type="button"
                        onClick={() =>
                          void run(async () => {
                            await api('issue', {
                              ...input,
                              requestId: validated.requestId,
                            });
                            refreshWorkspace();
                            setNote(
                              'Quotation issued for rendering. Sharing is available after the PDF is verified.',
                            );
                          })
                        }
                      >
                        Issue quotation
                      </Button>
                    )}
                  </div>
                </fieldset>
              </form>
            </Section>
          )}
          {selected && detail?.authorized && (
            <div className="structured-actions">
              {['failed', 'pending', 'processing'].includes(
                selected.artifact ?? '',
              ) && (
                <Button
                  className="btn"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await api('action', { ...scope, action: 'retry' });
                      setNote('PDF recovery requested.');
                    })
                  }
                >
                  Retry PDF generation
                </Button>
              )}
              {selected.artifact === 'damaged' && (
                <Button
                  className="btn"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await api('action', { ...scope, action: 'repair' });
                      setNote('Original archive verified.');
                    })
                  }
                >
                  Reconcile restored PDF
                </Button>
              )}
              {selected.artifact === 'ready' &&
                (selected.state === 'issued' ||
                  selected.state === 'accepted') && (
                  <Button
                    className="btn primary"
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        const result = await api<{ url: string }>('share', {
                          ...scope,
                          readOnly: selected.state === 'accepted',
                        });
                        setLink(result.url);
                        setNote(
                          'Private link generated. Previous links for this revision were revoked.',
                        );
                      })
                    }
                  >
                    {selected.state === 'accepted'
                      ? 'Generate accepted agreement link'
                      : 'Generate or rotate secure link'}
                  </Button>
                )}
              {selected.state === 'issued' && (
                <Button
                  className="btn"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await api('action', { ...scope, action: 'sent' });
                      setNote('Marked sent.');
                    })
                  }
                >
                  Mark sent
                </Button>
              )}
              {!['revoked', 'expired', 'superseded'].includes(
                selected.state,
              ) && (
                <Button
                  className="btn"
                  disabled={busy}
                  onClick={() =>
                    confirm({
                      title: 'Revoke quotation access?',
                      description:
                        'Existing client links for this quotation revision will stop working.',
                      confirmLabel: 'Revoke access',
                      busyLabel: 'Revoking access…',
                      icon: 'lock',
                      danger: true,
                      details: [
                        { label: 'Client', value: saved.client.name },
                        {
                          label: 'Quotation',
                          value:
                            selected.number ||
                            saved.number ||
                            'Revision ' + saved.version,
                        },
                        { label: 'Revision', value: saved.version },
                      ],
                      onConfirm: () =>
                        run(async () => {
                          await api('action', { ...scope, action: 'revoke' });
                          setLink('');
                          notify({
                            kind: 'success',
                            text: 'Client access revoked.',
                          });
                        }, true),
                    })
                  }
                >
                  Revoke client access
                </Button>
              )}
              {detail.offlineEnabled && selected.state === 'issued' && (
                <Button className="btn" onClick={() => setOffline(!offline)}>
                  Record offline acceptance
                </Button>
              )}
            </div>
          )}
          {link && (
            <div className="stack">
              <Field label="Private quotation link">
                <Input readOnly value={link} />
              </Field>
              <div className="structured-actions">
                <Button
                  className="btn"
                  onClick={() =>
                    void navigator.clipboard
                      .writeText(link)
                      .then(() => setNote('Link copied.'))
                      .catch(() =>
                        setNote('Select the link field and copy it manually.'),
                      )
                  }
                >
                  Copy secure client link
                </Button>
                <a
                  className="btn"
                  href={'https://wa.me/?text=' + encodeURIComponent(text)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open WhatsApp draft
                </a>
              </div>
            </div>
          )}
          {offline &&
            selected?.state === 'issued' &&
            detail?.offlineEnabled && (
              <form
                className="stack"
                onSubmit={(event) => {
                  event.preventDefault();
                  const requestId = uid();
                  confirm({
                    title: 'Record offline acceptance?',
                    description:
                      'Save the acceptance evidence against this exact revision. Booking confirmation is a separate step.',
                    confirmLabel: 'Record acceptance',
                    busyLabel: 'Recording acceptance…',
                    icon: 'check',
                    details: [
                      { label: 'Client identity', value: identity },
                      { label: 'Revision', value: saved.version },
                      { label: 'Method', value: offlineMethod },
                      {
                        label: 'Accepted at',
                        value: time(new Date(date).toISOString()),
                      },
                    ],
                    onConfirm: () =>
                      run(async () => {
                        await api('offline', {
                          ...scope,
                          requestId,
                          identity,
                          method: offlineMethod,
                          acceptedAt: new Date(date).toISOString(),
                          reference,
                          reason,
                          checksum: selected.checksum,
                        });
                        setOffline(false);
                        notify({
                          kind: 'success',
                          text: 'Offline acceptance recorded.',
                        });
                      }, true),
                  });
                }}
              >
                <div className="structured-grid">
                  <Text
                    label="Accepting client identity"
                    value={identity}
                    required
                    change={setIdentity}
                  />
                  <Choice
                    label="Acceptance method"
                    value={offlineMethod}
                    choices={['in-person', 'whatsapp', 'email']}
                    change={setOfflineMethod}
                  />
                  <Field label="Acceptance date and time in your device timezone">
                    <Input
                      type="datetime-local"
                      required
                      value={date}
                      onChange={(event) => setDate(event.target.value)}
                    />
                  </Field>
                  <Text
                    label="Private evidence reference"
                    value={reference}
                    required
                    change={setReference}
                  />
                </div>
                <Text
                  label="Reason and verification notes"
                  value={reason}
                  required
                  change={setReason}
                />
                <div>
                  <Button className="btn primary" disabled={busy}>
                    Save offline acceptance evidence
                  </Button>
                </div>
              </form>
            )}
          {detail?.acceptance && (
            <p>
              Accepted V{detail.acceptance.version} · {detail.acceptance.method}{' '}
              · {time(detail.acceptance.acceptedAt)}
            </p>
          )}
          {!!detail?.activity.length && (
            <Section title="Quotation activity and revision requests">
              <ul className="structured-list">
                {detail.activity.map((item, index) => (
                  <li key={item.timestamp + ':' + index}>
                    V{item.version} ·{' '}
                    {quotationStateLabels[item.type] ?? item.type} ·{' '}
                    {time(item.timestamp)}
                    {item.message && (
                      <p className="whitespace-pre-wrap">{item.message}</p>
                    )}
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {error && (
            <p role="alert" className="text-danger">
              {error}
            </p>
          )}
          {note && <p role="status">{note}</p>}
        </div>
      </Panel>
    </>
  );
}

type HistoricalRow = {
  key: string;
  number: string;
  approved: boolean;
  reasons: string[];
  fingerprint: string;
};
function HistoricalReview() {
  const [rows, setRows] = useState<HistoricalRow[]>([]),
    [next, more] = useState<string | null>(),
    [status, note] = useState(''),
    [busy, lock] = useState(false);
  async function scan(after = '') {
    lock(true);
    try {
      const result = await api<{ items: HistoricalRow[]; next: string | null }>(
        'historical/review?after=' + encodeURIComponent(after),
      );
      setRows(result.items);
      more(result.next);
      note(
        result.items.length
          ? 'Review original documents and independent archive evidence.'
          : 'No missing source hashes on this page.',
      );
    } catch (e) {
      note(message(e));
    } finally {
      lock(false);
    }
  }
  return (
    <details>
      <summary>Historical quotation review</summary>
      <fieldset disabled={busy} className="stack">
        <Button type="button" className="btn" onClick={() => void scan()}>
          Run read-only check
        </Button>
        <p role="status">{status}</p>
        {rows.map((r) => (
          <form
            key={r.key}
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const fields = new FormData(e.currentTarget);
              lock(true);
              try {
                await api('historical/review', {
                  key: r.key,
                  fingerprint: r.fingerprint,
                  reference: fields.get('reference'),
                  decision: fields.get('approve') ? 'approve' : 'defer',
                });
                await scan();
                note('Review recorded. Original PDF and evidence preserved.');
              } catch (cause) {
                note(message(cause));
              } finally {
                lock(false);
              }
            }}
          >
            <strong>
              {r.number} · V{r.key.split(':')[1]} ·{' '}
              {r.approved
                ? 'Reconciled'
                : r.reasons.join(' · ') || 'Eligible for owner review'}
            </strong>
            {!r.approved && (
              <>
                <Field label="Evidence or manual review reference">
                  <Input name="reference" required maxLength={300} />
                </Field>
                {!r.reasons.length && (
                  <label>
                    <input type="checkbox" name="approve" /> I verified the
                    independent records and authorize reconciliation
                  </label>
                )}
                <Button className="btn">
                  Record decision (unchecked defers)
                </Button>
              </>
            )}
          </form>
        ))}
        {next && (
          <Button type="button" className="btn" onClick={() => void scan(next)}>
            Next page
          </Button>
        )}
      </fieldset>
    </details>
  );
}
