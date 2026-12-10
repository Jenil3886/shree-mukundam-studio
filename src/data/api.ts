const base = (
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? 'http://localhost:3001/api' : '/api')
).replace(/\/$/, '');
export async function studioRequest<T>(
  path: string,
  body?: object,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(base + '/workspace/' + path, {
    credentials: 'include',
    signal,
    ...(body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : {}),
  });
  if (!response.ok) {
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
  role: 'owner' | 'editor';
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
