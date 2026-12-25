import { useEffect, useState } from 'react';
import type { SessionStatus } from '../data/useSession';
import StudioWordmark from './StudioWordmark';

type Props = { status: SessionStatus; retry: () => void };

export function StudioStartup({ status, retry }: Props) {
  const [stage, setStage] = useState(0);
  const waiting = status === 'checking';
  useEffect(() => {
    if (!waiting) return;
    const timers = [4000, 12000, 30000].map((delay, index) =>
      window.setTimeout(() => setStage(index + 1), delay),
    );
    return () => timers.forEach(window.clearTimeout);
  }, [waiting]);
  const offline = status === 'network' && !navigator.onLine;
  const message = waiting
    ? [
        'Checking your Studio access…',
        'Connecting to Studio…',
        'Studio may be waking up. We’ll open your workspace automatically.',
        'Still waiting for Studio to respond. You can keep this window open.',
      ][stage]
    : offline
      ? 'Reconnect to the internet and we’ll check your access automatically.'
      : status === 'forbidden'
        ? 'Access denied. Check that you’re using the correct Studio address.'
        : status === 'unavailable'
          ? 'Studio is temporarily unavailable. Please try again shortly.'
          : 'We couldn’t verify your access. Check your connection and try again.';
  return (
    <main className="studio-startup">
      <div>
        <StudioWordmark />
        <h1>
          {waiting
            ? 'Preparing your workspace'
            : offline
              ? 'Studio is offline'
              : 'Unable to open Studio'}
        </h1>
        <p role={waiting ? 'status' : 'alert'} aria-atomic="true">
          {message}
        </p>
        {waiting ? (
          <div className="studio-progress" aria-hidden="true" />
        ) : (
          <button type="button" className="btn primary" onClick={retry}>
            Retry
          </button>
        )}
      </div>
    </main>
  );
}

export function ConnectionNotice({ status, retry }: Props) {
  const offline = status === 'network' && !navigator.onLine;
  return (
    <div className="studio-connection">
      <span role="status">
        {offline
          ? 'Studio is offline'
          : status === 'checking'
            ? 'Reconnecting to Studio…'
            : 'Connection interrupted'}
      </span>
      {status !== 'checking' && !offline && (
        <button type="button" onClick={retry}>
          Retry
        </button>
      )}
    </div>
  );
}
