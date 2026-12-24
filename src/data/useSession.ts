import { activateSession, clearPrivateSession } from './privateSession';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  announceSessionChange,
  ApiConnectionError,
  ApiError,
  readWithRetry,
  requestJson,
  sessionChangeKey,
  sessionCheckEvent,
  sessionUnavailableEvent,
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
  const cancelBackoff = useRef<() => void>(() => {});
  const streamInterrupted = useRef(false);
  const checkedAt = useRef(0);
  // A remote invalidation clears private state before the server confirms
  // whether the session ended or was replaced. Keep only this UI history.
  const hadVerifiedSession = useRef(false);
  const recheck = useRef(false);
  const run = useRef<() => void>(() => {});
  const [streamVersion, setStreamVersion] = useState(0);

  const refresh = useCallback(() => {
    run.current();
  }, []);

  const reset = useCallback(() => {
    clearPrivateSession();
    request.current?.abort();
    request.current = null;
    recheck.current = false;
    cancelBackoff.current();
    checkedAt.current = 0;
    setState({ status: 'checking' });
  }, []);

  const update = useCallback((value: T | null) => {
    request.current?.abort();
    request.current = null;
    recheck.current = false;
    cancelBackoff.current();
    clearPrivateSession();
    checkedAt.current = Date.now();
    hadVerifiedSession.current = false;
    setState({ status: value ? 'checking' : 'signed-out' });
    if (value) run.current();
    announceSessionChange();
  }, []);

  if (!enabled && (state.session || state.status !== 'checking'))
    setState({ status: 'checking' });

  useEffect(() => {
    if (!enabled) {
      hadVerifiedSession.current = false;
      return;
    }
    let disposed = false;
    let timer: number | undefined;
    let failures = 0;
    let initial = true;
    let streamProbeAt = 0;

    function cancelScheduled() {
      window.clearTimeout(timer);
      timer = undefined;
    }
    cancelBackoff.current = cancelScheduled;

    function schedule(delay: number) {
      if (
        disposed ||
        timer !== undefined ||
        document.visibilityState === 'hidden' ||
        navigator.onLine === false
      )
        return;
      timer = window.setTimeout(() => {
        timer = undefined;
        if (document.visibilityState !== 'hidden') void check();
      }, delay);
    }

    function markChecking() {
      setState((current) =>
        current.status === 'signed-out' || current.status === 'expired'
          ? current
          : { ...current, status: 'checking' },
      );
    }

    async function check(invalidate = false) {
      if (disposed || request.current) return;
      cancelScheduled();
      if (invalidate) markChecking();
      const controller = new AbortController();
      const { signal } = controller;
      request.current = controller;
      try {
        const read = () => requestJson<unknown>(path, { signal });
        const value = await (initial ? readWithRetry(read, signal) : read());
        if (signal.aborted || recheck.current) return;
        checkedAt.current = Date.now();
        if (!isSession(value)) throw new ApiConnectionError('response');
        if (Date.parse(value.expiresAt) <= Date.now()) {
          clearPrivateSession();
          setState({ status: 'expired' });
        } else {
          activateSession(value);
          if (streamInterrupted.current) {
            streamInterrupted.current = false;
            setStreamVersion((version) => version + 1);
          }
          failures = 0;
          hadVerifiedSession.current = true;
          setState({ status: 'authenticated', session: value });
        }
      } catch (error) {
        if (signal.aborted || recheck.current) return;
        checkedAt.current = Date.now();
        if (error instanceof ApiError && error.status === 401) {
          clearPrivateSession();
          const wasVerified = hadVerifiedSession.current;
          setState((current) => ({
            status:
              wasVerified || current.status === 'expired'
                ? 'expired'
                : 'signed-out',
          }));
        } else if (error instanceof ApiError && error.status === 403) {
          clearPrivateSession();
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
          if (
            status === 'network' ||
            status === 'unavailable' ||
            (error instanceof ApiError && error.status >= 500)
          ) {
            const backoff = [5000, 10000, 20000, 30000];
            const after =
              error instanceof ApiError ? (error.retryAfter ?? 0) : 0;
            schedule(
              Math.max(
                backoff[Math.min(failures++, backoff.length - 1)],
                after,
              ),
            );
          }
        }
      } finally {
        initial = false;
        if (request.current === controller) {
          request.current = null;
          if (recheck.current) {
            recheck.current = false;
            void check(true);
          }
        }
      }
    }

    const invalidate = () => {
      // Only an explicit authorization signal can supersede a pending check.
      // Gateway failures are coalesced by the ordinary recovery scheduler.
      if (request.current) {
        recheck.current = true;
        markChecking();
      } else void check(true);
    };
    const unavailable = () => {
      if (timer !== undefined || request.current) return;
      if (streamInterrupted.current) {
        const delay = Math.max(1000, streamProbeAt + 15000 - Date.now());
        streamProbeAt = Date.now() + delay;
        schedule(delay);
      } else schedule(Math.max(0, checkedAt.current + 5000 - Date.now()));
    };
    const recover = () => void check(true);
    const focus = () => {
      if (
        timer === undefined &&
        !request.current &&
        document.visibilityState === 'visible' &&
        (failures > 0 || Date.now() - checkedAt.current > 15_000)
      )
        recover();
    };
    const offline = () => {
      request.current?.abort();
      request.current = null;
      recheck.current = false;
      cancelBackoff.current();
      checkedAt.current = 0;
      setState((current) => ({ ...current, status: 'network' }));
    };
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) recover();
    };
    const storage = (event: StorageEvent) => {
      if (event.key === sessionChangeKey) {
        reset();
        void check();
      }
    };
    run.current = () => {
      if (!request.current) invalidate();
    };
    queueMicrotask(() => void check());
    window.addEventListener('pageshow', restore);
    window.addEventListener('focus', focus);
    window.addEventListener('offline', offline);
    window.addEventListener('online', recover);
    window.addEventListener('storage', storage);
    window.addEventListener(sessionCheckEvent, invalidate);
    window.addEventListener(sessionUnavailableEvent, unavailable);
    document.addEventListener('visibilitychange', focus);
    return () => {
      disposed = true;
      request.current?.abort();
      request.current = null;
      recheck.current = false;
      cancelBackoff.current();
      run.current = () => {};
      window.removeEventListener('pageshow', restore);
      window.removeEventListener('focus', focus);
      window.removeEventListener('offline', offline);
      window.removeEventListener('online', recover);
      window.removeEventListener('storage', storage);
      window.removeEventListener(sessionCheckEvent, invalidate);
      window.removeEventListener(sessionUnavailableEvent, unavailable);
      document.removeEventListener('visibilitychange', focus);
    };
  }, [enabled, isSession, path, reset]);

  const expiresAt = state.session?.expiresAt;
  const email = state.session?.email;
  const role = state.session?.role;
  useEffect(() => {
    if (!enabled || !expiresAt) return;
    const changed = () => {
      reset();
      setState({ status: 'expired' });
      run.current();
    };
    const timer = window.setTimeout(
      changed,
      Math.max(0, Date.parse(expiresAt) - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [enabled, email, expiresAt, path, role, reset]);

  useEffect(() => {
    if (!enabled || state.status !== 'authenticated' || !expiresAt) return;
    return watchSession(
      path + '/changes',
      () => {
        streamInterrupted.current = true;
        window.dispatchEvent(new Event(sessionUnavailableEvent));
      },
      () => {
        reset();
        run.current();
      },
    );
  }, [
    enabled,
    email,
    expiresAt,
    path,
    role,
    state.status,
    streamVersion,
    reset,
  ]);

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
