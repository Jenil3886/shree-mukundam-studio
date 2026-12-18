import { useState, useSyncExternalStore } from 'react';
export const appScope = '/studio/app/';
type Choice = { outcome: 'accepted' | 'dismissed' };
type InstallEvent = Event & {
  prompt(): Promise<Choice | void>;
  userChoice: Promise<Choice>;
};
let progress: 'prompting' | 'accepted' | 'dismissed' | 'failed' | undefined;
let promptEvent: InstallEvent | undefined;
let installed = false;
let waiting: ServiceWorker | null = null;
const changes = new EventTarget();
const notify = () => changes.dispatchEvent(new Event('change'));
function subscribe(update: () => void) {
  changes.addEventListener('change', update);
  return () => changes.removeEventListener('change', update);
}
const standalone = matchMedia('(display-mode: standalone)');
const ios =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function startStudioApp() {
  standalone.addEventListener('change', notify);
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    if (installed || standalone.matches || ios || progress === 'prompting')
      return;
    progress = undefined;
    promptEvent = event as InstallEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    promptEvent = undefined;
    notify();
  });
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  void navigator.serviceWorker
    .register(appScope + 'sw.js', { scope: appScope, updateViaCache: 'none' })
    .then((registration) => {
      function check() {
        waiting = registration.active ? registration.waiting : null;
        notify();
      }
      function track() {
        registration.installing?.addEventListener('statechange', check);
        check();
      }
      registration.addEventListener('updatefound', track);
      navigator.serviceWorker.addEventListener('controllerchange', check);
      track();
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && navigator.onLine)
          void registration.update().catch(() => {});
      });
    })
    .catch(() => {
      /* Standard browser access still works without installation. */
    });
}

function runningStandalone() {
  return (
    standalone.matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

export function useStandalone() {
  return useSyncExternalStore(subscribe, runningStandalone);
}

export function useInstallation() {
  return useSyncExternalStore(subscribe, () => {
    if (installed || runningStandalone()) return 'installed';
    if (ios) return 'ios';
    if (promptEvent) return 'available';
    return progress ?? 'manual';
  });
}

export async function installStudio() {
  const event = promptEvent;
  if (!event || installed || standalone.matches) return;
  // Each browser event may be consumed only once, even on dismissal.
  promptEvent = undefined;
  progress = 'prompting';
  notify();
  try {
    const choice = (await event.prompt()) ?? (await event.userChoice);
    // Acceptance precedes completion. Only appinstalled confirms it here.
    progress = choice.outcome;
  } catch {
    progress = 'failed';
  }
  notify();
}

export function UpdateStudio({ signedOut = false }: { signedOut?: boolean }) {
  const [applying, setApplying] = useState(false);
  const worker = useSyncExternalStore(subscribe, () => waiting);
  if (!worker && !applying) return null;
  return (
    <div
      role="status"
      className="print-hidden bg-surface-muted p-3 text-center text-sm text-ink"
    >
      Studio update available.{' '}
      {signedOut ? (
        <button
          type="button"
          className="btn"
          disabled={applying}
          onClick={(event) => {
            if (worker?.state !== 'installed' || applying) return;
            const button = event.currentTarget;

            setApplying(true);
            worker.addEventListener('statechange', () => {
              if (worker.state === 'redundant') setApplying(false);
              if (worker.state === 'activated' && button.isConnected)
                location.reload();
            });
            worker.postMessage('apply-update');
          }}
        >
          Update and reload
        </button>
      ) : (
        'Finish your work and sign out to update.'
      )}
    </div>
  );
}
