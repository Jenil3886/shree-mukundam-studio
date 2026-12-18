import WorkspaceIcon from '../components/WorkspaceIcon';
import { Dialog } from '../components/ui';
import type { usePendingSettings } from './usePendingSettings';

export default function SettingsFooter({
  state,
  label = 'Save Changes',
  onCancel,
}: {
  state: ReturnType<typeof usePendingSettings>;
  label?: string;
  onCancel?: () => void;
}) {
  const { busy, saving, preparing, success, dirty, error, valid } = state;
  const text = preparing
    ? 'Preparing preview…'
    : saving
      ? 'Saving...'
      : error
        ? 'Could not save'
        : dirty
          ? 'Unsaved changes'
          : success || 'All changes saved';
  return (
    <>
      <div className="settings-save">
        <div
          className={
            'save-indicator ' +
            (busy
              ? 'text-muted'
              : error
                ? 'text-danger'
                : dirty
                  ? 'text-warning'
                  : success
                    ? 'text-success'
                    : 'text-muted')
          }
        >
          <span
            className="inline-flex items-center gap-2"
            aria-live={error || success ? 'off' : 'polite'}
          >
            {busy ? (
              <span className="save-spinner" aria-hidden="true" />
            ) : dirty && !error ? (
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-current"
              />
            ) : (
              <WorkspaceIcon
                name={error ? 'failure' : 'success'}
                className="size-4 shrink-0"
              />
            )}
            {text}
          </span>
          {error && <small className="block text-xs">{error}</small>}
        </div>
        <div className="save-actions">
          {(dirty || onCancel) && (
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={onCancel ?? state.reset}
            >
              {onCancel ? 'Cancel' : 'Discard'}
            </button>
          )}
          <button
            type="submit"
            className="btn primary"
            disabled={busy || !dirty || !valid}
          >
            {error && dirty ? 'Retry' : label}
          </button>
        </div>
      </div>
      {state.confirming && (
        <Dialog title="Unsaved changes" busy={busy} onClose={state.cancel}>
          <p className="text-sm text-muted">
            {valid
              ? 'Save your changes before leaving this page?'
              : 'Complete the required fields or discard your changes to leave.'}
          </p>
          <div className="actions mt-5 justify-end">
            <button className="btn" type="button" onClick={state.cancel}>
              Cancel
            </button>
            <button
              className="btn text-danger"
              type="button"
              onClick={state.discardAndLeave}
            >
              Discard
            </button>
            <button
              className="btn primary"
              disabled={!valid || busy}
              type="button"
              onClick={() => void state.save(true)}
            >
              Save &amp; Leave
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
