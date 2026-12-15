import { NumberInput } from './controls/NumberInput';
import { draftAmount } from '../data/numericInput';
import { Input, Button } from './controls/Fields';
import { Select, Option, Combobox, DatePicker } from './controls';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogActions, Field } from './ui';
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
  const [amountDraft, setAmount] = useState('');
  const amount = draftAmount(amountDraft);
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
    <Dialog size="default" title="Record Payment" onClose={onClose}>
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
        <div className="rounded-sm border border-line bg-surface-muted p-3">
          <p className="font-semibold">{client?.name}</p>
          <p className="text-sm text-muted">
            {order?.number} · Package {money(booking.total)}
          </p>
        </div>
        <Field label="Transaction type">
          <Select
            value={type}
            onValueChange={(selectedValue) =>
              setType(selectedValue as Payment['kind'])
            }
          >
            <Option>Payment</Option>
            <Option>Correction</Option>
            <Option>Refund</Option>
          </Select>
        </Field>
        <Field label="Milestone">
          <Combobox
            name="milestone"
            required
            value={milestoneId}
            onValueChange={(selectedValue) => setMilestoneId(selectedValue)}
          >
            {booking.milestones.map((m) => (
              <Option key={m.id} value={m.id}>
                {m.label} ·{' '}
                {money(m.amount - onMilestone(data, booking.id, m.id))} left
              </Option>
            ))}
          </Combobox>
        </Field>
        {type === 'Correction' && (
          <Field label="Adjust recorded amount">
            <Select
              name="direction"
              value={direction}
              onValueChange={(selectedValue) => setDirection(selectedValue)}
            >
              <Option value="increase">Increase</Option>
              <Option value="decrease">Decrease</Option>
            </Select>
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount (₹)" error={amountError}>
            <NumberInput
              required
              min={0.01}
              decimals={2}
              max={Math.max(0, maximum)}
              value={amountDraft}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
          <Field label="Date">
            <DatePicker name="date" required defaultValue={today()} />
          </Field>
        </div>
        <Field label="Payment mode">
          <Select name="mode">
            <Option>UPI</Option>
            <Option>Bank Transfer</Option>
            <Option>Cash</Option>
            <Option>Card</Option>
          </Select>
        </Field>
        <Field label="Reference or reason">
          <Input name="note" required={type !== 'Payment'} />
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
        <DialogActions>
          <Button className="btn primary" disabled={!!amountError}>
            Save &amp; Issue Receipt
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
