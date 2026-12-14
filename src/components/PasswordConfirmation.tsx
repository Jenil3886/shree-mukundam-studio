import { useState, type FormEvent } from 'react';
import { Dialog, DialogActions, Field } from './ui';
import { Button, Input } from './controls/Fields';

export default function PasswordConfirmation({
  title,
  onClose,
  onConfirm,
}: {
  title: string;
  onClose: () => void;
  onConfirm: (password: string) => Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const password = String(new FormData(form).get('password') ?? '');
    form.reset();
    setError('');
    setBusy(true);
    try {
      await onConfirm(password);
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Could not confirm this action.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title={title} onClose={onClose} busy={busy}>
      <form className="stack" onSubmit={submit}>
        <Field
          label="Current password"
          description="Confirm this change with your Studio password."
          error={error || undefined}
        >
          <Input
            name="password"
            type="password"
            autoComplete="current-password"
            maxLength={256}
            required
            disabled={busy}
          />
        </Field>
        <DialogActions>
          <Button className="btn primary" disabled={busy}>
            {busy ? 'Confirming…' : 'Confirm'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
