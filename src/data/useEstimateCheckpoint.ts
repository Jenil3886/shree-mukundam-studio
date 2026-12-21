import { useCallback, useEffect, useRef, useState } from 'react';
import { StudioRequestError } from './api';
import { structuredRequest } from './structuredEstimate';
import type { EstimateRecovery, EstimateSnapshot } from './estimateDraft';

type Pending = {
  previous: string | null;
  revision: string;
  snapshot: EstimateSnapshot | null;
  fingerprint: string;
};

export function useEstimateCheckpoint(
  owner: string | undefined,
  scope: string,
  recovery: EstimateRecovery | undefined,
  diverged: boolean,
) {
  const remote = useRef({
    revision: recovery?.revision ?? null,
    fingerprint: JSON.stringify(recovery?.snapshot ?? null),
    pending: undefined as Pending | undefined,
  });
  const inFlight = useRef<Promise<string | null> | undefined>(undefined);
  const conflict = useRef(diverged);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [phase, setPhase] = useState<'idle' | 'saving' | 'failed' | 'conflict'>(
    diverged ? 'conflict' : 'idle',
  );
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  const persist = useCallback(
    async function save(
      snapshot: EstimateSnapshot | null,
    ): Promise<string | null> {
      if (!owner || !recovery) return null;
      if (conflict.current)
        throw new Error('This draft changed in another tab.');
      while (inFlight.current) await inFlight.current;
      if (!navigator.onLine) throw new Error('Studio is offline.');
      const state = remote.current;
      const fingerprint = JSON.stringify(snapshot);
      if (!state.pending && fingerprint === state.fingerprint)
        return state.revision;
      const pending = state.pending ?? {
        previous: state.revision,
        revision: crypto.randomUUID(),
        snapshot,
        fingerprint,
      };
      state.pending = pending;
      setPhase('saving');
      const request = structuredRequest<{ revision: string }>('draft', {
        owner,
        scope,
        previous: pending.previous,
        revision: pending.revision,
        snapshot: pending.snapshot,
      })
        .then(({ revision }) => {
          state.revision = revision;
          state.fingerprint = pending.fingerprint;
          state.pending = undefined;
          setPhase('idle');
          return revision;
        })
        .catch((cause: unknown) => {
          conflict.current =
            cause instanceof StudioRequestError && cause.status === 409;
          setPhase(conflict.current ? 'conflict' : 'failed');
          // A definite rejection leaves the previous token usable. A lost
          // response retains the proposed token so it can be replayed safely.
          if (cause instanceof StudioRequestError && cause.status < 500)
            state.pending = undefined;
          throw cause;
        });
      inFlight.current = request;
      let revision: string | null;
      try {
        revision = await request;
      } finally {
        if (inFlight.current === request) inFlight.current = undefined;
      }
      return pending.fingerprint === fingerprint ? revision : save(snapshot);
    },
    [owner, recovery, scope],
  );

  return { persist, online, phase };
}
