import type { OwnerSession } from './api';
import { isSessionIdentity, useSession } from './useSession';

function isOwnerSession(value: unknown): value is OwnerSession {
  return (
    isSessionIdentity(value) &&
    ['owner', 'manager', 'editor', 'portfolio-editor'].includes(value.role)
  );
}

export function useOwnerSession(enabled: boolean) {
  return useSession('/workspace/session', isOwnerSession, enabled);
}
