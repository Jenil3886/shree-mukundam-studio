import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog, Field } from './ui';
import { useStudio } from '../data/store';
import {
  money,
  netReceived,
  onMilestone,
  outstanding,
  today,
  type Booking,
  type Payment,
} from '../data/model';

export default function PaymentDialog({
  booking,
  onClose,
}: {
  booking: Booking;
  onClose: () => void;
}) {
  const { data, run } = useStudio();
  const navigate = useNavigate();
  const [type, setType] = useState<Payment['kind']>('Payment');
  const [amount, setAmount] = useState(0);
  const [milestoneId, setMilestoneId] = useState(
    booking.milestones[0]?.id ?? '',
  );
  const [direction, setDirection] = useState('increase');
  const signedAmount =
    type === 'Refund' || (type === 'Correction' && direction === 'decrease')
      ? -amount
      : amount;
  const client = data.clients.find((item) => item.id === booking.clientId);
  const order = data.documents.find((item) => item.id === booking.orderId);
  const before = outstanding(data, booking);
  const milestone = booking.milestones.find((item) => item.id === milestoneId);
  const received = onMilestone(data, booking.id, milestoneId);
  const maximum =
    signedAmount < 0 ? received : (milestone?.amount ?? 0) - received;
  const amountError =
    amount &&
    (!Number.isFinite(amount) ||
      amount <= 0 ||
      Math.round(amount * 100) > Math.round(maximum * 100))
      ? `Enter an amount from ₹0.01 to ${money(Math.max(0, maximum))} for this milestone.`
      : undefined;
  return (
    <Dialog title="Record Payment" onClose={onClose}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (amountError) return;
          const f = new FormData(e.currentTarget);
          const result = await run({
            type: 'payment.record',
            bookingId: booking.id,
            milestoneId,
            amount: signedAmount,
            date: String(f.get('date')),
            mode: String(f.get('mode')),
            note: String(f.get('note')),
            kind: type,
          });
          if (!result?.id) return;
          onClose();
          navigate('/documents/' + result.id);
        }}
      >
        <div className="rounded-sm border border-line bg-low p-3">
          <p className="font-semibold">{client?.name}</p>
          <p className="text-sm text-muted">
            {order?.number} · Package {money(booking.total)}
          </p>
        </div>
        <Field label="Transaction type">
          <select
            value={type}
            onChange={(e) => setType(e.target.value as Payment['kind'])}
          >
            <option>Payment</option>
            <option>Correction</option>
            <option>Refund</option>
          </select>
        </Field>
        <Field label="Milestone">
          <select
            name="milestone"
            required
            value={milestoneId}
            onChange={(e) => setMilestoneId(e.target.value)}
          >
            {booking.milestones.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label} ·{' '}
                {money(m.amount - onMilestone(data, booking.id, m.id))} left
              </option>
            ))}
          </select>
        </Field>
        {type === 'Correction' && (
          <Field label="Adjust recorded amount">
            <select
              name="direction"
              value={direction}
              onChange={(e) => setDirection(e.target.value)}
            >
              <option value="increase">Increase</option>
              <option value="decrease">Decrease</option>
            </select>
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount (₹)" error={amountError}>
            <input
              type="number"
              required
              min=".01"
              step=".01"
              max={Math.max(0, maximum)}
              value={amount || ''}
              onChange={(e) => setAmount(Number(e.target.value))}
            />
          </Field>
          <Field label="Date">
            <input type="date" name="date" required defaultValue={today()} />
          </Field>
        </div>
        <Field label="Payment mode">
          <select name="mode">
            <option>UPI</option>
            <option>Bank Transfer</option>
            <option>Cash</option>
            <option>Card</option>
          </select>
        </Field>
        <Field label="Reference or reason">
          <input name="note" required={type !== 'Payment'} />
        </Field>
        <div className="finance-preview" aria-live="polite">
          <p>
            <span>Current balance</span>
            <strong>{money(before)}</strong>
          </p>
          <p>
            <span>{type} entered</span>
            <strong>{money(signedAmount)}</strong>
          </p>
          <p className="border-t border-line pt-2">
            <span>Balance after saving</span>
            <strong>
              {amountError
                ? 'Check amount above'
                : money(
                    booking.total -
                      netReceived(data, booking.id) -
                      signedAmount,
                  )}
            </strong>
          </p>
        </div>
        <button className="btn primary" disabled={!!amountError}>
          Save &amp; Issue Receipt
        </button>
      </form>
    </Dialog>
  );
}
