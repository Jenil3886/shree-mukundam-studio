import { useCallback, useEffect, useRef, useState } from 'react';
import {
  announceSessionChange,
  listenForSessionChange,
  sessionChangeKey,
  sessionCheckEvent,
  studioRequest,
  StudioRequestError,
  type OwnerSession,
} from './api';

export function useOwnerSession(path: string) {
  const [session, setSession] = useState<OwnerSession | null>();
  const request = useRef<AbortController | null>(null);

  const update = useCallback((value: OwnerSession | null) => {
    request.current?.abort();
    setSession(value);
    announceSessionChange();
  }, []);

  useEffect(() => {
    async function check(force = false) {
      if (request.current && !force) return;
      request.current?.abort();
      const controller = new AbortController();
      request.current = controller;

      try {
        const owner = await studioRequest<OwnerSession>(
          'session',
          undefined,
          controller.signal,
        );
        if (!controller.signal.aborted)
          setSession(
            owner.authenticated &&
              ['owner', 'manager', 'editor', 'portfolio-editor'].includes(
                owner.role,
              )
              ? owner
              : null,
          );
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error instanceof StudioRequestError && error.status === 401)
          setSession(null);
        else setSession((current) => current ?? null);
      } finally {
        if (request.current === controller) request.current = null;
      }
    }

    void check();
    const recheck = () => void check(true);
    const timer = window.setInterval(check, 2_000);
    const storage = (event: StorageEvent) => {
      if (event.key === sessionChangeKey) recheck();
    };
    window.addEventListener('storage', storage);
    window.addEventListener(sessionCheckEvent, recheck);
    document.addEventListener('visibilitychange', recheck);
    window.addEventListener('focus', recheck);
    return () => {
      request.current?.abort();
      request.current = null;
      window.clearInterval(timer);
      window.removeEventListener('focus', recheck);
      window.removeEventListener('storage', storage);
      window.removeEventListener(sessionCheckEvent, recheck);
      document.removeEventListener('visibilitychange', recheck);
    };
  }, [path]);

  const expiresAt = session?.expiresAt;
  useEffect(() => {
    if (!expiresAt) return;
    const time = new Date(expiresAt).getTime() - Date.now();
    const check = () => window.dispatchEvent(new Event(sessionCheckEvent));
    const timer = window.setTimeout(check, Math.max(0, time));
    const unsubscribe = listenForSessionChange(check);
    return () => {
      window.clearTimeout(timer);
      unsubscribe();
    };
  }, [expiresAt]);

  return { session, update };
}
