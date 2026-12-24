import { apiUrl } from './request';

let lastReport = -Infinity;

export function reportBrowserError(kind: 'render' | 'runtime' | 'rejection') {
  if (import.meta.env.VITE_FRONTEND_ERROR_REPORTING !== '1') return;
  const now = performance.now();
  if (now - lastReport < 60_000) return;
  lastReport = now;
  // The event has no exception text, stack, route, identifiers or credentials.
  void fetch(apiUrl('/frontend-errors'), {
    method: 'POST',
    credentials: 'omit',
    redirect: 'error',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ application: 'studio', kind }),
    keepalive: true,
    signal: AbortSignal.timeout(3_000),
  }).catch(() => {});
}

export function observeBrowserErrors() {
  window.addEventListener('error', (event) => {
    if (event instanceof ErrorEvent) reportBrowserError('runtime');
  });
  window.addEventListener('unhandledrejection', () =>
    reportBrowserError('rejection'),
  );
}
