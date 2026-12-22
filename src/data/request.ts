// These apps deploy independently. Keep this transport aligned with its sibling copy.
const configuredBase = (import.meta.env.VITE_API_BASE_URL || '/api').replace(
  /\/+$/,
  '',
);
const base =
  window.location.hostname === 'localhost' &&
  configuredBase === 'http://localhost:3001/api'
    ? '/api'
    : configuredBase;
export const apiUrl = (path: string) => base + path;
export const sessionChangeKey = 'shree-session-change';
export const sessionCheckEvent = 'shree-session-check';

export function announceSessionChange() {
  try {
    localStorage.setItem(sessionChangeKey, crypto.randomUUID());
  } catch {
    // Session events and focus checks also work when storage is disabled.
  }
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly requestId?: string,
    public readonly retryAfter?: number,
  ) {
    super(message);
  }
}

export class ApiConnectionError extends TypeError {
  constructor(public readonly kind: 'network' | 'timeout' | 'response') {
    super(
      {
        network:
          'Could not reach the studio service. Check your connection and try again.',
        timeout: 'The studio service took too long to respond. Try again.',
        response:
          'The studio service returned an unexpected response. Try again.',
      }[kind],
    );
  }
}

export function postJson(body: object, method = 'POST'): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

export async function requestJson<T>(
  path: string,
  options?: RequestInit,
  {
    checkSession = false,
    recheckOnFailure = checkSession,
    timeout = 8_000,
    anonymous = false,
  }: {
    checkSession?: boolean;
    recheckOnFailure?: boolean;
    timeout?: number;
    anonymous?: boolean;
  } = {},
): Promise<T> {
  const deadline = AbortSignal.timeout(timeout);
  const signal = options?.signal
    ? AbortSignal.any([options.signal, deadline])
    : deadline;
  try {
    const response = await fetch(base + path, {
      ...options,
      credentials: anonymous ? 'omit' : 'include',
      signal,
    });
    if (
      (checkSession && response.status === 401) ||
      (recheckOnFailure && [502, 503, 504].includes(response.status))
    )
      window.dispatchEvent(new Event(sessionCheckEvent));
    if (response.status === 204) return undefined as T;
    const isJson = /^application\/(?:json|[\w.+-]+\+json)(?:\s*;|$)/i.test(
      response.headers.get('Content-Type') ?? '',
    );
    const payload: unknown = isJson
      ? await response.json().catch((error: unknown) => {
          if (signal.aborted) throw error;
          return undefined;
        })
      : undefined;

    if (!response.ok) {
      const message =
        payload && typeof payload === 'object' && 'message' in payload
          ? payload.message
          : null;
      const retry = response.headers.get('Retry-After');
      const retryAfter =
        retry && /^\d+$/.test(retry)
          ? Number(retry) * 1000
          : retry
            ? Math.max(0, Date.parse(retry) - Date.now())
            : undefined;
      throw new ApiError(
        response.status,
        response.status < 500 && typeof message === 'string'
          ? message
          : 'The studio service could not complete the request. Try again shortly.',
        response.headers.get('X-Request-ID') ?? undefined,
        Number.isFinite(retryAfter) ? retryAfter : undefined,
      );
    }
    if (payload == null) throw new ApiConnectionError('response');
    return payload as T;
  } catch (error) {
    if (options?.signal?.aborted) throw options.signal.reason;
    if (deadline.aborted || error instanceof TypeError) {
      if (recheckOnFailure) window.dispatchEvent(new Event(sessionCheckEvent));
      if (deadline.aborted) throw new ApiConnectionError('timeout');
    }
    if (error instanceof TypeError && !(error instanceof ApiConnectionError))
      throw new ApiConnectionError('network');
    throw error;
  }
}

export async function readWithRetry<T>(
  read: () => Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  for (const delay of [700, 1800]) {
    try {
      return await read();
    } catch (error) {
      if (signal.aborted) throw signal.reason;
      if (
        !(error instanceof ApiConnectionError && error.kind !== 'response') &&
        !(
          error instanceof ApiError &&
          [429, 502, 503, 504].includes(error.status)
        )
      )
        throw error;
      const wait = Math.max(
        delay,
        error instanceof ApiError ? (error.retryAfter ?? 0) : 0,
      );
      if (wait > 10_000) throw error;
      await new Promise<void>((resolve, reject) => {
        const abort = () => {
          window.clearTimeout(timer);
          reject(signal.reason);
        };
        const timer = window.setTimeout(() => {
          signal.removeEventListener('abort', abort);
          resolve();
        }, wait);
        signal.addEventListener('abort', abort, { once: true });
      });
    }
  }
  signal.throwIfAborted();
  return read();
}

export function watchSession(path: string, recheck: () => void) {
  let events: EventSource;
  let retry: number | undefined;
  let openedAt = 0;
  let silence: number | undefined;
  let attempts = 0;
  const delays = [1000, 3000, 9000];

  function disconnect() {
    events.close();
    window.clearTimeout(silence);
  }

  function interrupted() {
    disconnect();
    recheck();
    if (attempts < delays.length)
      retry = window.setTimeout(connect, delays[attempts++]);
  }

  function expectHeartbeat() {
    window.clearTimeout(silence);
    silence = window.setTimeout(interrupted, 40_000);
  }

  function connect() {
    events = new EventSource(base + path, { withCredentials: true });
    expectHeartbeat();
    events.onopen = () => {
      if (attempts) recheck();
      openedAt = Date.now();
    };
    events.addEventListener('heartbeat', () => {
      expectHeartbeat();
      if (Date.now() - openedAt >= 25_000) attempts = 0;
    });
    events.addEventListener('changed', () => {
      disconnect();
      recheck();
    });
    events.onerror = interrupted;
  }

  connect();
  return () => {
    disconnect();
    window.clearTimeout(retry);
  };
}
