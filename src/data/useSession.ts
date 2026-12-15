import { useCallback, useEffect, useRef, useState } from 'react';
import {
  announceSessionChange,
  ApiConnectionError,
  ApiError,
  readWithRetry,
  requestJson,
  sessionChangeKey,
  sessionCheckEvent,
  watchSession,
} from './request';

type SessionIdentity = { email: string; role: string; expiresAt: string };

export type SessionStatus =
  | 'checking'
  | 'authenticated'
  | 'signed-out'
  | 'expired'
  | 'forbidden'
  | 'network'
  | 'unavailable'
  | 'error';

export function useSession<T extends SessionIdentity>(
  path: string,
  isSession: (value: unknown) => value is T,
  enabled = true,
) {
  const [state, setState] = useState<{ session?: T; status: SessionStatus }>({
    status: 'checking',
  });
  const request = useRef<AbortController | null>(null);
  const queued = useRef(false);
  const checkedAt = useRef(0);
  const run = useRef<() => void>(() => {});
  const [streamVersion, setStreamVersion] = useState(0);

  const refresh = useCallback(() => {
    run.current();
    setStreamVersion((version) => version + 1);
  }, []);

  const update = useCallback((value: T | null) => {
    request.current?.abort();
    request.current = null;
    queued.current = false;
    checkedAt.current = Date.now();
    setState({ status: value ? 'checking' : 'signed-out' });
    if (value) run.current();
    announceSessionChange();
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let disposed = false;

    async function check(invalidate = false) {
      if (disposed) return;
      if (invalidate)
        setState((current) =>
          current.status === 'signed-out' || current.status === 'expired'
            ? current
            : { ...current, status: 'checking' },
        );
      if (request.current) {
        queued.current ||= invalidate;
        return;
      }
      const controller = new AbortController();
      const { signal } = controller;
      request.current = controller;
      try {
        const value = await readWithRetry(
          () => requestJson<unknown>(path, { signal }),
          signal,
        );
        if (signal.aborted || queued.current) return;
        checkedAt.current = Date.now();
        if (!isSession(value)) throw new ApiConnectionError('response');
        if (Date.parse(value.expiresAt) <= Date.now()) {
          setState({ status: 'expired' });
        } else {
          setState({ status: 'authenticated', session: value });
        }
      } catch (error) {
        if (signal.aborted || queued.current) return;
        checkedAt.current = Date.now();
        if (error instanceof ApiError && error.status === 401) {
          setState((current) => ({
            status:
              current.session || current.status === 'expired'
                ? 'expired'
                : 'signed-out',
          }));
        } else if (error instanceof ApiError && error.status === 403) {
          setState({ status: 'forbidden' });
        } else {
          const status =
            error instanceof ApiConnectionError && error.kind === 'network'
              ? 'network'
              : (error instanceof ApiConnectionError &&
                    error.kind === 'timeout') ||
                  (error instanceof ApiError &&
                    [429, 502, 503, 504].includes(error.status))
                ? 'unavailable'
                : 'error';
          setState((current) => ({ ...current, status }));
        }
      } finally {
        if (request.current === controller) {
          request.current = null;
          if (queued.current) {
            queued.current = false;
            void check();
          }
        }
      }
    }

    const invalidate = () => void check(true);
    const recover = () => {
      void check(true);
      setStreamVersion((version) => version + 1);
    };
    const focus = () => {
      if (
        !request.current &&
        document.visibilityState === 'visible' &&
        Date.now() - checkedAt.current > 15_000
      )
        recover();
    };
    const offline = () => {
      request.current?.abort();
      request.current = null;
      queued.current = false;
      checkedAt.current = 0;
      setState((current) => ({ ...current, status: 'network' }));
    };
    const storage = (event: StorageEvent) => {
      if (event.key === sessionChangeKey) invalidate();
    };
    run.current = () => {
      if (!request.current) invalidate();
    };
    queueMicrotask(() => void check());
    window.addEventListener('focus', focus);
    window.addEventListener('offline', offline);
    window.addEventListener('online', recover);
    window.addEventListener('storage', storage);
    window.addEventListener(sessionCheckEvent, invalidate);
    document.addEventListener('visibilitychange', focus);
    return () => {
      disposed = true;
      request.current?.abort();
      request.current = null;
      queued.current = false;
      run.current = () => {};
      window.removeEventListener('focus', focus);
      window.removeEventListener('offline', offline);
      window.removeEventListener('online', recover);
      window.removeEventListener('storage', storage);
      window.removeEventListener(sessionCheckEvent, invalidate);
      document.removeEventListener('visibilitychange', focus);
    };
  }, [enabled, isSession, path]);

  const expiresAt = state.session?.expiresAt;
  const email = state.session?.email;
  const role = state.session?.role;
  useEffect(() => {
    if (!enabled || !expiresAt) return;
    const invalidate = () => window.dispatchEvent(new Event(sessionCheckEvent));
    const timer = window.setTimeout(
      invalidate,
      Math.max(0, Date.parse(expiresAt) - Date.now()),
    );
    const unsubscribe = watchSession(path + '/changes', invalidate);
    return () => {
      window.clearTimeout(timer);
      unsubscribe();
    };
  }, [enabled, email, expiresAt, path, role, streamVersion]);

  return { ...state, refresh, update };
}

export function isSessionIdentity(
  value: unknown,
): value is SessionIdentity & { authenticated: true } {
  return (
    !!value &&
    typeof value === 'object' &&
    'authenticated' in value &&
    value.authenticated === true &&
    'email' in value &&
    typeof value.email === 'string' &&
    'role' in value &&
    typeof value.role === 'string' &&
    'expiresAt' in value &&
    typeof value.expiresAt === 'string' &&
    Number.isFinite(Date.parse(value.expiresAt))
  );
}
