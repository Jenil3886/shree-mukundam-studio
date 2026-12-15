import { Button } from '../components/controls/Fields';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Action, Heading, Missing } from '../components/ui';
import { studioRequest } from '../data/api';
import { useStudio } from '../data/store';
import {
  dateLabel,
  money,
  scheduleLabel,
  type DocumentRecord,
} from '../data/model';

function FinancialPaper({ d }: { d: DocumentRecord }) {
  const receipt = d.kind === 'Payment Receipt',
    statement = d.kind === 'Client Statement';
  const { data } = useStudio();
  const voided = data.finance?.some((e) => e.type === 'void' && e.doc === d.id);
  return (
    <article className="document-paper mx-auto min-h-[1123px] w-[794px] bg-surface px-12 py-10 text-[13px] leading-relaxed text-ink shadow-md [overflow-wrap:anywhere]">
      <header className="flex items-center justify-between border-b-2 border-accent pb-5">
        <img
          src="/brand/shree-capture-dark.png"
          width="184"
          alt={d.studio.name}
        />
        <div className="text-right">
          <h1 className="text-2xl">
            {voided ? 'VOID · ' : ''}
            {d.jobId ? 'Editing invoice' : d.kind}
          </h1>
          <p>
            {d.number} · {dateLabel(d.date)}
          </p>
        </div>
      </header>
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
          {d.rows.map((r, i) => (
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
                {money(r.value)}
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
    </article>
  );
}

function A4Document({ document: d }: { document: DocumentRecord }) {
  const { data } = useStudio();
  const voided = data.finance?.some((e) => e.type === 'void' && e.doc === d.id);
  if (d.financial) return <FinancialPaper d={d} />;
  const modern = d.templateVersion === 2;
  const estimate = d.kind === 'Estimate / Quotation';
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
  return (
    <article className="document-paper mx-auto flex min-h-[1123px] w-[794px] flex-col bg-surface px-[52px] py-12 text-[13px] text-ink shadow-md">
      <header className="border-b-2 border-focus pb-5 text-center">
        <p className="font-display text-3xl font-semibold uppercase tracking-widest">
          {d.studio.name}
        </p>
        <p className="eyebrow mt-1">Portrait · Wedding · Travel</p>
        <h1 className="mt-5 text-3xl uppercase">
          {voided ? 'VOID · ' : ''}
          {d.kind}
        </h1>
        <p className="mt-2">
          {d.number}
          {modern &&
            estimate &&
            /Version (\d+)/.exec(d.note)?.[1] &&
            ` · Revision ${/Version (\d+)/.exec(d.note)?.[1]}`}
          {' · Issued ' + dateLabel(d.date)}
        </p>
      </header>
      <div className="mt-5 grid grid-cols-[1fr_180px] gap-5">
        <div>
          <p className="eyebrow">{estimate ? 'Prepared for' : 'Client'}</p>
          <h2 className="mt-1 text-xl">{d.client.name}</h2>
          <p>
            {d.client.couple} · {d.client.phone}
          </p>
          <p>{d.client.address}</p>
        </div>
        <section className="border border-line bg-workspace p-3">
          <p className="eyebrow">
            {receipt
              ? receipt.kind === 'Payment'
                ? 'Amount Received'
                : receipt.kind
              : estimate
                ? 'Proposed Package Total'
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
          <table className="w-full text-left">
            <thead className="bg-surface-muted">
              <tr>
                {['Function', 'Date & Time', 'Venue', 'Coverage'].map((s) => (
                  <th className="p-2" key={s}>
                    {s}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {d.events.map((e) => (
                <tr className="border-b border-line" key={e.id}>
                  <td className="p-2">{e.name}</td>
                  <td className="p-2">{scheduleLabel(e)}</td>
                  <td className="p-2">{e.venue || 'TBC'}</td>
                  <td className="p-2">{e.coverage.join(', ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {d.deliverables.length > 0 && (
        <section className="mt-5">
          <h2 className="text-xl">Included Deliverables</h2>
          <ul className="list-inside list-disc">
            {d.deliverables.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </section>
      )}
      <section className="mt-5">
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
            {d.rows.map((row, i) => (
              <tr className="border-b border-line" key={i}>
                {modern && finalBill ? (
                  <>
                    <td className="p-2">{row.receiptNumber || '—'}</td>
                    <td className="p-2">
                      {row.date ? dateLabel(row.date) : '—'}
                    </td>
                    <td className="p-2">{row.method || row.label}</td>
                    <td className="p-2 text-right">{money(row.value)}</td>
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
      {modern && (orderForm || estimate) && terms && (
        <section className="mt-5 break-inside-avoid">
          <h2 className="mb-2 text-xl">
            {orderForm ? 'Accepted Terms' : 'Terms'}
          </h2>
          <p className="whitespace-pre-wrap">{terms}</p>
        </section>
      )}
      {((!modern && d.note) ||
        (modern && !estimate && !orderForm && !finalBill && d.note)) && (
        <p className="my-6 whitespace-pre-wrap">{d.note}</p>
      )}
      {modern && orderForm && (
        <section className="mt-8 grid break-inside-avoid grid-cols-2 gap-10">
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
      <footer className="mt-8 border-t border-focus pt-5">
        <p className="mb-5 font-medium">
          Authorized Signatory · {d.studio.name}
        </p>
        <p className="text-xs">
          {d.studio.contacts} · {d.studio.email}
        </p>
        <p className="mt-2 text-xs">
          {d.studio.address} · {d.number}
        </p>
      </footer>
    </article>
  );
}

export default function DocumentPreview() {
  const { id } = useParams();
  const { data } = useStudio();
  const d = data.documents.find((d) => d.id === id);
  const [zoom, setZoom] = useState(() => (window.innerWidth < 640 ? 43 : 100));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!d) return <Missing label="Document not found" />;
  const snapshot = d;
  const back = d.jobId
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
      await studioRequest<DocumentRecord>('documents/' + snapshot.id);
      await document.fonts.ready;
      await Promise.all(
        Array.from(
          document.querySelectorAll<HTMLImageElement>('.document-paper img'),
        ).map((im) => im.decode()),
      );
      const previousTitle = document.title;
      document.title = snapshot.number;
      window.addEventListener(
        'afterprint',
        () => {
          document.title = previousTitle;
        },
        { once: true },
      );
      window.print();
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
        <Link className="text-accent" to={back}>
          ← Back to Record
        </Link>
        <Heading
          title={d.kind}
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
        <div className="actions">
          <Button
            className="btn"
            onClick={() => setZoom(Math.max(35, zoom - 15))}
            aria-label="Zoom out"
          >
            −
          </Button>
          <span>{zoom}%</span>
          <Button
            className="btn"
            onClick={() => setZoom(Math.min(140, zoom + 15))}
            aria-label="Zoom in"
          >
            +
          </Button>
          {linked.map((other) => (
            <Action key={other.id} to={'/documents/' + other.id}>
              {other.kind} · {other.number}
            </Action>
          ))}
        </div>
        <p className="text-sm text-muted">
          Print and PDF use this same searchable document. Choose “Save as PDF”
          in the browser print dialog to download a copy.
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
      <div className="overflow-x-auto bg-canvas py-5 md:p-6 print:overflow-visible print:bg-white print:p-0">
        <div
          className="document-zoom print:!zoom-100"
          style={{ zoom: zoom / 100 }}
        >
          <A4Document document={d} />
        </div>
      </div>
    </>
  );
}
