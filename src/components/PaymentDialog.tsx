import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog, Field } from './ui';
import { useStudio } from '../data/store';
import {
  money,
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
  const before = outstanding(data, booking);
  return (
    <Dialog title="Record Payment" onClose={onClose}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const result = await run({
            type: 'payment.record',
            bookingId: booking.id,
            milestoneId: String(f.get('milestone')),
            amount:
              type === 'Refund' ||
              (type === 'Correction' && f.get('direction') === 'decrease')
                ? -amount
                : amount,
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
          <select name="milestone" required>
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
            <select name="direction">
              <option value="increase">Increase</option>
              <option value="decrease">Decrease</option>
            </select>
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount (₹)">
            <input
              type="number"
              required
              min=".01"
              step=".01"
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
        <p>
          Current balance {money(before)}
          {type === 'Payment' && <> · After {money(before - amount)}</>}
        </p>
        <button className="btn primary">Save &amp; Issue Receipt</button>
      </form>
    </Dialog>
  );
}
