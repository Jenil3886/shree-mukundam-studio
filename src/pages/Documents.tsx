import { printNamedDocument } from '../data/documentPrint';
import { PolicyText } from '../components/PolicyText';
import { EstimateStandard } from '../components/EstimateStandard';
import DocumentViewport from '../components/DocumentViewport';
import { DocumentPaper } from '../components/DocumentPaper';
import { DocumentHeader } from '../components/DocumentHeader';
import WorkspaceIcon, {
  type WorkspaceIconName,
} from '../components/WorkspaceIcon';
import { deliverableOptions } from '../data/deliverables';
import { clientFacingAmount, clientFacingRows } from '../data/documentRows';
import { Button } from '../components/controls/Fields';
import { useLayoutEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Action, Heading, Missing } from '../components/ui';
import { studioRequest } from '../data/api';
import { useStudio } from '../data/store';
import { dateLabel, money, type DocumentRecord } from '../data/model';

function documentTitle(doc: DocumentRecord) {
  if (doc.receiptType === 'AdvanceReceipt') return 'Advance Payment Receipt';
  if (doc.receiptType === 'PartialReceipt') return 'Partial Payment Receipt';
  if (doc.receiptType === 'FinalReceipt') return 'Final Payment Receipt';
  return doc.kind === 'Final Bill' && doc.jobId ? 'Editing Invoice' : doc.kind;
}

function FinancialPaper({ d }: { d: DocumentRecord }) {
  const receipt = d.kind === 'Payment Receipt',
    statement = d.kind === 'Client Statement';
  const { data } = useStudio();
  const voided = data.finance?.some((e) => e.type === 'void' && e.doc === d.id);
  return (
    <DocumentPaper className="document-a4-paper mx-auto min-h-[1123px] w-[794px] bg-surface px-12 py-10 text-[13px] leading-relaxed text-ink shadow-md [overflow-wrap:anywhere]">
      <DocumentHeader
        studioName={d.studio.name}
        title={`${voided ? 'VOID · ' : ''}${documentTitle(d)}`}
        number={d.number}
        date={d.issuedOn ?? d.date}
      />
      {d.projectReference && <p className="mt-3 text-sm">Reference · {d.projectReference}</p>}
      <div className="my-6 grid grid-cols-2 gap-6">
        <div>
          <p className="eyebrow">Client</p>
          <h2>{d.client.name}</h2>
          {d.client.phone}
          <p>{d.client.address}</p>
        </div>
        <div className="text-right">
          <strong>{d.studio.name}</strong>
          <p>{d.studio.address}</p>
          {d.studio.email}
        </div>
      </div>
      <h2 className="mb-3">
        {d.deliverables[0] ||
          (receipt ? d.transaction?.kind : 'Account summary')}
      </h2>
      <table className="w-full table-fixed text-left">
        <thead className="bg-surface-muted">
          <tr>
            <th className="p-2">
              {receipt
                ? 'Allocation'
                : statement
                  ? 'Project / transaction'
                  : 'Service'}
            </th>
            {d.jobId && (
              <>
                <th className="w-32 p-2">Quantity</th>
                <th className="w-28 p-2 text-right">Rate</th>
              </>
            )}
            <th className="w-36 p-2 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {clientFacingRows(d.rows).map((r, i) => (
            <tr key={i} className="border-b border-line">
              <td className="px-2 py-1">{r.label}</td>
              {d.jobId && (
                <>
                  <td className="px-2 py-1">
                    {r.units} {r.unit}
                  </td>
                  <td className="px-2 py-1 text-right">
                    {r.rate != null && money(r.rate)}
                  </td>
                </>
              )}
              <td className="px-2 py-1 text-right tabular-nums">
                {money(clientFacingAmount(r.label, r.value))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="break-inside-avoid">
        <section className="mt-5 text-right tabular-nums">
          {d.subtotal != null && <p>Subtotal · {money(d.subtotal)}</p>}
          <strong className="text-lg">
            {statement ? 'Billed' : receipt ? 'Transaction' : 'Invoice total'} ·{' '}
            {money(d.total)}
          </strong>
          {!receipt && (
            <>
              <p>
                {statement ? 'Net received' : 'Applied at issue'} ·{' '}
                {money(d.received)}
              </p>
              {statement && <p>Client advance · {money(d.advance || 0)}</p>}
              <strong>
                Invoice due · {money(d.balance ?? d.total - d.received)}
              </strong>
            </>
          )}
          {d.due && <p>Due by {dateLabel(d.due)}</p>}
          <p className="mt-4 text-left text-muted">{d.note}</p>
        </section>
        <footer className="mt-4 border-t border-line pt-3 text-center text-xs text-muted">
          <strong>{d.studio.name}</strong>
          <p className="whitespace-pre-line">{d.studio.contacts}</p>
        </footer>
      </div>
    </DocumentPaper>
  );
}

function eventTitle(value: string) {
  return value
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\b\p{L}/gu, (letter) => letter.toLocaleUpperCase());
}

function studioContacts(value: string) {
  return value
    .split(/[·\n]+/)
    .map((contact) => contact.trim())
    .filter(Boolean);
}

function eventDateRange(event: DocumentRecord['events'][number]) {
  if (!event.date) return '';
  const endDate =
    event.endDate && event.endDate !== event.date
      ? dateLabel(event.endDate)
      : '';
  return endDate
    ? `${dateLabel(event.date)} – ${endDate}`
    : dateLabel(event.date);
}

function eventTiming(event: DocumentRecord['events'][number]) {
  return [event.start, event.end].filter(Boolean).join(' – ');
}

function serviceIcon(service: string) {
  if (/photograph/i.test(service)) return 'camera' as const;
  if (/video|cinematograph/i.test(service)) return 'video' as const;
  if (/drone/i.test(service)) return 'drone' as const;
  return undefined;
}

const deliverableIcons: Record<
  (typeof deliverableOptions)[number],
  WorkspaceIconName
> = {
  'Highlight Film': 'video',
  'Full Video': 'video',
  'Short Video': 'video',
  'Wedding Cinematic Film': 'video',
  'Raw Data': 'delivery',
  Reels: 'phone',
  'Edited Photos': 'photos',
  'Photo Album': 'photos',
};

function QuotationDeliverables({ items, clientLabels }: { items: string[]; clientLabels?: boolean }) {
  return (
    <ul className="quotation-deliverables mt-2 grid grid-cols-2 gap-x-7 gap-y-2">
      {items.map((item, index) => {
        const prefix = /^(\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+)?)\s+(.+)$/u.exec(
          item,
        );
        const candidate = prefix?.[2] ?? item;
        const kind = deliverableOptions.find(
          (option) =>
            candidate === option || candidate.startsWith(option + ' · '),
        );
        // Keep historical details and custom wording from the issued snapshot.
        const quantity = kind ? prefix?.[1] : undefined;
        const labels = { 'Full Video': 'Full Function Videos', Reels: 'Instagram Reels', 'Edited Photos': 'Edited Photographs', 'Photo Album': 'Wedding Album' };
        const label = kind && clientLabels && kind in labels
          ? labels[kind as keyof typeof labels] + candidate.slice(kind.length)
          : quantity ? candidate : item;
        return (
          <li
            key={index}
            className="flex min-w-0 break-inside-avoid items-baseline gap-2"
          >
            <WorkspaceIcon
              name={kind ? deliverableIcons[kind] : 'delivery'}
              className="relative top-0.5 h-3.5 w-3.5 shrink-0 text-accent"
            />
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {label}
              {quantity && (
                <>
                  {' '}
                  <span className="whitespace-nowrap tabular-nums">
                    × {quantity}
                  </span>
                </>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function A4Document({ document: d }: { document: DocumentRecord }) {
  const { data } = useStudio();
  const voided = data.finance?.some((e) => e.type === 'void' && e.doc === d.id);
  const paperRef = useRef<HTMLElement>(null);
  const [longDocument, setLongDocument] = useState(false);
  useLayoutEffect(() => {
    const paper = paperRef.current;
    if (!paper || d.financial) return;
    const update = () => setLongDocument(paper.offsetHeight > 1124);
    const observer = new ResizeObserver(update);
    observer.observe(paper);
    update();
    void document.fonts.ready.then(update);
    return () => observer.disconnect();
  }, [d.financial, d.id]);
  if (d.financial) return <FinancialPaper d={d} />;
  if (d.kind === 'Expense Voucher') return (
    <DocumentPaper className="document-a4-paper mx-auto min-h-[1123px] w-[794px] bg-surface px-12 py-10 text-ink shadow-md">
      <DocumentHeader studioName={d.studio.name} title={d.kind} number={d.number} date={d.issuedOn ?? d.date} />
      <section className="my-5 grid gap-2 [overflow-wrap:anywhere]">
        <p className="eyebrow">Paid to</p>
        <h2>{d.client.name}</h2>
        {d.projectReference && <p>Reference · {d.projectReference}</p>}
        {d.note && <p>Vendor reference · {d.note}</p>}
      </section>
      <dl className="grid gap-3 border-t border-line pt-4">
        <div><dt>Payment date</dt><dd>{dateLabel(d.date)}</dd></div>
        <div><dt>{d.rows[0]?.label || 'Expense payment'}</dt><dd>{money(d.rows[0]?.value ?? 0)}</dd></div>
        <div><dt>Total payable</dt><dd>{money(d.total)}</dd></div>
        <div><dt>Remaining vendor balance</dt><dd>{money(d.total - d.received)}</dd></div>
      </dl>
    </DocumentPaper>
  );
  const modern = d.templateVersion === 2;
  const estimate = d.kind === 'Estimate / Quotation';
  const newQuotation = estimate && d.standard?.quotationLayout === 1;
  const contactText = estimate ? 'text-[13px] leading-[18px]' : 'text-xs';
  const orderForm = d.kind === 'Booking Order Form';
  const finalBill = d.kind === 'Final Bill';
  const receipt = d.kind === 'Payment Receipt' ? d.transaction : undefined;
  const schedule =
    d.kind === 'Booking Order Form' || d.kind === 'Payment Receipt';
  const terms =
    d.terms ??
    d.note
      .replace(/^Version \d+\s*·\s*/, '')
      .replace(/^Accepted estimate version V\d+\.?\s*/, '');
  const displayTerms = /^Version\s+\d+\s*$/i.test(terms.trim())
    ? ''
    : terms.trim();
  const contacts = (
      <footer className="quotation-footer mt-auto border-t border-focus pt-5">
        <p className="mb-4 font-medium">
          Authorized Signatory · {d.studio.name}
        </p>
        {studioContacts(d.studio.contacts).length > 0 && (
          <div
            className={`grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-4 ${contactText}`}
          >
            {studioContacts(d.studio.contacts).map((contact) => (
              <p className="break-words" key={contact}>
                {contact}
              </p>
            ))}
          </div>
        )}
        {d.studio.email && (
          <p className={`mt-3 ${contactText}`}>{d.studio.email}</p>
        )}
        {d.studio.address && (
          <p className={`mt-1 ${contactText}`}>{d.studio.address}</p>
        )}
      </footer>
  );
  return (
    <DocumentPaper
      paperRef={paperRef}
      className={`document-a4-paper document-a4-flex mx-auto flex min-h-[1123px] w-[794px] flex-col bg-surface px-[52px] pb-12 pt-8 text-[13px] text-ink shadow-md${longDocument ? ' document-a4-multipage' : ''}${newQuotation ? ' quotation-client-layout' : ''}${orderForm && d.issuedOn ? ' numbered-booking-order' : ''}`}
    >
      <DocumentHeader
        studioName={d.studio.name}
        title={`${voided ? 'VOID · ' : ''}${documentTitle(d)}`}
        number={d.number}
        date={d.issuedOn ?? d.date}
        revision={
          modern && estimate ? /Version (\d+)/.exec(d.note)?.[1] : undefined
        }
        validUntil={estimate ? d.validUntil : undefined}
      />
      {d.projectReference && <p className="mt-3 text-xs text-muted">Reference · {d.projectReference}</p>}
      <div className="mt-4 grid grid-cols-[1fr_180px] gap-5">
        <div>
          <p className="eyebrow">{estimate ? 'Prepared for' : 'Client'}</p>
          <h2 className="mt-1 text-xl">{d.client.name}</h2>
          {(d.client.couple || d.client.phone) && (
            <p>
              {[d.client.couple, d.client.phone].filter(Boolean).join(' · ')}
            </p>
          )}
          {d.client.address && <p>{d.client.address}</p>}
        </div>
        <section className="border border-line bg-workspace p-3">
          <p className="eyebrow">
            {receipt
              ? receipt.kind === 'Payment'
                ? 'Amount Received'
                : receipt.kind
              : estimate
                ? 'Total Payable'
                : 'Package Total'}
          </p>
          <strong className="font-display text-3xl">
            {money(receipt?.amount ?? d.total)}
          </strong>
          {receipt && (
            <p>
              {receipt.mode}
              {receipt.note && ' · ' + receipt.note}
            </p>
          )}
          {!estimate && (
            <p>
              Received {money(d.received)}
              <br />
              Balance {money(d.total - d.received)}
            </p>
          )}
        </section>
      </div>
      {d.events.length > 0 && (
        <section className="mt-5">
          <h2 className="mb-2 text-xl">Event Schedule &amp; Coverage</h2>
          <div>
            {d.events.map((event) => {
              const crew =
                (estimate && d.crewLayout === 1) || orderForm
                  ? (event.crewRequirements ?? []).filter(
                      (role) => role.quantity > 0,
                    )
                  : [];
              const totalCrew = crew.reduce(
                (count, role) => count + role.quantity,
                0,
              );
              const timing = eventTiming(event);
              const venue =
                event.venue?.trim() && !/^tbc$/i.test(event.venue.trim())
                  ? event.venue
                  : 'TBC';

              return (
                <article
                  className={`document-event break-inside-avoid ${estimate ? 'mb-2 border border-line px-3.5 py-2.5 last:mb-0' : 'border-b border-line py-1 last:border-b-0'}`}
                  key={event.id}
                >
                  <div className="flex items-baseline justify-between gap-4">
                    <h3 className="min-w-0 font-display text-lg leading-snug">
                      {eventTitle(event.name)}
                    </h3>
                    {eventDateRange(event) && (
                      <p className="shrink-0 text-right text-sm tabular-nums">
                        {eventDateRange(event)}
                      </p>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-muted">
                    <span className="inline-flex min-w-0 items-center gap-1.5">
                      <WorkspaceIcon
                        name="pin"
                        className="h-3.5 w-3.5 shrink-0 text-accent"
                      />
                      <span className="break-words">{venue}</span>
                    </span>
                    {timing && (
                      <span className="inline-flex items-center gap-1.5">
                        <WorkspaceIcon
                          name="clock"
                          className="h-3.5 w-3.5 shrink-0 text-accent"
                        />
                        {timing}
                      </span>
                    )}
                    {event.coverage.map((service) => {
                      const icon = serviceIcon(service);
                      return (
                        <span
                          className="inline-flex items-center gap-1.5"
                          key={service}
                        >
                          {icon && (
                            <WorkspaceIcon
                              name={icon}
                              className="h-3.5 w-3.5 shrink-0 text-accent"
                            />
                          )}
                          {service}
                        </span>
                      );
                    })}
                  </div>
                  {crew.length > 0 && (
                    <section
                      className={
                        estimate
                          ? 'document-coverage-team mt-2 border-t border-line pt-2'
                          : 'mt-1 border-t border-line pt-1'
                      }
                    >
                      <div className="flex items-baseline justify-between gap-3">
                        <h4 className="flex items-center gap-1.5 text-xs font-semibold">
                          <WorkspaceIcon
                            name="team"
                            className="h-3.5 w-3.5 text-accent"
                          />
                          {estimate
                            ? (newQuotation ? 'Coverage team' : 'Crew Requirements')
                            : `Crew required · ${totalCrew}`}
                        </h4>
                        {estimate && !newQuotation && (
                          <span className="text-xs tabular-nums text-muted">
                            {totalCrew} {d.standard?.formattedTerms ? (totalCrew === 1 ? 'slot' : 'slots') : (totalCrew === 1 ? 'member' : 'members')}
                          </span>
                        )}
                      </div>
                      <ul
                        className={
                          estimate
                            ? 'mt-1 grid grid-cols-2 gap-x-7 gap-y-1 text-xs'
                            : 'mt-0.5 grid grid-cols-1 gap-x-8 text-xs sm:grid-cols-2'
                        }
                      >
                        {crew.map((role, index) => (
                          <li
                            className={`flex min-w-0 items-baseline ${estimate ? 'gap-1.5' : 'justify-between gap-3'}`}
                            key={`${role.code}-${role.label}-${index}`}
                          >
                            <span className="min-w-0 break-words">
                              {role.label}
                            </span>
                            <span
                              className={`shrink-0 tabular-nums ${estimate ? 'text-accent' : ''}`}
                            >
                              × {role.quantity}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}
      {d.deliverables.length > 0 && (
        <section className="mt-5">
          <h2 className="text-xl">Included Deliverables</h2>
          {estimate ? (
            <QuotationDeliverables items={d.deliverables} clientLabels={newQuotation} />
          ) : (
            <ul className="list-inside list-disc">
              {d.deliverables.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          )}
        </section>
      )}
      <section
        className={
          estimate
            ? 'quotation-pricing mt-5 print:break-inside-avoid print:break-after-avoid'
            : 'mt-5'
        }
      >
        <h2 className="mb-2 text-xl">
          {estimate
            ? 'Pricing Summary'
            : schedule
              ? 'Booking Payment Schedule'
              : 'Payments Received'}
        </h2>
        <table className="w-full text-left">
          <thead className="bg-surface-muted">
            <tr>
              {modern && finalBill ? (
                <>
                  <th className="p-2">Receipt</th>
                  <th className="p-2">Date</th>
                  <th className="p-2">Method</th>
                  <th className="p-2 text-right">Amount</th>
                </>
              ) : (
                <>
                  <th className="p-2">Description</th>
                  {schedule && <th className="p-2">Agreed</th>}
                  <th className="p-2 text-right">
                    {schedule ? 'Received' : 'Amount'}
                  </th>
                  {schedule && <th className="p-2 text-right">Remaining</th>}
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {clientFacingRows(d.rows).map((row, i) => (
              <tr className="border-b border-line" key={i}>
                {modern && finalBill ? (
                  <>
                    <td className="p-2">{row.receiptNumber || '—'}</td>
                    <td className="p-2">
                      {row.date ? dateLabel(row.date) : '—'}
                    </td>
                    <td className="p-2">{row.method || row.label}</td>
                    <td className="p-2 text-right">
                      {money(clientFacingAmount(row.label, row.value))}
                    </td>
                  </>
                ) : (
                  <>
                    <td className="p-2">{row.label}</td>
                    {schedule && (
                      <td className="p-2">{money(row.agreed ?? 0)}</td>
                    )}
                    <td className="p-2 text-right">{money(row.value)}</td>
                    {schedule && (
                      <td className="p-2 text-right">
                        {money((row.agreed ?? 0) - row.value)}
                      </td>
                    )}
                  </>
                )}
              </tr>
            ))}
            {estimate && (
              <tr className="border-t-2 border-focus text-base font-semibold">
                <td className="p-2" colSpan={schedule ? 2 : 1}>
                  Total Payable
                </td>
                <td className="p-2 text-right tabular-nums">
                  {money(d.total)}
                </td>
                {schedule && <td />}
              </tr>
            )}
          </tbody>
        </table>
      </section>
      {modern && finalBill && (
        <section className="ml-auto mt-4 w-[260px] border-t-2 border-focus pt-3 text-right">
          <p className="flex justify-between">
            <span>Package total</span>
            <strong>{money(d.total)}</strong>
          </p>
          <p className="flex justify-between">
            <span>Total received</span>
            <strong>{money(d.received)}</strong>
          </p>
          <p className="mt-1 flex justify-between text-lg">
            <span>Balance due</span>
            <strong>{money(Math.max(0, d.total - d.received))}</strong>
          </p>
          <p className="mt-1 font-semibold">{d.note}</p>
        </section>
      )}
      {modern && (orderForm || estimate) && displayTerms && (
        <section className="mt-5 break-inside-avoid">
          <h2 className="mb-2 text-xl">
            {orderForm ? 'Accepted Terms' : 'Terms'}
          </h2>
          {d.standard?.formattedTerms ? (
            <PolicyText text={displayTerms} />
          ) : (
            <p className="whitespace-pre-wrap">{displayTerms}</p>
          )}
        </section>
      )}
      {((!modern && d.note) ||
        (modern && !estimate && !orderForm && !finalBill && d.note)) && (
        <p className="my-6 whitespace-pre-wrap">{d.note}</p>
      )}
      {modern && orderForm && (
        <section className="booking-order-signatures mt-8 grid break-inside-avoid grid-cols-2 gap-10">
          <div className="border-t border-ink pt-2">
            <p className="font-medium">Client Signature</p>
            <p className="mt-4 text-xs">Name: {d.client.name}</p>
            <p className="mt-3 text-xs">Date: ____________________</p>
          </div>
          <div className="border-t border-ink pt-2">
            <p className="font-medium">Authorized Studio Representative</p>
            <p className="mt-4 text-xs">For: {d.studio.name}</p>
            <p className="mt-3 text-xs">Date: ____________________</p>
          </div>
        </section>
      )}
      {estimate && d.standard && <EstimateStandard value={d.standard} paymentSchedule={d.paymentSchedule} closing={newQuotation ? contacts : undefined} />}
      {!newQuotation && contacts}
    </DocumentPaper>
  );
}

export default function DocumentPreview() {
  const { id } = useParams();
  const { data } = useStudio();
  const d = data.documents.find((d) => d.id === id);
  const savedPdf = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!d) return <Missing label="Document not found" />;
  const snapshot = d;
  const back = d.kind === 'Expense Voucher' ? '/expenses' : d.jobId
    ? '/delivery/' + d.jobId + '?tab=Billing'
    : d.financial
      ? '/clients/' + d.client.id
      : d.bookingId
        ? '/bookings/' + d.bookingId
        : d.estimateId
          ? '/estimates/' + d.estimateId
          : '/bookings';
  const linked = data.documents.filter(
    (other) =>
      other.id !== id &&
      ((d.bookingId && other.bookingId === d.bookingId) ||
        (d.estimateId && other.estimateId === d.estimateId)),
  );
  async function printDocument() {
    setError('');
    try {
      const current = await studioRequest<DocumentRecord & { pdfFilename: string }>('documents/' + snapshot.id);
      await printNamedDocument(current.pdfFilename);
    } catch {
      setError(
        'Could not verify access to this document. Sign in again or retry.',
      );
    }
  }

  async function download() {
    setBusy(true);
    setError('');
    try {
      await printDocument();
    } catch {
      setError('Unable to prepare the PDF. Try again or use Print.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="print-hidden stack">
        <div className="actions">
          <Link className="text-accent" to={back}>← Back to Record</Link>
          <Link className="text-accent" to="/documents">Document register</Link>
        </div>
        <Heading
          title={documentTitle(d)}
          eyebrow={d.number + ' · Document Preview'}
          actions={
            <>
              <Button className="btn" onClick={() => void printDocument()}>
                Print
              </Button>
              <Button
                className="btn primary"
                disabled={busy}
                onClick={download}
              >
                {busy ? 'Preparing PDF…' : 'Print / Save PDF'}
              </Button>
            </>
          }
        />
        <p className="text-sm text-muted">
          Print and PDF use this same searchable document. Choose “Save as PDF”
          in the browser print dialog to download a copy.
          {d.kind === 'Estimate / Quotation' &&
            ' This legacy PDF is rendered from the saved document snapshot.'}
        </p>
        {d.financial && (
          <details>
            <summary className="cursor-pointer text-accent">
              Share document
            </summary>
            <p>
              Save the PDF, then attach it to the client conversation. No
              private Studio link is shared.
            </p>
            {typeof navigator.share === 'function' &&
              typeof navigator.canShare === 'function' && (
                <div key={id} className="grid gap-2">
                  <label className="grid gap-2">
                    Choose a saved PDF to share
                    <input
                      ref={savedPdf}
                      type="file"
                      accept="application/pdf"
                      className="min-w-0 max-w-full"
                    />
                  </label>
                  <button
                    type="button"
                    className="btn"
                    onClick={async () => {
                      const file = savedPdf.current?.files?.[0];
                      if (
                        !file ||
                        file.type !== 'application/pdf' ||
                        !navigator.canShare({ files: [file] })
                      ) {
                        setError('Choose a PDF supported by this device.');
                        return;
                      }
                      setError('');
                      try {
                        await navigator.share({ files: [file] });
                      } catch (cause) {
                        if (!(
                          cause instanceof DOMException &&
                          cause.name === 'AbortError'
                        ))
                          setError(
                            'Could not open sharing. Attach the saved PDF manually.',
                          );
                      }
                    }}
                  >
                    Share selected PDF
                  </button>
                </div>
              )}
            <a
              className="btn"
              target="_blank"
              rel="noreferrer"
              href={
                'https://wa.me/?text=' +
                encodeURIComponent(
                  'Hello ' +
                    d.client.name +
                    ', please find ' +
                    d.number +
                    ' from ' +
                    d.studio.name +
                    ' attached.',
                )
              }
            >
              Open WhatsApp
            </a>
          </details>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      <DocumentViewport
        key={id}
        controls={linked.map((other) => (
          <Action key={other.id} to={'/documents/' + other.id}>
            {other.kind} · {other.number}
          </Action>
        ))}
      >
        <A4Document document={d} />
      </DocumentViewport>
    </>
  );
}
