import { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import type { Confirmation } from '../data/confirmation';
import { Button } from './controls/Fields';
import { useBackdropDismiss } from './controls/overlay';
import WorkspaceIcon from './WorkspaceIcon';

export default function ConfirmationDialog({
  options,
  onClose,
}: {
  options: Confirmation;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const safeButton = useRef<HTMLButtonElement>(null);
  const active = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const titleId = useId();
  const descriptionId = useId();

  useLayoutEffect(() => {
    const element = dialog.current!;
    const opener = document.activeElement;
    element.showModal();
    safeButton.current?.focus();
    return () => {
      element.close();
      queueMicrotask(() => {
        if (
          !element.open &&
          opener instanceof HTMLElement &&
          opener.isConnected &&
          (document.activeElement === document.body ||
            element.contains(document.activeElement))
        ) {
          opener.focus({ preventScroll: true });
        }
      });
    };
  }, []);

  function dismiss() {
    if (!active.current) onClose();
  }

  const backdrop = useBackdropDismiss(dismiss);

  async function submit() {
    if (active.current || options.blocked) return;
    active.current = true;
    setBusy(true);
    setError('');
    try {
      await options.onConfirm?.();
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'The action could not be completed. Try again.',
      );
    } finally {
      active.current = false;
      setBusy(false);
    }
  }

  return createPortal(
    <dialog
      ref={dialog}
      className="studio-dialog studio-dialog-default"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      aria-busy={busy || undefined}
      {...backdrop}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
    >
      <header className="dialog-header">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-focus/30 bg-focus/10 text-accent">
            <WorkspaceIcon
              name={options.icon ?? (options.danger ? 'failure' : 'shield')}
              className="size-4"
            />
          </span>
          <h2 id={titleId} className="break-words font-semibold">
            {options.title}
          </h2>
        </div>
        <Button
          className="btn dialog-close"
          type="button"
          aria-label="Close"
          onClick={dismiss}
          disabled={busy}
        >
          ×
        </Button>
      </header>
      <p id={descriptionId} className="dialog-description">
        {options.description}
      </p>
      {!!options.details?.length && (
        <dl className="mb-4 grid gap-2 rounded-md border border-line p-3 sm:grid-cols-2">
          {options.details.map(({ label, value }) => (
            <div key={label} className="min-w-0 break-words">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {options.requirements && (
        <div className="mb-4 rounded-md border border-line p-3">
          <h3 className="font-semibold">Resolve before continuing</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
            {options.requirements.messages.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
          {options.requirements.links.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-3">
              {options.requirements.links.map(({ to, label }) => (
                <Link
                  key={to}
                  to={to}
                  onClick={dismiss}
                  className="text-accent underline"
                >
                  {label}
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="mb-3 text-danger">
          {error}
        </p>
      )}
      {busy && (
        <p role="status" className="mb-3 text-muted">
          {options.busyLabel ?? 'Working…'}
        </p>
      )}
      <div className="dialog-actions">
        <button
          ref={safeButton}
          className="btn"
          type="button"
          onClick={dismiss}
          disabled={busy}
        >
          {options.cancelLabel ?? 'Cancel'}
        </button>
        {!options.blocked && (
          <Button
            className={options.danger ? 'btn security-danger' : 'btn primary'}
            type="button"
            disabled={busy}
            onClick={() => void submit()}
          >
            {busy ? (options.busyLabel ?? 'Working…') : options.confirmLabel}
          </Button>
        )}
      </div>
    </dialog>,
    document.body,
  );
}
