import { useState, type FormEvent } from 'react';
import { Dialog, DialogActions, Field } from './ui';
import { Button, Input } from './controls/Fields';

export default function PasswordConfirmation({
  title,
  revokeSessions = false,
  onClose,
  onConfirm,
}: {
  title: string;
  revokeSessions?: boolean;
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
    <Dialog
      title={title}
      onClose={onClose}
      busy={busy}
      busyLabel={revokeSessions ? 'Signing out…' : undefined}
      subtitle={
        revokeSessions
          ? 'This ends every Studio session for your account, including this one.'
          : undefined
      }
    >
      <form className="stack" onSubmit={submit}>
        <Field
          label="Current password"
          description={
            revokeSessions
              ? undefined
              : 'Confirm this change with your Studio password.'
          }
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
          <Button
            className={revokeSessions ? 'btn security-danger' : 'btn primary'}
            disabled={busy}
          >
            {revokeSessions
              ? 'Sign out all devices'
              : busy
                ? 'Confirming…'
                : 'Confirm'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
