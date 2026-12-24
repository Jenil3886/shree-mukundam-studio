import { postJson, requestJson } from './request';

export {
  announceSessionChange,
  ApiConnectionError,
  ApiError as StudioRequestError,
  readWithRetry,
  sessionChangeKey,
  sessionCheckEvent,
  watchSession,
} from './request';

export function studioRequest<T>(
  path: string,
  body?: object,
  signal?: AbortSignal,
  method = 'POST',
): Promise<T> {
  const checkSession =
    !['session', 'login'].includes(path) && !path.startsWith('access/');
  return requestJson<T>(
    '/workspace/' + path,
    { ...(body && postJson(body, method)), signal },
    {
      checkSession,
      // The workspace reader retries transient failures itself. Keep 401 checks on every request.
      recheckOnFailure:
        checkSession &&
        path !== 'records' &&
        !path.startsWith('sales/') &&
        !path.endsWith('?view=preview'),
      timeout:
        path.endsWith('/request') ||
        (body && path.startsWith('team/invitations'))
          ? 45_000
          : 8_000,
    },
  );
}

export function photoRequest<T>(path = '', options?: RequestInit): Promise<T> {
  return requestJson<T>('/photos' + path, options, {
    checkSession: options?.method === 'PUT',
    timeout: options?.method === 'PUT' ? 45_000 : 8_000,
  });
}

export interface OwnerSession {
  memberId?: string;
  profile?: {
    firstName: string;
    lastName?: string;
    mobile?: string;
    designation?: string;
    about?: string;
  };
  authenticated: true;
  email: string;
  draftOwner?: string;
  name?: string;
  photo?: string;
  role: 'owner' | 'manager' | 'editor' | 'portfolio-editor';
  permissions?: string[];
  expiresAt: string;
}
