import {
  dateLabel,
  netReceived,
  onMilestone,
  quoteTotal,
  today,
  uid,
  type Booking,
  type DocumentRecord,
  type Payment,
  type Quote,
  type StudioData,
} from './model';

export function issue(
  data: StudioData,
  doc: Omit<DocumentRecord, 'id' | 'number' | 'studio'>,
) {
  const field = {
    'Estimate / Quotation': 'estimatePrefix',
    'Booking Order Form': 'orderPrefix',
    'Final Bill': 'billPrefix',
    'Client Statement': 'billPrefix',
    'Payment Receipt': 'receiptPrefix',
  } as const;
  const count = data.documents.filter((d) => d.kind === doc.kind).length + 1;
  return structuredClone({
    ...doc,
    id: uid(),
    number:
      (doc.kind === 'Client Statement'
        ? 'STMT-'
        : data.settings[field[doc.kind]]) + String(count).padStart(3, '0'),
    templateVersion: 2,
    studio: data.settings,
  });
}

export function acceptQuote(
  data: StudioData,
  quote: Quote,
  versionNumber: number,
  labels?: string[],
) {
  if (quote.bookingId) return null;
  const v = quote.versions.find((item) => item.number === versionNumber);
  const client = data.clients.find((c) => c.id === quote.clientId);
  if (!v || !client) return null;
  const total = quoteTotal(v);
  const id = uid();
  const advance = Math.min(10000, total);
  const event = Math.min(40000, total - advance);
  const albumIncluded = v.deliverables.some((item) => /album/i.test(item));
  const milestones = [
    { id: 'advance', label: labels?.[0] ?? 'Booking Advance', amount: advance },
    { id: 'event', label: labels?.[1] ?? 'Event Instalment', amount: event },
    {
      id: 'delivery',
      label:
        labels?.[2] ??
        (albumIncluded ? 'Album Delivery Instalment' : 'Final Instalment'),
      amount: total - advance - event,
    },
  ].filter((m) => m.amount > 0);
  const order = issue(data, {
    kind: 'Booking Order Form',
    client,
    date: today(),
    events: v.events,
    deliverables: v.deliverables,
    total,
    received: 0,
    rows: milestones.map((m) => ({
      label: m.label,
      value: 0,
      agreed: m.amount,
    })),
    note: `Accepted estimate version V${v.number}`,
    terms: v.terms,
    bookingId: id,
    estimateId: quote.id,
  });
  const booking: Booking = {
    id,
    clientId: quote.clientId,
    estimateId: quote.id,
    version: v.number,
    total,
    events: structuredClone(v.events),
    deliverables: v.deliverables.map((name, index) => ({
      id: v.deliverableSelections?.[index]?.id ?? uid(),
      name,
      owner: '',
      due: '',
      selected: 0,
      stage: 'In editing',
    })),
    milestones,
    status: 'Confirmed',
    activity: [`Accepted version V${v.number} on ${dateLabel(today())}`],
    orderId: order.id,
    date: today(),
  };
  return {
    booking,
    next: {
      ...data,
      bookings: [...data.bookings, booking],
      documents: [...data.documents, order],
      quotes: data.quotes.map((q) =>
        q.id === quote.id ? { ...q, accepted: v.number, bookingId: id } : q,
      ),
    },
  };
}

export function recordPayment(
  data: StudioData,
  booking: Booking,
  input: Omit<Payment, 'id' | 'bookingId' | 'receiptId'>,
) {
  const m = booking.milestones.find((item) => item.id === input.milestoneId);
  const client = data.clients.find((c) => c.id === booking.clientId);
  if (!m || !client || !Number.isFinite(input.amount) || input.amount === 0)
    return null;
  const paid = onMilestone(data, booking.id, m.id);
  if (
    paid + input.amount < 0 ||
    paid + input.amount > m.amount ||
    (booking.status === 'Cancelled' && input.amount > 0)
  )
    return null;
  const receipt = issue(data, {
    kind: 'Payment Receipt',
    client,
    date: input.date,
    events: booking.events,
    deliverables: [],
    total: booking.total,
    received: netReceived(data, booking.id) + input.amount,
    rows: booking.milestones.map((item) => ({
      label: item.label,
      agreed: item.amount,
      value:
        onMilestone(data, booking.id, item.id) +
        (m.id === item.id ? input.amount : 0),
    })),
    transaction: {
      amount: input.amount,
      kind: input.kind,
      mode: input.mode,
      note: input.note,
    },
    note: m.label,
    bookingId: booking.id,
    estimateId: booking.estimateId,
  });
  const payment: Payment = {
    ...input,
    id: uid(),
    bookingId: booking.id,
    receiptId: receipt.id,
  };
  return {
    receipt,
    next: {
      ...data,
      payments: [...data.payments, payment],
      documents: [...data.documents, receipt],
      bookings: data.bookings.map((b) =>
        b.id === booking.id
          ? {
              ...b,
              activity: [...b.activity, `${input.kind} · ${receipt.number}`],
            }
          : b,
      ),
    },
  };
}
