import { useCallback, useEffect, useRef, useState } from 'react';
import { studioRequest, StudioRequestError, type OwnerSession } from './api';

export function useOwnerSession(path: string) {
  const [session, setSession] = useState<OwnerSession | null>();
  const request = useRef<AbortController | null>(null);

  const update = useCallback((value: OwnerSession | null) => {
    request.current?.abort();
    setSession(value);
  }, []);

  useEffect(() => {
    async function check() {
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
              (owner.role === 'owner' || owner.role === 'editor')
              ? owner
              : null,
          );
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error instanceof StudioRequestError && error.status === 401)
          setSession(null);
        else setSession((current) => current ?? null);
      }
    }

    void check();
    const timer = window.setInterval(check, 30_000);
    window.addEventListener('focus', check);
    return () => {
      request.current?.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', check);
    };
  }, [path]);

  const expiresAt = session?.expiresAt;
  useEffect(() => {
    if (!expiresAt) return;
    const time = new Date(expiresAt).getTime() - Date.now();
    const timer = window.setTimeout(() => update(null), Math.max(0, time));
    return () => window.clearTimeout(timer);
  }, [expiresAt, update]);

  return { session, update };
}
