const base = (
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? 'http://localhost:3001/api' : '/api')
).replace(/\/$/, '');
export const studioApiBase = base;
export const sessionChangeKey = 'shree-session-change';
export const sessionCheckEvent = 'shree-session-check';

export function announceSessionChange() {
  try {
    localStorage.setItem(sessionChangeKey, crypto.randomUUID());
  } catch {
    // Focus checks and polling still work when storage is unavailable.
  }
}

export async function studioRequest<T>(
  path: string,
  body?: object,
  signal?: AbortSignal,
  method = 'POST',
): Promise<T> {
  const response = await fetch(base + '/workspace/' + path, {
    credentials: 'include',
    signal,
    ...(body
      ? {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : {}),
  });
  if (!response.ok) {
    if (
      path !== 'session' &&
      (response.status === 401 || response.status === 403)
    )
      window.dispatchEvent(new Event(sessionCheckEvent));
    const payload = await response.json().catch(() => null);
    throw new StudioRequestError(
      response.status,
      typeof payload?.message === 'string'
        ? payload.message
        : 'The studio service could not complete the request.',
    );
  }
  return response.status === 204
    ? (undefined as T)
    : ((await response.json()) as T);
}

export interface OwnerSession {
  authenticated: true;
  email: string;
  name?: string;
  role: 'owner' | 'manager' | 'editor' | 'portfolio-editor';
  permissions?: string[];
  expiresAt: string;
}

export class StudioRequestError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function listenForSessionChange(check: () => void) {
  const events = new EventSource(base + '/workspace/session/changes', {
    withCredentials: true,
  });
  let retry: number | undefined;
  events.addEventListener('changed', () => {
    events.close();
    check();
    // The login response and the event travel on different connections.
    retry = window.setTimeout(check, 150);
  });
  events.onerror = () => events.close();
  return () => {
    events.close();
    window.clearTimeout(retry);
  };
}
